import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { BlobError, BlobPreconditionFailedError } from '@vercel/blob';
import { createFileWishStore, createBlobWishStore, createRuntimeWishStore, appendResponse, publicWishes } from '../lib/wish-store.mjs';

const record = index => ({ id:randomUUID(), name:`Khách ${index}`, phone:'0901234567', attendance:'yes', guests:2, message:`Hạnh phúc nhé ${index}`, created_at:new Date().toISOString() });

test('independent Blob writers preserve every wish with conditional writes',async () => {
    let content=null, version=0, conflicts=0;
    const client={
        async get(path,options) {
            assert.equal(path,'wedding/responses.json');
            assert.deepEqual(options,{access:'private',useCache:false});
            return content === null ? null : {statusCode:200,stream:new Response(content).body,blob:{etag:String(version)}};
        },
        async put(path,body,options) {
            assert.equal(options.access,'private'); assert.equal(options.contentType,'application/json');
            if (content !== null && (!options.allowOverwrite || options.ifMatch!==String(version))) {
                conflicts++;
                if (!options.allowOverwrite) throw new BlobError('This blob already exists');
                throw new BlobPreconditionFailedError();
            }
            content=body; version++; return {etag:String(version)};
        }
    };
    const stores=Array.from({length:12},()=>createBlobWishStore(client));
    const records=Array.from({length:12},(_,i)=>record(i));
    await Promise.all(records.map((response,index)=>appendResponse(stores[index],response)));
    assert.ok(conflicts>0,'test exercises actual write collisions');
    assert.equal(JSON.parse(content).responses.length,12);
    assert.equal(new Set(JSON.parse(content).responses.map(item=>item.id)).size,12);
    assert.equal((await appendResponse(stores[0],records[0])).created,false);
    const publicData=publicWishes(JSON.parse(content).responses);
    assert.ok(publicData.every(item=>Object.keys(item).sort().join(',')==='created_at,id,message,name'));
    await assert.rejects(appendResponse(stores[0],{...records[0],message:'Changed'}),{status:409});
});

test('broken JSON is preserved and a failed write never acknowledges success',async () => {
    const dir=await mkdtemp(resolve(tmpdir(),'wedding-json-corrupt-'));
    const file=resolve(dir,'responses.json');
    await writeFile(file,'{unfinished');
    const store=createFileWishStore(file);
    await assert.rejects(appendResponse(store,record(1)));
    assert.equal(await readFile(file,'utf8'),'{unfinished');
    const failing={read:async()=>({responses:[],revision:null}),write:async()=>{throw new Error('Storage unavailable');}};
    await assert.rejects(appendResponse(failing,record(2)),/Storage unavailable/);
});

test('Vercel without a configured store never falls back to temporary JSON',async () => {
    const keys=['VERCEL','BLOB_READ_WRITE_TOKEN','BLOB_STORE_ID','VERCEL_OIDC_TOKEN'];
    const saved=Object.fromEntries(keys.map(key=>[key,process.env[key]]));
    try {
        keys.forEach(key=>delete process.env[key]); process.env.VERCEL='1';
        await assert.rejects(createRuntimeWishStore().read(),{status:503});
    } finally {
        for(const [key,value] of Object.entries(saved)) if(value===undefined) delete process.env[key]; else process.env[key]=value;
    }
});
