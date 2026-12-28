// Runs against the real Node server and local Chrome. No additional packages.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';

const artifacts = await mkdtemp(resolve(tmpdir(), 'wedding-entry-'));
const server = spawn(process.execPath, ['server.mjs'], {
    windowsHide:true, stdio:['ignore','pipe','pipe'],
    env:{ ...process.env, PORT:'0', VERCEL:'', BLOB_READ_WRITE_TOKEN:'', BLOB_STORE_ID:'', WEDDING_DATA_FILE:resolve(artifacts,'responses.json') }
});
let chrome, socket;
const sleep = ms => new Promise(done => setTimeout(done,ms));
try {
    const [serverOutput] = await once(server.stdout,'data');
    const base = `http://127.0.0.1:${String(serverOutput).match(/port (\d+)/)[1]}`;
    chrome = spawn(process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', [
        '--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check',
        '--remote-debugging-port=0',`--user-data-dir=${resolve(artifacts,'profile')}`,'about:blank'
    ], { windowsHide:true, stdio:['ignore','ignore','pipe'] });
    const endpoint = await new Promise((done,reject) => {
        let output='';
        const timer=setTimeout(()=>reject(new Error('Chrome startup timeout')),20000);
        chrome.on('error',reject);
        chrome.stderr.on('data',chunk=>{
            output+=chunk;
            const match=output.match(/DevTools listening on (ws:\/\/\S+)/);
            if(match){clearTimeout(timer);done(match[1]);}
        });
    });
    socket = new WebSocket(endpoint);
    await new Promise((done,reject)=>{socket.onopen=done;socket.onerror=reject;});
    let serial=0;
    const pending=new Map(), errors=[], held=[];
    socket.onmessage=event=>{
        const message=JSON.parse(event.data);
        if(message.method==='Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.exception?.description || message.params.exceptionDetails.text);
        if(message.method==='Fetch.requestPaused') held.push({sessionId:message.sessionId,requestId:message.params.requestId});
        const call=pending.get(message.id);
        if(call){pending.delete(message.id);clearTimeout(call.timer);message.error?call.reject(message.error):call.done(message.result);}
    };
    const send=(method,params={},sessionId)=>new Promise((done,reject)=>{
        const id=++serial;
        pending.set(id,{done,reject,timer:setTimeout(()=>reject(new Error(method+' timeout')),20000)});
        socket.send(JSON.stringify({id,method,params,sessionId}));
    });
    async function createPage({blocked=[],holdImage=false,reduced=false}={}) {
        const {targetId}=await send('Target.createTarget',{url:'about:blank'});
        const {sessionId}=await send('Target.attachToTarget',{targetId,flatten:true});
        const cdp=(method,params={})=>send(method,params,sessionId);
        const evaluate=async expression=>{
            const result=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
            if(result.exceptionDetails)throw new Error(JSON.stringify(result.exceptionDetails));
            return result.result.value;
        };
        await cdp('Runtime.enable');await cdp('Page.enable');await cdp('Network.enable');
        await cdp('Network.setBlockedURLs',{urls:blocked});
        if(holdImage)await cdp('Fetch.enable',{patterns:[{urlPattern:'*assets/photos/sunset.jpg*',requestStage:'Request'}]});
        if(reduced)await cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
        await cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
        await cdp('Page.navigate',{url:base});
        await evaluate(`new Promise((done,reject)=>{let n=0;const check=()=>document.querySelector('#entryLoadingSkip')&&document.querySelector('#invitationAutoscroll')?done(true):n++>100?reject(new Error('Entry did not initialize')):setTimeout(check,25);check();})`);
        return {cdp,evaluate,sessionId,targetId};
    }
    const waitReady=page=>page.evaluate(`new Promise((done,reject)=>{let n=0;const check=()=>document.querySelector('.loader').classList.contains('hide')?done(true):n++>180?reject(new Error('Loading screen stayed visible')):setTimeout(check,25);check();})`);
    const page=await createPage();
    await waitReady(page);
    await sleep(1100);
    await page.evaluate(`Promise.race([document.fonts.ready,new Promise(done=>setTimeout(done,2000))])`);
    const viewports=[[320,568],[360,640],[390,844],[430,932],[767,900],[768,1024],[820,1180],[1023,768],[1024,768],[1280,900],[1440,900],[1920,1080],[844,390]];
    const layouts=[];
    for(const [width,height] of viewports){
        await page.cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<768});
        await sleep(70);
        const layout=await page.evaluate(`(()=>{
            const cover=document.querySelector('#cover'),r=document.querySelector('#open').getBoundingClientRect();
            const thumbs=[...document.querySelectorAll('.welcome-memory')].map(el=>{const b=el.getBoundingClientRect();return {width:b.width,height:b.height,left:b.left,right:b.right}}).filter(b=>b.width>0);
            return {width:innerWidth,height:innerHeight,scrollWidth:cover.scrollWidth,clientWidth:cover.clientWidth,scrollHeight:cover.scrollHeight,clientHeight:cover.clientHeight,cta:{top:r.top,bottom:r.bottom,left:r.left,right:r.right,height:r.height},thumbs};
        })()`);
        assert.ok(layout.scrollWidth<=layout.clientWidth+1,'entry horizontal overflow: '+JSON.stringify(layout));
        assert.ok(layout.cta.left>=0&&layout.cta.right<=width,'CTA fits horizontally');
        if(height>=568)assert.ok(layout.cta.top>=0&&layout.cta.bottom<=height,'CTA visible without scrolling: '+JSON.stringify(layout));
        assert.ok(layout.cta.height>=44&&layout.thumbs.every(x=>x.width>=44&&x.height>=44),'touch targets are at least 44px');
        layouts.push(layout);
        if([320,390,768,1280,1440,1920].includes(width)){
            await page.cdp('Page.captureScreenshot',{format:'png'}).then(({data})=>writeFile(resolve('design-preview',`entry-welcome-${width}.png`),Buffer.from(data,'base64')));
            await page.evaluate(`document.querySelector('.loader').style.cssText='opacity:1;visibility:visible;transition:none'`);
            const loading=await page.evaluate(`(()=>{const l=document.querySelector('.loader');return {width:l.scrollWidth,clientWidth:l.clientWidth,height:l.scrollHeight,clientHeight:l.clientHeight}})()`);
            assert.ok(loading.width<=loading.clientWidth+1&&loading.height<=loading.clientHeight+1,'loader fits viewport: '+JSON.stringify(loading));
            await page.cdp('Page.captureScreenshot',{format:'png'}).then(({data})=>writeFile(resolve('design-preview',`entry-loading-${width}.png`),Buffer.from(data,'base64')));
            await page.evaluate(`document.querySelector('.loader').style.cssText='transition:none'`);
        }
    }
    const colors=await page.evaluate(`(()=>{const css=getComputedStyle(document.documentElement);return Object.fromEntries(['paper','ink','muted','accent','on-accent','gold'].map(k=>[k,css.getPropertyValue('--entry-'+k).trim()]));})()`);
    const luminance=hex=>{
        const rgb=hex.slice(1).match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
        return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;
    };
    const contrast=(a,b)=>{const values=[luminance(a),luminance(b)].sort((a,b)=>b-a);return (values[0]+.05)/(values[1]+.05);};
    const contrasts={body:contrast(colors.ink,colors.paper),muted:contrast(colors.muted,colors.paper),button:contrast(colors['on-accent'],colors.accent)};
    assert.ok(Object.values(contrasts).every(value=>value>=4.5),'text contrast meets AA: '+JSON.stringify(contrasts));
    await page.cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
    await page.evaluate(`document.querySelector('#open').focus()`);
    await page.cdp('Input.dispatchKeyEvent',{type:'keyDown',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});
    await page.cdp('Input.dispatchKeyEvent',{type:'keyUp',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});
    assert.equal(await page.evaluate(`document.activeElement.classList.contains('welcome-photo')`),true,'Tab wraps within the opening dialog');
    await page.cdp('Input.dispatchKeyEvent',{type:'keyDown',key:'Tab',code:'Tab',windowsVirtualKeyCode:9,modifiers:8});
    await page.cdp('Input.dispatchKeyEvent',{type:'keyUp',key:'Tab',code:'Tab',windowsVirtualKeyCode:9,modifiers:8});
    assert.equal(await page.evaluate(`document.activeElement.id`),'open','Shift+Tab wraps to the last control');
    assert.ok(await page.evaluate(`[...document.querySelectorAll('.welcome-memory')].every(el=>{const r=el.getBoundingClientRect();return r.width>=44&&r.height>=44})`),'photo preview has 44px targets');
    await page.evaluate(`document.querySelector('.welcome-photo').click()`);
    assert.equal(await page.evaluate(`document.querySelector('#lightbox').classList.contains('open')`),true);
    await page.cdp('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
    assert.equal(await page.evaluate(`document.querySelector('#lightbox').classList.contains('open')`),false);
    assert.equal(await page.evaluate(`document.body.classList.contains('lock')`),true);
    await page.evaluate(`window.entryOpenEvents=0;document.addEventListener('invitation:opened',()=>window.entryOpenEvents++);document.querySelector('#open').click();document.querySelector('#open').click()`);
    await sleep(180);
    await page.cdp('Page.captureScreenshot',{format:'png'}).then(({data})=>writeFile('design-preview/entry-opening-01.png',Buffer.from(data,'base64')));
    await sleep(440);
    assert.equal(await page.evaluate(`document.body.classList.contains('invite-opened')`),true,'invitation opens after the transition');
    await page.cdp('Page.captureScreenshot',{format:'png'}).then(({data})=>writeFile('design-preview/entry-opening-02.png',Buffer.from(data,'base64')));
    await sleep(480);
    await page.cdp('Page.captureScreenshot',{format:'png'}).then(({data})=>writeFile('design-preview/entry-opening-03.png',Buffer.from(data,'base64')));
    await sleep(1000);
    assert.equal(await page.evaluate('window.entryOpenEvents'),1,'opening is idempotent');
    assert.equal(await page.evaluate(`document.querySelector('main').inert`),false,'content is keyboard accessible after opening');
    assert.equal(await page.evaluate(`document.activeElement.classList.contains('hero')`),true,'focus transfers to invitation');

    const broken=await createPage({blocked:['*assets/photos/sunset.jpg*']});
    await waitReady(broken);
    assert.equal(await broken.evaluate(`document.querySelector('.welcome-photo').classList.contains('is-unavailable')`),true,'broken photograph has a fallback');
    assert.equal(await broken.evaluate(`document.querySelector('#open').disabled`),false,'a missing photograph does not block the invitation');
    await broken.evaluate(`document.querySelector('#open').click()`);
    await sleep(2050);
    assert.equal(await broken.evaluate(`document.body.classList.contains('invite-opened')`),true,'tapping the open button opens the invitation');

    const slow=await createPage({holdImage:true});
    assert.equal(await slow.evaluate(`document.querySelector('.loader').classList.contains('hide')`),false,'loading state remains while primary image is pending');
    await slow.evaluate(`document.querySelector('#entryLoadingSkip').click()`);
    assert.equal(await slow.evaluate(`document.querySelector('#cover').inert`),false,'skip loading reveals the invitation immediately');
    const bounded=await createPage({holdImage:true});
    await waitReady(bounded);
    assert.equal(await bounded.evaluate(`document.querySelector('#cover').inert`),false,'slow image cannot hold the loader indefinitely');
    for(const item of held)await send('Fetch.failRequest',{requestId:item.requestId,errorReason:'Aborted'},item.sessionId).catch(()=>{});

    const reduced=await createPage({reduced:true});
    await waitReady(reduced);
    assert.equal(await reduced.evaluate(`getComputedStyle(document.querySelector('.entry-loading-line'),'::after').animationName`),'none');
    assert.ok(await reduced.evaluate(`parseFloat(getComputedStyle(document.querySelector('#cover')).transitionDuration)<=.001`),'reduced motion removes perceptible transitions');
    await reduced.evaluate(`document.querySelector('#open').click()`);await sleep(80);
    assert.equal(await reduced.evaluate(`document.body.classList.contains('invite-opened')`),true);
    assert.equal(await reduced.evaluate(`document.querySelector('#invitationAutoscroll').getAttribute('aria-pressed')`),'false');
    assert.deepEqual(errors,[]);
    const report={viewports:layouts,contrastRatios:contrasts,checks:['keyboard focus containment','photo viewer and Escape','single opening event','missing image fallback','manual loading skip','bounded wait for slow image','reduced motion','no runtime exceptions']};
    await writeFile('design-preview/entry-checks.json',JSON.stringify(report,null,2)+'\n');
    console.log(`Entry passed: ${viewports.length} viewports; contrast ${JSON.stringify(contrasts)}; keyboard, image failure, slow network, reduced motion and opening state.`);
} finally {
    socket?.close();chrome?.kill();server.kill();
}
