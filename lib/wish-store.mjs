import { randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile, rename, unlink } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

function decodeDocument(text) {
    const document = JSON.parse(text.replace(/^\uFEFF/, ''));
    if (document?.version !== 1 || !Array.isArray(document.responses)) {
        throw new Error('Invalid guestbook document; existing data was not changed');
    }
    return document.responses;
}

// Local development uses a real JSON file. Atomic replacement preserves the old
// document if a write fails; compare-and-swap keeps parallel submissions intact.
export function createFileWishStore(filename) {
    const path = resolve(filename);
    let queue = Promise.resolve();
    const readDocument = async () => {
        try {
            const text = await readFile(path, 'utf8');
            return { responses:decodeDocument(text), revision:text };
        } catch (error) {
            if (error.code === 'ENOENT') return { responses:[], revision:null };
            throw error;
        }
    };
    const read = () => {
        const operation = queue.then(readDocument);
        queue = operation.then(() => {},() => {});
        return operation;
    };
    return {
        read,
        write(responses, revision) {
            const operation = queue.then(async () => {
                const current = await readDocument();
                if (current.revision !== revision) return false;
                await mkdir(dirname(path), { recursive:true });
                const temporary = `${path}.${randomUUID()}.tmp`;
                try {
                    await writeFile(temporary, JSON.stringify({ version:1, responses }, null, 2) + '\n', { flag:'wx', mode:0o600 });
                    // Windows can briefly hold a destination open (for example,
                    // an antivirus scanner). Retry replacement without deleting it.
                    for (let attempt = 0; ; attempt++) {
                        try { await rename(temporary,path); break; }
                        catch (error) {
                            if (!['EPERM','EBUSY','EACCES'].includes(error.code) || attempt >= 9) throw error;
                            await delay(20 * (attempt + 1));
                        }
                    }
                } catch (error) {
                    await unlink(temporary).catch(() => {});
                    throw error;
                }
                return true;
            });
            queue = operation.catch(() => {});
            return operation;
        }
    };
}

export function createBlobWishStore(client, pathname = 'wedding/responses.json') {
    return {
        async read() {
            // Private, consistent reads are necessary before an optimistic write.
            const result = await client.get(pathname, { access:'private', useCache:false });
            if (!result) return { responses:[], revision:null };
            if (result.statusCode !== 200 || !result.stream || !result.blob.etag) throw new Error('Unable to read guestbook');
            return { responses:decodeDocument(await new Response(result.stream).text()), revision:result.blob.etag };
        },
        async write(responses, revision) {
            try {
                await client.put(pathname, JSON.stringify({ version:1, responses }), {
                    access:'private', contentType:'application/json', addRandomSuffix:false,
                    allowOverwrite:revision !== null,
                    ...(revision === null ? {} : { ifMatch:revision })
                });
                return true;
            } catch (error) {
                if (error.constructor.name === 'BlobPreconditionFailedError') return false;
                // The SDK reports an initial-create collision as a generic BlobError.
                // Confirm the file now exists before retrying against its real ETag.
                if (revision === null) {
                    const current = await client.get(pathname,{ access:'private', useCache:false }).catch(() => null);
                    if (current?.statusCode === 200) return false;
                }
                throw error;
            }
        }
    };
}

export function createRuntimeWishStore() {
    if (!process.env.VERCEL && !process.env.BLOB_READ_WRITE_TOKEN && !process.env.BLOB_STORE_ID) {
        return createFileWishStore(process.env.WEDDING_DATA_FILE || resolve('data/responses.json'));
    }
    let blobStore;
    const initialize = async () => {
        if (!process.env.BLOB_READ_WRITE_TOKEN && !(process.env.BLOB_STORE_ID && process.env.VERCEL_OIDC_TOKEN)) {
            const error = new Error('Thiệp chưa được kết nối kho lưu lời chúc. Bạn thử lại sau nhé.');
            error.status = 503; throw error;
        }
        blobStore ||= createBlobWishStore(await import('@vercel/blob'), process.env.WEDDING_JSON_PATH || 'wedding/responses.json');
        return blobStore;
    };
    return {
        async read() { return (await initialize()).read(); },
        async write(responses, revision) { return (await initialize()).write(responses, revision); }
    };
}

export async function appendResponse(store, response) {
    for (let attempt = 0; attempt < 12; attempt++) {
        const snapshot = await store.read();
        const existing = snapshot.responses.find(item => item.id === response.id);
        if (existing) {
            const fields = ['name','phone','attendance','guests','message','side'];
            if (fields.some(key => (key === 'side' ? (existing[key] ?? '') !== (response[key] ?? '') : existing[key] !== response[key]))) {
                const error = new Error('Thông tin gửi lại đã thay đổi. Bạn tải lại trang rồi gửi nhé.');
                error.status = 409; throw error;
            }
            return { responses:snapshot.responses, created:false };
        }
        const responses = [response, ...snapshot.responses];
        if (await store.write(responses, snapshot.revision)) return { responses, created:true };
        await delay(15 + Math.random() * Math.min(300, 25 * (attempt + 1)));
    }
    const error = new Error('Có nhiều lời chúc đang được gửi cùng lúc. Bạn thử lại một chút nữa nhé.');
    error.status = 409; throw error;
}

export function publicWishes(responses) {
    return responses.filter(item => typeof item.message === 'string' && item.message.trim())
        .map(({ id, name, message, created_at }) => ({ id, name, message, created_at }));
}
