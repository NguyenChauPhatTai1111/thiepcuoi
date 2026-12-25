import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { once } from 'node:events';

test('shared wishes persist and keep RSVP details private', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'wedding-test-'));
    let child;
    let serverErrors='';
    async function start() {
        child = spawn(process.execPath, ['server.mjs'], { env: { ...process.env, PORT: '0', VERCEL:'', BLOB_READ_WRITE_TOKEN:'', BLOB_STORE_ID:'', WEDDING_DATA_FILE: join(dir, 'responses.json') }, stdio: ['ignore', 'pipe', 'pipe'] });
        child.stderr.on('data',chunk=>{serverErrors+=chunk;});
        const [output] = await once(child.stdout, 'data');
        return 'http://127.0.0.1:' + String(output).match(/port (\d+)/)[1];
    }
    async function stop() { const done = once(child, 'exit'); child.kill(); await done; }
    try {
        let base = await start();
        const send = data => fetch(base + '/api/wishes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
        assert.deepEqual(await (await fetch(base + '/api/wishes')).json(), []);
        const response = await send({ name: 'Khách thử', phone: '0901234567', attendance: 'yes', guests: '2', message: 'Trăm năm hạnh phúc! <script>test</script>' });
        assert.equal(response.status, 201);
        const wishes = await response.json();
        assert.equal(wishes[0].name, 'Khách thử');
        assert.equal(wishes[0].phone, undefined);
        assert.equal(wishes[0].attendance, undefined);
        const saved=JSON.parse(readFileSync(join(dir,'responses.json'),'utf8'));
        assert.equal(saved.version,1);
        assert.equal(saved.responses[0].phone,'0901234567');
        assert.equal((await send({ name: ' ', attendance: 'yes' })).status, 400);
        assert.equal((await send({ name: 'A', attendance: 'yes', message: 'a'.repeat(2001) })).status, 400);
        assert.equal((await fetch(base + '/data/wedding.sqlite')).status, 404);
        assert.equal((await fetch(base + '/server.mjs')).status, 404);
        assert.equal((await fetch(base + '/data/responses.json')).status, 404);
        assert.equal((await fetch(base + '/lib/wish-store.mjs')).status, 404);
        assert.equal((await fetch(base + '/assets/flowers.svg')).status, 200);
        assert.equal((await fetch(base + '/assets/photos/story/01/01.jpg')).status, 200);
        assert.equal((await fetch(base + '/api/wishes',{method:'POST',headers:{'Content-Type':'application/json',Origin:'https://another-site.example'},body:JSON.stringify({name:'A'})})).status,403);
        assert.equal((await send({name:'A',website:'bot.example'})).status,400);
        const duplicate={name:'Khách gửi lại',attendance:'yes',message:'Gửi lại sau khi mạng chậm',submissionId:'11111111-1111-4111-8111-111111111111'};
        assert.equal((await send(duplicate)).status,201);
        assert.equal((await send(duplicate)).status,200);
        assert.equal((await send({...duplicate,message:'Nội dung khác'})).status,409);
        const concurrent=await Promise.all(Array.from({length:12},(_,i)=>send({name:'Khách '+i,attendance:'yes',message:'Lời chúc '+i})));
        const outcomes=await Promise.all(concurrent.map(async response=>({status:response.status,body:await response.json()})));
        assert.ok(outcomes.every(response=>response.status===201),'parallel JSON writes succeed: '+JSON.stringify(outcomes.filter(response=>response.status!==201))+' '+serverErrors);
        const all=await (await fetch(base+'/api/wishes')).json();
        assert.equal(all.length,14);
        await stop();
        base = await start();
        assert.deepEqual(await (await fetch(base + '/api/wishes')).json(), all);
    } finally {
        if (child.exitCode === null) await stop();
        assert.equal(dirname(resolve(dir)), resolve(tmpdir()));
        rmSync(dir, { recursive: true, force: true });
    }
});
