// Run with node tests/mobile-depth.browser.mjs. Uses local Chrome, no packages.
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
    await evaluate(`document.fonts.ready`);
    await evaluate(`document.querySelector('.loader').style.cssText='opacity:1;visibility:visible'`);
    await writeFile(resolve(root,'design-preview/loading-390.png'),Buffer.from((await cdp('Page.captureScreenshot',{format:'png'})).data,'base64'));
    await cdp('Emulation.setDeviceMetricsOverride',{width:1405,height:778,deviceScaleFactor:1,mobile:false});
    await writeFile(resolve(root,'design-preview/loading-1405.png'),Buffer.from((await cdp('Page.captureScreenshot',{format:'png'})).data,'base64'));
    await evaluate(`document.querySelector('.loader').removeAttribute('style')`);
    await evaluate(`document.querySelector('.loader').classList.add('hide')`);
    for(const width of [390,1280]) {
        await cdp('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:width<700});
        await new Promise(done=>setTimeout(done,400));
        await writeFile(resolve(root,'design-preview',`welcome-${width}.png`),Buffer.from((await cdp('Page.captureScreenshot',{format:'png'})).data,'base64'));
    }
    for(const [width,height] of [[320,568],[390,844],[430,932],[1280,900]]) {
        await cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<700});
        const openingBounds=await evaluate(`(()=>{const r=document.querySelector('#open').getBoundingClientRect();return {top:r.top,bottom:r.bottom,left:r.left,right:r.right,height:innerHeight,width:innerWidth}})()`);
        assert.ok(openingBounds.top>=0 && openingBounds.bottom<=openingBounds.height && openingBounds.left>=0 && openingBounds.right<=openingBounds.width,'opening button is visible without scrolling: '+JSON.stringify(openingBounds));
    }
    assert.equal(await evaluate(`document.querySelectorAll('.welcome-memory').length`),3);
    await cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
    await evaluate(`document.querySelector('.welcome-photo').click()`);
    assert.equal(await evaluate(`document.querySelector('#lightbox').classList.contains('open')`),true);
    await evaluate(`document.querySelector('.lightbox-close').click()`);
    assert.equal(await evaluate(`document.body.classList.contains('lock')`),true,'closing cover photo keeps the invitation locked');
    await evaluate(`document.querySelector('#open').click()`);
    const sleep = ms => new Promise(done => setTimeout(done,ms));
    const scrollTo = async selector => evaluate(`document.querySelector(${JSON.stringify(selector)}).scrollIntoView({behavior:'instant',block:'start'})`);
    await sleep(4200);
    assert.equal(await evaluate(`document.querySelector('#invitationAutoscroll').getAttribute('aria-pressed')`),'true');
    const autoStart=await evaluate('scrollY'); await sleep(600);
    assert.ok(await evaluate('scrollY')>autoStart+8,'invitation automatically scrolls after opening');
    await evaluate(`document.querySelector('#invitationAutoscroll').click()`);
    const autoPaused=await evaluate('scrollY');await sleep(200);
    assert.equal(await evaluate('scrollY'),autoPaused,'pause stops automatic scrolling');
    await evaluate(`document.querySelector('#invitationAutoscroll').click();window.dispatchEvent(new WheelEvent('wheel',{deltaY:10}))`);
    assert.equal(await evaluate(`document.querySelector('#invitationAutoscroll').getAttribute('aria-pressed')`),'false','manual scrolling pauses autoplay');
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
        const controls=await evaluate(`['#music','#albumPrev','#albumNext'].map(selector=>{const b=document.querySelector(selector),r=b.getBoundingClientRect();return {selector,width:r.width,height:r.height,svg:!!b.querySelector('svg.ui-icon')}})`);
        assert.ok(controls.every(control=>control.svg && control.width>=44 && control.height>=44),'SVG icons and 44px touch targets: '+JSON.stringify(controls));
        console.log(`${width}px: no horizontal overflow`);
    }
    // Screenshot each section after real delayed reveal on phone and desktop.
    const calendar=await evaluate(`(()=>{const card=document.querySelector('.wedding-details'), day=card.querySelector('.wedding-day');return {date:day.dateTime,column:day.closest('td').cellIndex,days:card.querySelectorAll('tbody td').length,download:card.querySelector('[download]').getAttribute('href'),rsvp:card.querySelector('.wedding-confirm').getAttribute('href'),countdown:document.querySelector('.countdown').dataset.weddingDate}})()`);
    assert.equal(calendar.date,'2027-03-13');assert.equal(calendar.column,5,'wedding falls on Saturday');
    assert.equal(calendar.days,35);assert.equal(calendar.rsvp,'#rsvp');
    assert.equal(calendar.download,'assets/phat-tai-my-nhan.ics');assert.equal(calendar.countdown,'2027-03-13T17:30:00+07:00');
    for(const width of [390,1280]) {
        await cdp('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:width<700});
        await evaluate(`document.querySelectorAll('main > section').forEach(s=>s.classList.add('section-visible'));window.scrollTo({top:0,behavior:'instant'});`);
        await sleep(2000);
        for(const [name,selector] of [['hero','.hero'],['couple','#couple'],['cutout','#our-moment'],['families','#families'],['bride','#bride-gallery'],['story','#story'],['event','#event'],['calendar','.wedding-details'],['album','#album'],['rsvp','#rsvp']]) {
            await scrollTo(selector); await sleep(400);
            const {data}=await cdp('Page.captureScreenshot',{format:'png'});
            await writeFile(resolve(root,'design-preview',`editorial-${name}-${width}.png`),Buffer.from(data,'base64'));
        }
        await evaluate(`document.querySelector('.album-item').click()`);
        await evaluate(`document.querySelector('#lightboxImage').decode()`);
        await sleep(300);
        const viewerBounds=await evaluate(`(()=>{const r=document.querySelector('#lightboxImage').getBoundingClientRect();return {x:r.x,right:r.right,width:r.width,height:r.height,viewport:innerWidth}})()`);
        assert.ok(viewerBounds.x>=0 && viewerBounds.right<=viewerBounds.viewport && viewerBounds.width>100 && viewerBounds.height>100,'enlarged photograph fits inside viewer: '+JSON.stringify(viewerBounds));
        assert.ok(await evaluate(`[...document.querySelectorAll('.lightbox-close,.lightbox-nav')].every(button=>{const r=button.getBoundingClientRect();return r.width>=44 && r.height>=44 && button.querySelector('svg.ui-icon')})`),'viewer buttons have consistent SVG icons and touch sizes');
        await writeFile(resolve(root,'design-preview',`photo-viewer-${width}.png`),Buffer.from((await cdp('Page.captureScreenshot',{format:'png'})).data,'base64'));
        await evaluate(`document.querySelector('.lightbox-close').click()`);
    }
    const photos=await evaluate(`(async()=>{const imgs=[...document.querySelectorAll('main img')];imgs.forEach(img=>img.loading='eager');await Promise.all(imgs.map(img=>img.decode().catch(()=>{})));return imgs.filter(img=>!img.naturalWidth).map(img=>img.src)})()`);
    assert.deepEqual(photos,[],'all selected photographs should load');
    assert.equal(await evaluate(`document.querySelectorAll('.album-item').length`),18);
    assert.match(await evaluate(`getComputedStyle(document.querySelector('.hero-bg')).backgroundImage`),/sunset.jpg/);
    assert.equal(await evaluate(`document.querySelectorAll('.story-photos,.story-list img').length`),0,'milestone photos stay out of the page until requested');
    assert.equal(await evaluate(`document.querySelectorAll('.story-open').length`),6);
    assert.ok(await evaluate(`[...document.querySelectorAll('.story-open,.text-link,.outline,.scroll')].every(link=>!/[↗↓]/u.test(link.textContent) && link.querySelector('svg.ui-icon'))`),'action arrows use SVG rather than emoji-capable characters');
    assert.ok(await evaluate(`document.querySelector('.story-rings img').naturalWidth>0`),'decorative rings photograph loads');
    const manifest=JSON.parse((await readFile(resolve(root,'assets/photos/story/manifest.json'),'utf8')).replace(/^\uFEFF/,''));
    assert.equal(manifest.length,30);
    for(const entry of manifest) assert.ok((await readFile(resolve(root,entry.image))).length>0);
    assert.deepEqual(await evaluate(`[...document.querySelectorAll('main > section')].filter(s=>!s.hidden).map(s=>s.id||s.classList[0])`),
        ['hero','announcement','couple','our-moment','families','bride-gallery','story','event','activities','section','venue','album','dresscode','guest-notes','rsvp'],
        'visible chapters include the couple cutout scene');
    assert.equal(await evaluate(`document.querySelectorAll('#story .story-list li').length`),6);
    assert.equal(await evaluate(`document.querySelectorAll('#activities .activity-grid article').length`),4);
    await evaluate(`document.querySelector('#couple .text-link').click()`);
    assert.equal(await evaluate(`location.hash`),'#story');
    assert.match(await evaluate(`document.querySelector('.person-photo').src`),/groom.jpg$/);
    assert.match(await evaluate(`document.querySelector('#families [data-person="bride"] .person-photo').src`),/bride-front\.jpg\?v=DSC9871$/);
    assert.equal(await evaluate(`getComputedStyle(document.querySelector('.eventgrid a.outline')).backgroundColor`),'rgba(0, 0, 0, 0)');
    assert.equal(await evaluate(`document.querySelectorAll('#families .family-card').length`),2);
    assert.equal(await evaluate(`document.querySelector('#families [data-person="groom"] .memorial-parent dt').textContent`),'Cố thân phụ');
    assert.equal(await evaluate(`document.querySelector('#families [data-person="bride"] .memorial-parent dt').textContent`),'Cố thân mẫu');
    assert.match(await evaluate(`document.querySelector('#families [data-person="groom"]').textContent`),/Nguyễn Văn Dũng[\s\S]*Châu Muội/);
    assert.match(await evaluate(`document.querySelector('#families [data-person="bride"]').textContent`),/Ngô Phú Cường[\s\S]*Đặng Thị Bích Liên/);
    assert.equal(await evaluate(`document.querySelectorAll('#bridePhotoGrid .bride-photo-card').length`),30);
    assert.equal(await evaluate(`document.querySelectorAll('#bridePhotoGrid .bride-photo-card:not([hidden])').length`),9);
    await evaluate(`document.querySelector('#bridePhotoGrid button').click()`);
    assert.equal(await evaluate(`document.querySelectorAll('#lightboxThumbnails button').length`),30);
    await evaluate(`document.querySelector('#lightboxThumbnails button:last-child').click();document.querySelector('#lightboxImage').decode()`);
    assert.match(await evaluate(`document.querySelector('#lightboxCount').textContent`),/30 \/ 30/);
    await evaluate(`document.querySelector('.lightbox-next').click()`);
    assert.match(await evaluate(`document.querySelector('#lightboxCount').textContent`),/01 \/ 30/);
    await evaluate(`document.querySelector('.lightbox-close').click();document.querySelector('#brideExpand').click()`);
    assert.equal(await evaluate(`document.querySelectorAll('#bridePhotoGrid .bride-photo-card:not([hidden])').length`),30);
    assert.equal(await evaluate(`document.querySelector('#brideExpand').getAttribute('aria-expanded')`),'true');
    await evaluate(`document.querySelector('#bridePhotoGrid button:last-child').click();document.querySelector('#lightboxImage').decode()`);
    assert.match(await evaluate(`document.querySelector('#lightboxCount').textContent`),/30 \/ 30/);
    await evaluate(`document.querySelector('.lightbox-close').click();document.querySelector('#brideExpand').click();document.querySelector('#brideViewAlbum').click()`);
    assert.equal(await evaluate(`document.querySelectorAll('#lightboxThumbnails button').length`),30);
    await evaluate(`document.querySelector('.lightbox-close').click()`);
    const bridalManifest=JSON.parse((await readFile(resolve(root,'assets/photos/bride-gallery/manifest.json'),'utf8')).replace(/^\uFEFF/,''));
    assert.equal(new Set(bridalManifest.map(entry=>entry.source)).size,30);
    assert.equal(bridalManifest.filter(entry=>entry.setting==='beach').length,15);
    for(const entry of bridalManifest) assert.ok((await readFile(resolve(root,'assets/photos/bride-gallery',entry.file))).length>0);
    console.log('Bridal collection: 30 photographs, expand/collapse, full viewer and wraparound passed');
    await evaluate(`document.querySelector('.album-item').click()`);
    assert.equal(await evaluate(`document.querySelector('#lightbox').classList.contains('open')`),true);
    assert.equal(await evaluate(`document.querySelectorAll('#lightboxThumbnails button').length`),18);
    assert.equal(await evaluate(`document.querySelector('main').inert`),true);
    await evaluate(`document.querySelector('#lightboxThumbnails button:nth-child(5)').click()`);
    assert.match(await evaluate(`document.querySelector('#lightboxCount').textContent`),/05 \/ 18/);
    await evaluate(`document.querySelector('.lightbox-next').click()`);
    assert.match(await evaluate(`document.querySelector('#lightboxCount').textContent`),/06 \/ 18/);
    await evaluate(`document.querySelector('.lightbox-close').click()`);
    assert.equal(await evaluate(`document.querySelector('main').inert`),false);
    assert.equal(await evaluate(`document.activeElement.classList.contains('album-item')`),true);
    for(const selector of ['.hero-bg','#couple .photo-trigger','#families [data-person="groom"] .photo-trigger','#families [data-person="bride"] .photo-trigger','#activities .photo-trigger','#venue .photo-trigger','.footer-photo-hit','.album-copy']) {
        await evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
        assert.equal(await evaluate(`document.querySelector('#lightbox').classList.contains('open')`),true,selector+' opens viewer');
        await evaluate(`document.querySelector('#lightboxImage').decode()`);
        await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))`);
    }
    for(let group=1;group<=6;group++) {
        await evaluate(`document.querySelector('[data-milestone="${String(group).padStart(2,'0')}"] .story-open').click()`);
        assert.equal(await evaluate(`document.querySelectorAll('#lightboxThumbnails button').length`),5);
        await evaluate(`document.querySelector('#lightboxThumbnails button:last-child').click();document.querySelector('#lightboxImage').decode()`);
        assert.match(await evaluate(`document.querySelector('#lightboxImage').src`),new RegExp('/story/'+String(group).padStart(2,'0')+'/05.jpg$'));
        await evaluate(`document.querySelector('.lightbox-close').click()`);
    }
    await scrollTo('#albumSlider');
    await evaluate(`document.activeElement.blur()`); await sleep(300);
    const movingTime=await evaluate(`document.querySelector('.album-track').getAnimations()[0].currentTime`);
    await sleep(700);
    assert.ok((await evaluate(`document.querySelector('.album-track').getAnimations()[0].currentTime`))>movingTime+400,'marquee moves continuously');
    await evaluate(`document.querySelector('#albumAutoplay').click()`);
    await sleep(80);
    const pausedTime=await evaluate(`document.querySelector('.album-track').getAnimations()[0].currentTime`);
    await sleep(300);
    assert.equal(await evaluate(`document.querySelector('.album-track').getAnimations()[0].currentTime`),pausedTime);
    await evaluate(`document.querySelector('#albumAutoplay').click()`);
    await evaluate(`document.querySelector('[data-gift="groom"]').click()`);
    assert.equal(await evaluate(`document.querySelector('#giftDialog').open`),true);
    await evaluate(`document.querySelector('#giftDialog').close()`);
    await evaluate(`document.querySelector('#form [name="name"]').value='Khách kiểm tra'; document.querySelector('#form [name="message"]').value='Chúc hai bạn hạnh phúc!'; document.querySelector('#form').requestSubmit()`);
    await evaluate(`new Promise((done,reject)=>{let tries=0;const check=()=>{if(document.querySelector('#wishList').textContent.includes('Chúc hai bạn hạnh phúc!'))done(true);else if(tries++>100)reject(new Error('Shared wish was not saved'));else setTimeout(check,50)};check()})`);
    assert.match(await evaluate(`document.querySelector('#wishList').textContent`),/Chúc hai bạn hạnh phúc/);
    assert.equal((await wishStore.read()).responses.length,9,'browser submitted the wish to JSON');
    await scrollTo('#wishViewport'); await evaluate(`document.activeElement.blur()`); await sleep(300);
    const scrollStart=await evaluate(`document.querySelector('#wishViewport').scrollTop`);
    await sleep(800);
    assert.ok(await evaluate(`document.querySelector('#wishViewport').scrollTop`)>scrollStart+5,'wishes scroll upward slowly');
    await evaluate(`document.querySelector('#wishAutoplay').click()`); await sleep(50);
    const stoppedWishScroll=await evaluate(`document.querySelector('#wishViewport').scrollTop`);
    await sleep(250);
    assert.equal(await evaluate(`document.querySelector('#wishViewport').scrollTop`),stoppedWishScroll,'pause control stops wishes');
    await evaluate(`document.querySelector('#wishAutoplay').click()`);
    assert.equal(await evaluate(`document.querySelectorAll('.wish-clone').length`),1,'loop has one inaccessible duplicate');
    assert.equal(await evaluate(`document.querySelector('.wish-clone').getAttribute('aria-hidden')`),'true');
    const persistedWishes=await evaluate(`fetch('./api/wishes').then(r=>r.json())`);
    assert.equal(persistedWishes.length,9);
    assert.ok(persistedWishes.every(wish=>!('phone' in wish) && !('attendance' in wish)));
    for(const width of [390,1280]) {
        await cdp('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:width<700});
        await scrollTo(width<700?'.guestbook':'#rsvp'); await sleep(300);
        await writeFile(resolve(root,'design-preview',`shared-guestbook-${width}.png`),Buffer.from((await cdp('Page.captureScreenshot',{format:'png'})).data,'base64'));
    }
    const after=await readFile(resolve(root,'index.html'),'utf8');
    assert.match(after,/class="welcome-photo photo-trigger"/,'quiet photo opening is present');
    assert.doesNotMatch(after,/class="invitation-wing/,'ornate gatefold is removed');
    assert.match(after,/assets\/vay-cuoi\.mp3/,'existing background audio is retained');
    await evaluate(`updateMusicState(true)`);
    assert.equal(await evaluate(`document.querySelector('#music').dataset.label`),'Tắt nhạc');
    assert.equal(await evaluate(`getComputedStyle(document.querySelector('#music .ui-icon')).animationName`),'music-note-dance');
    assert.equal(await evaluate(`document.querySelector('#music').getAttribute('aria-pressed')`),'true');
    assert.equal(await evaluate(`document.querySelectorAll('#music svg.ui-icon').length`),1);
    await evaluate(`updateMusicState(false)`);
    assert.equal(await evaluate(`document.querySelector('#music').dataset.label`),'Bật nhạc');
    assert.equal(await evaluate(`getComputedStyle(document.querySelector('#music .ui-icon')).animationName`),'none');
    assert.ok(await evaluate(`document.querySelector('#music svg').innerHTML.includes('M3 3l18 18')`),'muted icon has a diagonal slash');
    assert.equal(await evaluate(`document.querySelectorAll('#music svg.ui-icon').length`),1);
    assert.deepEqual(errors,[]);
    await cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
    await sleep(100);
    assert.equal(await evaluate(`[...document.querySelectorAll('.section-awaiting')].every(s=>s.classList.contains('section-visible'))`),true);
    assert.equal(await evaluate(`document.querySelector('.album-track').getAnimations()[0].playState`),'paused');
    assert.equal(await evaluate(`document.querySelector('#wishViewport').dataset.scrollState`),'paused');
    // A failed network write retains the form and can be retried safely.
    await cdp('Network.enable');
    await cdp('Network.setBlockedURLs',{urls:['*/api/wishes*']});
    await evaluate(`document.querySelector('#form [name="name"]').value='Khách kiểm tra mạng';document.querySelector('#form [name="message"]').value='Lời chúc được giữ lại khi mạng chậm';document.querySelector('#form').requestSubmit()`);
    await evaluate(`new Promise((done,reject)=>{let n=0;const check=()=>{if(!document.querySelector('#form').hasAttribute('aria-busy'))done(true);else if(n++>100)reject(new Error('Form stayed busy'));else setTimeout(check,50)};check()})`);
    assert.equal(await evaluate(`document.querySelector('#form [name="message"]').value`),'Lời chúc được giữ lại khi mạng chậm');
    assert.match(await evaluate(`document.querySelector('#wishStatus').textContent`),/Kết nối đang chậm/);
    assert.equal((await wishStore.read()).responses.length,9);
    await cdp('Network.setBlockedURLs',{urls:[]});
    await evaluate(`document.querySelector('#form').requestSubmit()`);
    await evaluate(`new Promise((done,reject)=>{let n=0;const check=()=>{if(document.querySelector('#wishCount').textContent==='10')done(true);else if(n++>100)reject(new Error('Retry was not saved'));else setTimeout(check,50)};check()})`);
    assert.equal((await wishStore.read()).responses.length,10);
    // A separate, empty browser profile reads the shared wishes without localStorage.
    const {browserContextId}=await send('Target.createBrowserContext');
    try {
        const {targetId:freshTarget}=await send('Target.createTarget',{url:'about:blank',browserContextId});
        const {sessionId:freshSession}=await send('Target.attachToTarget',{targetId:freshTarget,flatten:true});
        await send('Runtime.enable',{},freshSession);
        await send('Page.navigate',{url:`http://127.0.0.1:${server.address().port}/`},freshSession);
        const freshResult=await send('Runtime.evaluate',{expression:`new Promise((done,reject)=>{let n=0;const check=()=>{if(document.querySelector('#wishCount')?.textContent==='10')done({storage:localStorage.length,text:document.querySelector('#wishList').textContent});else if(n++>100)reject(new Error('Fresh visitor did not see shared wishes'));else setTimeout(check,50)};check()})`,awaitPromise:true,returnByValue:true},freshSession);
        assert.equal(freshResult.result.value.storage,0);
        assert.match(freshResult.result.value.text,/Lời chúc được giữ lại khi mạng chậm/);
    } finally { await send('Target.disposeBrowserContext',{browserContextId}); }
    console.log('30 imported photos, 6 five-photo milestones, 18-photo continuous album, all-photo viewer, thumbnails, pause, wishes, opening/music and reduced motion passed');
} finally {
    socket?.close(); chrome.kill(); server.closeAllConnections(); server.close();
}
