// Run with node tests/mobile-depth.browser.mjs. Uses local Chrome, no packages.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const artifacts = await mkdtemp(resolve(tmpdir(), 'wedding-mobile-depth-'));
const mime = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg' };
const server = createServer(async (req, res) => {
    const path = resolve(root, '.' + (new URL(req.url, 'http://localhost').pathname === '/' ? '/index.html' : new URL(req.url, 'http://localhost').pathname));
    if (!path.startsWith(root.endsWith(sep) ? root : root + sep)) { res.writeHead(403).end(); return; }
    try { res.setHeader('Content-Type', mime[extname(path)] || 'application/octet-stream'); res.end(await readFile(path)); }
    catch { res.writeHead(404).end(); }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const chrome = spawn(process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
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
        if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.text);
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
    await evaluate(`document.querySelector('#open').click(); document.querySelector('#skipOpening').click(); document.querySelector('.loader').classList.add('hide');`);
    const sleep = ms => new Promise(done => setTimeout(done,ms));
    const scrollTo = async selector => evaluate(`document.querySelector(${JSON.stringify(selector)}).scrollIntoView({behavior:'instant',block:'start'})`);
    await sleep(1400);
    await scrollTo('.intro'); await sleep(100);
    assert.equal(await evaluate(`document.querySelector('.intro').classList.contains('section-visible')`),true);
    const fadeStart=await evaluate(`Number(getComputedStyle(document.querySelector('.intro > .reveal')).opacity)`);
    assert.ok(fadeStart>0 && fadeStart<1,'fade starts immediately on entry');
    assert.equal(await evaluate(`getComputedStyle(document.querySelector('.intro > .reveal')).transitionDuration`),'2s');
    await sleep(2100);
    assert.equal(await evaluate(`getComputedStyle(document.querySelector('.intro > .reveal')).opacity`),'1');
    console.log('Immediate two-second opacity fade passed');
    for(const width of [320,390,430,768,1280]) {
        await cdp('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:width<700});
        await sleep(200);
        const layout=await evaluate(`({width:innerWidth,scrollWidth:document.documentElement.scrollWidth})`);
        assert.ok(layout.scrollWidth<=layout.width+1,`${width}: overflow ${JSON.stringify(layout)}`);
        console.log(`${width}px: no horizontal overflow`);
    }
    // Screenshot each section after real delayed reveal on phone and desktop.
    for(const width of [390,1280]) {
        await cdp('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:width<700});
        await evaluate(`document.querySelectorAll('main > section').forEach(s=>s.classList.add('section-visible'));window.scrollTo({top:0,behavior:'instant'});`);
        await sleep(2000);
        for(const [name,selector] of [['hero','.hero'],['couple','#couple'],['event','#event'],['album','#album'],['rsvp','#rsvp']]) {
            await scrollTo(selector); await sleep(400);
            const {data}=await cdp('Page.captureScreenshot',{format:'png'});
            await writeFile(resolve(root,'design-preview',`editorial-${name}-${width}.png`),Buffer.from(data,'base64'));
        }
    }
    const photos=await evaluate(`(async()=>{const imgs=[...document.querySelectorAll('main img')];imgs.forEach(img=>img.loading='eager');await Promise.all(imgs.map(img=>img.decode().catch(()=>{})));return imgs.filter(img=>!img.naturalWidth).map(img=>img.src)})()`);
    assert.deepEqual(photos,[],'all selected photographs should load');
    assert.equal(await evaluate(`document.querySelectorAll('.album-item').length`),12);
    assert.match(await evaluate(`document.querySelector('.person-photo').src`),/groom.jpg$/);
    await evaluate(`document.querySelector('.album-item').click()`);
    assert.equal(await evaluate(`document.querySelector('#lightbox').classList.contains('open')`),true);
    await evaluate(`document.querySelector('.lightbox-close').click()`);
    await evaluate(`document.querySelector('[data-gift="groom"]').click()`);
    assert.equal(await evaluate(`document.querySelector('#giftDialog').open`),true);
    await evaluate(`document.querySelector('#giftDialog').close()`);
    await evaluate(`document.querySelector('#form [name="name"]').value='Khách kiểm tra'; document.querySelector('#form [name="message"]').value='Chúc hai bạn hạnh phúc!'; document.querySelector('#form').requestSubmit()`);
    await sleep(200);
    assert.match(await evaluate(`document.querySelector('#wishList').textContent`),/Chúc hai bạn hạnh phúc/);
    const before=execFileSync('git',['show','HEAD:index.html'],{cwd:root,encoding:'utf8'});
    const after=await readFile(resolve(root,'index.html'),'utf8');
    const opening=content=>content.slice(content.indexOf('    <div class="cover"'),content.indexOf('    <nav>')).replaceAll('\r\n','\n');
    assert.equal(opening(before),opening(after),'original gatefold markup stays unchanged');
    assert.equal(execFileSync('git',['diff','--','assets/music.js'],{cwd:root,encoding:'utf8'}),'','original music script stays unchanged');
    assert.deepEqual(errors,[]);
    await cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
    assert.equal(await evaluate(`[...document.querySelectorAll('.section-awaiting')].every(s=>s.classList.contains('section-visible'))`),true);
    console.log('Photos, 12-slide album, lightbox, gift dialog, wishes, original opening/music, reduced motion and runtime checks passed');
} finally {
    socket?.close(); chrome.kill(); server.closeAllConnections(); server.close();
}
