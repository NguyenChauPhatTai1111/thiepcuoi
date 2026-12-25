import { mkdir, copyFile, cp } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const root = fileURLToPath(new URL('../',import.meta.url));
const output = resolve(root,'dist');
await mkdir(output,{ recursive:true });
await copyFile(resolve(root,'index.html'),resolve(output,'index.html'));
await cp(resolve(root,'assets'),resolve(output,'assets'),{ recursive:true });
console.log('Built dist: invitation and public assets. The guestbook API runs as a Vercel Function.');
