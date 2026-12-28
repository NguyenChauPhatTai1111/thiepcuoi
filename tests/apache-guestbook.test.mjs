import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { mkdtemp, writeFile, readFile, access } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';

const apache=process.env.APACHE_ROOT || 'C:/laragon/bin/apache/httpd-2.4.62-240904-win64-VS17';
const php=process.env.PHP_ROOT || 'C:/laragon/bin/php/php-8.3.26-Win32-vs16-x64';
let available=true;
try { await access(resolve(apache,'bin/httpd.exe'));await access(resolve(php,'php8apache2_4.dll')); } catch { available=false; }

test('Apache serves GET/POST in a subdirectory and protects the shared JSON',{skip:!available},async () => {
    const artifacts=await mkdtemp(resolve(tmpdir(),'wedding-apache-'));
    const root=fileURLToPath(new URL('../',import.meta.url)).replaceAll('\\','/').replace(/\/$/,'');
    const portFinder=createServer();await new Promise(done=>portFinder.listen(0,'127.0.0.1',done));
    const port=portFinder.address().port;await new Promise(done=>portFinder.close(done));
    const localPath=path=>path.replaceAll('\\','/');
    const config=resolve(artifacts,'httpd.conf');
    await writeFile(resolve(artifacts,'php.ini'),'display_errors=Off\nlog_errors=On\ndate.timezone=UTC\n');
    await writeFile(config,`
ServerRoot "${apache}"
Listen 127.0.0.1:${port}
ServerName localhost
LoadModule authz_core_module modules/mod_authz_core.so
LoadModule dir_module modules/mod_dir.so
LoadModule mime_module modules/mod_mime.so
LoadModule rewrite_module modules/mod_rewrite.so
LoadModule alias_module modules/mod_alias.so
LoadModule php_module "${php}/php8apache2_4.dll"
PHPIniDir "${localPath(artifacts)}"
TypesConfig "${apache}/conf/mime.types"
ErrorLog "${localPath(resolve(artifacts,'error.log'))}"
PidFile "${localPath(resolve(artifacts,'httpd.pid'))}"
DocumentRoot "${root}"
Alias /thiepcuoichinh/ "${root}/"
DirectoryIndex index.html
<Directory "${root}">
    AllowOverride All
    Require all granted
</Directory>
<FilesMatch "\\.php$">
    SetHandler application/x-httpd-php
</FilesMatch>
`);
    const child=spawn(resolve(apache,'bin/httpd.exe'),['-X','-f',localPath(config)],{
        windowsHide:true,stdio:['ignore','pipe','pipe'],
        env:{...process.env,PATH:php+';'+process.env.PATH,WEDDING_DATA_FILE:resolve(artifacts,'responses.json')}
    });
    let startup=''; child.stderr.on('data',chunk=>{startup+=chunk;});
    const base=`http://127.0.0.1:${port}/thiepcuoichinh/`;
    const send=data=>fetch(base+'api/wishes',{method:'POST',headers:{'Content-Type':'application/json',Origin:`http://127.0.0.1:${port}`},body:JSON.stringify(data)});
    try {
        for(let tries=0;;tries++) {
            try {const response=await fetch(base+'api/wishes');if(response.status===200)break;} catch {}
            if(tries>80 || child.exitCode!==null) throw new Error('Apache failed to start: '+startup);
            await delay(100);
        }
        const get=await fetch(base+'api/wishes');assert.equal(get.headers.get('x-wedding-api'),'php-json');assert.deepEqual(await get.json(),[]);
        assert.equal((await fetch(base+'api/wishes.php')).status,200);
        const submission={name:'Khách kiểm tra Apache',phone:'0901234567',attendance:'yes',guests:'2',message:'Lời chúc từ PHP',submissionId:'apache-test-1234567890'};
        const response=await send(submission);assert.equal(response.status,201);
        const wishes=await response.json();assert.equal(wishes[0].message,submission.message);assert.ok(!('phone' in wishes[0]));
        assert.equal((await send(submission)).status,200);
        assert.equal((await send({...submission,message:'Đổi nội dung'})).status,409);
        const parallel=await Promise.all(Array.from({length:8},(_,i)=>send({name:'Khách '+i,attendance:'yes',message:'Lời chúc '+i})));
        assert.ok(parallel.every(result=>result.status===201));
        const saved=JSON.parse(await readFile(resolve(artifacts,'responses.json'),'utf8'));
        assert.equal(saved.responses.length,9);assert.equal(saved.responses.at(-1).phone,'0901234567');
        assert.equal((await send({})).status,201);
        const optional={side:'bride',guests:'',submissionId:'optional-test-1234567890'};
        assert.equal((await send(optional)).status,201);
        assert.equal((await send(optional)).status,200);
        assert.equal((await send({...optional,side:'groom'})).status,409);
        const optionalSaved=JSON.parse(await readFile(resolve(artifacts,'responses.json'),'utf8')).responses[0];
        assert.equal(optionalSaved.name,'Khách mời');assert.equal(optionalSaved.side,'bride');
        assert.equal(optionalSaved.guests,null);assert.equal(optionalSaved.phone,'');assert.equal(optionalSaved.attendance,'');
        assert.equal((await fetch(base+'data/responses.json')).status,403);
        assert.equal((await fetch(base+'lib/wish-store.mjs')).status,403);
        assert.equal((await fetch(base+'api/wishes',{method:'POST',headers:{'Content-Type':'application/json',Origin:'https://another-site.example'},body:JSON.stringify(submission)})).status,403);
        assert.equal((await fetch(base+'api/wishes',{method:'POST',headers:{'Content-Type':'application/json'},body:'{unfinished'})).status,400);
    } finally {
        if(child.exitCode===null){const stopped=once(child,'exit');child.kill();await stopped;}
    }
});
