import { randomUUID } from 'node:crypto';
import { appendResponse, publicWishes } from './wish-store.mjs';

function fail(status, message) { const error = new Error(message); error.status = status; throw error; }
export function sendJson(res, status, body) {
    res.writeHead(status, { 'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff', 'X-Wedding-Api':'node-json' });
    res.end(JSON.stringify(body));
}

async function readBody(req) {
    if (!req.headers['content-type']?.toLowerCase().startsWith('application/json')) fail(415, 'Nội dung gửi phải có định dạng JSON.');
    if (Number(req.headers['content-length']) > 16000) fail(413, 'Lời chúc quá dài.');
    let body = req.body;
    if (body === undefined) {
        const chunks = []; let bytes = 0;
        for await (const chunk of req) {
            bytes += Buffer.byteLength(chunk);
            if (bytes > 16000) fail(413, 'Lời chúc quá dài.');
            chunks.push(Buffer.from(chunk));
        }
        body = Buffer.concat(chunks).toString('utf8');
    }
    if (Buffer.isBuffer(body)) body = body.toString('utf8');
    if (typeof body === 'string') {
        if (Buffer.byteLength(body) > 16000) fail(413, 'Lời chúc quá dài.');
        try { body = JSON.parse(body); } catch { fail(400, 'Không đọc được nội dung gửi.'); }
    }
    if (!body || typeof body !== 'object' || Array.isArray(body)) fail(400, 'Thông tin chưa hợp lệ.');
    if (Buffer.byteLength(JSON.stringify(body)) > 16000) fail(413, 'Lời chúc quá dài.');
    return body;
}

function validate(data) {
    const { name = '', phone = '', attendance = '', side = '', guests = '', message = '', website = '', submissionId } = data;
    if (typeof name !== 'string' || typeof phone !== 'string' || typeof message !== 'string' ||
        !['','yes','no'].includes(attendance) || !['','groom','bride'].includes(side) || website !== '' ||
        (guests !== null && typeof guests !== 'string' && typeof guests !== 'number') ||
        (submissionId !== undefined && (typeof submissionId !== 'string' || !/^[a-z0-9-]{16,80}$/i.test(submissionId)))) {
        fail(400, 'Bạn kiểm tra lại tên, số người và nội dung lời chúc nhé.');
    }
    const guestText = String(guests ?? '').trim();
    return { id:submissionId || randomUUID(), name:name.trim() || 'Khách mời', phone:phone.trim(), attendance, side,
        guests:guestText === '' ? null : Number.isSafeInteger(Number(guestText)) ? Number(guestText) : guestText,
        message:message.trim(), created_at:new Date().toISOString() };
}

export function createWishHandler(store) {
    return async (req, res) => {
        try {
            if (req.method === 'GET') return sendJson(res, 200, publicWishes((await store.read()).responses));
            if (req.method !== 'POST') { res.setHeader('Allow','GET, POST'); return sendJson(res,405,{ error:'Phương thức không hỗ trợ.' }); }
            if (req.headers.origin) {
                let origin;
                try { origin = new URL(req.headers.origin); } catch { fail(403, 'Địa chỉ gửi không hợp lệ.'); }
                if (origin.host !== req.headers.host || !['http:','https:'].includes(origin.protocol)) fail(403, 'Bạn gửi lời chúc trực tiếp từ trang thiệp nhé.');
            }
            const result = await appendResponse(store, validate(await readBody(req)));
            return sendJson(res, result.created ? 201 : 200, publicWishes(result.responses));
        } catch (error) {
            if (!error.status) console.error('Guestbook:', error.message);
            return sendJson(res, error.status || 500, { error:error.status ? error.message : 'Chưa lưu được lời chúc. Nội dung vẫn được giữ lại, bạn thử lại nhé.' });
        }
    };
}
