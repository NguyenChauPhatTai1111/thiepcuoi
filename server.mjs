import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRuntimeWishStore } from './lib/wish-store.mjs';
import { createWishHandler, sendJson } from './lib/wishes-handler.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const assetsRoot = resolve(root,'assets') + sep;
const wishes = createWishHandler(createRuntimeWishStore());
const mime = { '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.json':'application/json; charset=utf-8', '.ics':'text/calendar; charset=utf-8', '.svg':'image/svg+xml', '.png':'image/png', '.jpg':'image/jpeg', '.webp':'image/webp', '.mp3':'audio/mpeg' };
const server = http.createServer(async (req,res) => {
    try {
        const pathname = new URL(req.url,'http://localhost').pathname;
        if (pathname === '/api/wishes') return wishes(req,res);
        if (!['GET','HEAD'].includes(req.method)) return sendJson(res,405,{ error:'Method not allowed' });
        const relative = pathname === '/' ? 'index.html' : pathname.slice(1);
        const path = resolve(root,relative);
        if (relative !== 'index.html' && (!/^[a-z0-9_./-]+$/i.test(relative) || !path.startsWith(assetsRoot) || !mime[extname(path)])) {
            return sendJson(res,404,{ error:'Not found' });
        }
        let content;
        try { content = await readFile(path); } catch { return sendJson(res,404,{ error:'Not found' }); }
        res.writeHead(200,{ 'Content-Type':mime[extname(path)], 'Content-Length':content.length, 'X-Content-Type-Options':'nosniff' });
        res.end(req.method === 'HEAD' ? undefined : content);
    } catch (error) {
        console.error(error.message);
        if (!res.headersSent) sendJson(res,500,{ error:'Unable to serve invitation' }); else res.end();
    }
});
server.listen(Number(process.env.PORT || 3000),process.env.HOST || '0.0.0.0',() => {
    console.log('Wedding invitation listening on port ' + server.address().port);
});
