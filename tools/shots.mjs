// Screenshots einzelner Abschnitte: node tools/shots.mjs <Ausgabeordner>
import { createRequire } from 'module'; import http from 'http'; import fs from 'fs'; import path from 'path';
const require = createRequire('/opt/npm-tools/node_modules/'); const { chromium } = require('playwright');
const root = path.resolve(import.meta.dirname, '..'), out = process.argv[2] || '/tmp/shots'; fs.mkdirSync(out, { recursive: true });
const types = { js: 'text/javascript', json: 'application/json', css: 'text/css', html: 'text/html', png: 'image/png', webmanifest: 'application/json' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[f.split('.').pop()] || 'text/plain' }); r.end(d); }); }).listen(8123);
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1.5 }); const err = []; p.on('pageerror', e => err.push(e.message)); p.on('console', m => m.type() === 'error' && err.push(m.text()));
await p.goto('http://localhost:8123/'); await p.waitForTimeout(900); await p.screenshot({ path: out + '/0-menu.png' });
await p.click('[data-a=fig]'); await p.waitForTimeout(300); await p.screenshot({ path: out + '/0-fig.png' }); await p.click('[data-a=home]'); await p.click('[data-a=solo]'); await p.click('[data-a=solo-go]');
const S = [[0, 45, 48], [2, 33, 40], [3, 24, 35], [3, 50, 56.3], [4, 16, 31], [5, 40, 46], [6, 9, 11], [6, 41, 49]];
for (const [i, x, x2] of S) { await p.evaluate(([i, a, b]) => { const s = ZW.sim; s.jumpTo(i); const L = s.L.sections[i]; for (const [k, x] of [[0, a], [1, b]]) { const t = s.ph.topAt(L.x + x, L.y - 5, L.y + 9); if (t) { s.P[k].b.x = L.x + x; s.P[k].b.y = t.y + .32; } } ZW.sec = i; document.querySelector('#title').classList.remove('on'); }, [i, x, x2]); if (i === 3 || i === 6) await p.evaluate(() => { for (const e of ZW.sim.ents) if (['socket','crank','latch'].includes(e.t)) e.s[0] = 1; }); await p.waitForTimeout(2600); await p.screenshot({ path: `${out}/${i + 1}-${x}.png` }); }
console.log(err.length ? err : 'keine Fehler'); await b.close(); srv.close();
