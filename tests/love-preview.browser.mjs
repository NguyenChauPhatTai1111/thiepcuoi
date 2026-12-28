// Run with node tests/love-preview.browser.mjs to check the mobile opening with software WebGL.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createFileWishStore, appendResponse } from '../lib/wish-store.mjs';
import { createWishHandler } from '../lib/wishes-handler.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const artifacts = await mkdtemp(resolve(tmpdir(), 'wedding-mobile-depth-'));
const wishStore=createFileWishStore(resolve(artifacts,'responses.json'));
const wishHandler=createWishHandler(wishStore);
for(let i=1;i<=8;i++) await appendResponse(wishStore,{id:`browser-fixture-${i}`,name:`Khách kiểm tra ${i}`,phone:'',attendance:'yes',guests:1,message:`Chúc Tài và Nhàn một đời bình yên bên nhau. Mong hai bạn luôn cùng nhau sẻ chia, cùng nhau mỉm cười và lưu lại thật nhiều kỷ niệm đẹp! (${i})`,created_at:new Date().toISOString()});
const mime = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg' };
const server = createServer(async (req, res) => {
    if(new URL(req.url,'http://localhost').pathname==='/api/wishes') return wishHandler(req,res);
    const path = resolve(root, '.' + (new URL(req.url, 'http://localhost').pathname === '/' ? '/index.html' : new URL(req.url, 'http://localhost').pathname));
    if (!path.startsWith(root.endsWith(sep) ? root : root + sep)) { res.writeHead(403).end(); return; }
    try { res.setHeader('Content-Type', mime[extname(path)] || 'application/octet-stream'); res.end(await readFile(path)); }
    catch { res.writeHead(404).end(); }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const chrome = spawn(process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', [
    '--headless=new', '--enable-unsafe-swiftshader','--use-angle=swiftshader', '--no-first-run', '--no-default-browser-check',
    '--remote-debugging-port=0', `--user-data-dir=${resolve(artifacts, 'profile')}`, 'about:blank'
], { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
let socket;
try {
    const endpoint = await new Promise((done, reject) => {
        let output = '';
        const timeout = setTimeout(() => reject(new Error('Chrome startup timeout')), 20000);
        chrome.on('error', reject);
        chrome.stderr.on('data', chunk => {
            output += chunk;
            const found = output.match(/DevTools listening on (ws:\/\/\S+)/);
            if (found) { clearTimeout(timeout); done(found[1]); }
        });
    });
    socket = new WebSocket(endpoint);
    await new Promise((done, reject) => { socket.onopen = done; socket.onerror = reject; });
    let serial = 0;
    const pending = new Map(), errors = [];
    socket.onmessage = event => {
        const message = JSON.parse(event.data);
        if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.exception?.description || message.params.exceptionDetails.text);
        const call = pending.get(message.id);
        if (call) { pending.delete(message.id); clearTimeout(call.timer); message.error ? call.reject(message.error) : call.done(message.result); }
    };
    const send = (method, params = {}, sessionId) => new Promise((done, reject) => {
        const id = ++serial;
        pending.set(id, { done, reject, timer: setTimeout(() => reject(new Error(method + ' timeout')), 15000) });
        socket.send(JSON.stringify({ id, method, params, sessionId }));
    });
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const cdp = (method, params) => send(method, params, sessionId);
    const evaluate = async expression => {
        const result = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
        if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails));
        return result.result.value;
    };
    await cdp('Runtime.enable');
    await cdp('Page.enable');
    await cdp('Emulation.setTouchEmulationEnabled', { enabled: true });
    await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await cdp('Page.navigate', { url: `http://127.0.0.1:${server.address().port}/` });
    await evaluate(`new Promise(resolve => {const check=()=>document.querySelector('.depth-card')?resolve(true):setTimeout(check,50);check();})`);

    const wait = ms => new Promise(done=>setTimeout(done,ms));
    await evaluate("document.querySelector('.loader').classList.add('hide')");
    await wait(1100);
    const start=Date.now();
    await evaluate("document.querySelector('#open').click()");
    for (const ms of [580,1080,2800,3910,5500]) {
        await wait(Math.max(0,ms-(Date.now()-start)));
        if (ms < 1500) {
            const zoom = await evaluate(`(()=>{
                const img=document.querySelector('#cover > div[aria-hidden] img');
                const rect=img.getBoundingClientRect();
                return {center:rect.x+rect.width/2, flowers:img.parentElement.parentElement.childElementCount-1};
            })()`);
            assert.ok(Math.abs(zoom.center-195)<35 && zoom.flowers>0, 'photo stays centered during petal burst');
        } else {
            assert.equal(await evaluate("!!document.querySelector('.love-archers')"),ms<5000,'3D scene appears and cleans up');
        }
        if(ms<5000)await writeFile(resolve(root,'design-preview/love-'+ms+'.png'),Buffer.from((await cdp('Page.captureScreenshot',{format:'png'})).data,'base64'));
    }
    await evaluate("document.dispatchEvent(new Event('invitation:pause-scroll'))");
    for(const width of [390,1280]) {
        await cdp('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:width<768});
        const check=await evaluate(`(async()=>{
            const layer=document.querySelector('.love-companions');
            const top=layer.getBoundingClientRect().top;
            document.querySelector('#rsvp').scrollIntoView({behavior:'instant'});
            await new Promise(done=>setTimeout(done,500));
            return [layer.querySelectorAll('canvas').length,top===layer.getBoundingClientRect().top,scrollY>500,getComputedStyle(layer).pointerEvents];
        })()`);
        assert.deepEqual(check,[2,true,true,'none']);
        await writeFile(resolve(root,'design-preview/love-follow-'+width+'.png'),Buffer.from((await cdp('Page.captureScreenshot',{format:'png'})).data,'base64'));
    }
    await evaluate("document.querySelector('#rsvp input:not([type=hidden])').focus()");
    assert.equal(await evaluate("getComputedStyle(document.querySelector('.love-companions')).visibility"),'hidden');
    await cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
    await wait(150);
    assert.equal(await evaluate("!!document.querySelector('.love-companions')"),false);
    assert.deepEqual(errors,[]);
} finally {
    socket?.close(); chrome.kill(); server.closeAllConnections(); server.close();
}
