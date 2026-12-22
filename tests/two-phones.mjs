// Zwei Browserseiten spielen über echtes WebRTC. Nur die Kontaktvermittlung (PeerJS-Server) ist hier nachgebaut.
import { createRequire } from 'module'; import http from 'http'; import fs from 'fs'; import path from 'path';
import { Sim } from '../src/sim.js'; import { Bots, load } from './bot.js'; import { RUN } from './play.js';
const require = createRequire('/opt/npm-tools/node_modules/'); const { chromium } = require('playwright'); const root = path.resolve(import.meta.dirname, '..');
const types = { js: 'text/javascript', json: 'application/json', css: 'text/css', html: 'text/html', png: 'image/png' };
const srv = http.createServer((q, r) => { const f = path.join(root, q.url.split('?')[0].replace(/\/$/, '/index.html')); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[f.split('.').pop()] || 'text/plain' }); r.end(d); }); }).listen(8124);
const fake = () => { // gleiche Schnittstelle wie PeerJS 1.5
  const bc = new BroadcastChannel('sig'); class Em { constructor() { this.h = {}; } on(n, f) { (this.h[n] ||= []).push(f); } emit(n, a) { (this.h[n] || []).forEach(f => f(a)); } }
  window.Peer = class extends Em {
    constructor(id) { super(); this.id = id || 'x' + Math.random(); this.cs = {}; setTimeout(() => this.emit('open', this.id), 50); bc.addEventListener('message', async ({ data: m }) => { if (m.to !== this.id || this.destroyed) return; if (m.offer) { const c = this.mk(m.from, m.cid); c.pc.ondatachannel = e => c.ch(e.channel); await c.pc.setRemoteDescription(m.offer); await c.pc.setLocalDescription(await c.pc.createAnswer()); bc.postMessage({ to: m.from, from: this.id, cid: m.cid, answer: c.pc.localDescription.toJSON() }); this.emit('connection', c); } const c = this.cs[m.cid]; if (m.answer) await c.pc.setRemoteDescription(m.answer); if (m.ice && c) c.pc.addIceCandidate(m.ice).catch(() => {}); }); }
    mk(to, cid) { const c = new Em(); this.cs[cid] = c; c.pc = new RTCPeerConnection(); c.pc.onicecandidate = e => e.candidate && bc.postMessage({ to, from: this.id, cid, ice: e.candidate.toJSON() }); c.ch = d => { c.dc = d; d.onopen = () => { c.open = true; c.emit('open'); }; d.onmessage = e => c.emit('data', JSON.parse(e.data)); d.onclose = () => { c.open = false; c.emit('close'); }; }; c.send = o => { const s = JSON.stringify(o); window.maxMsg = Math.max(window.maxMsg || 0, s.length); if (new TextEncoder().encode(s).length >= 16300) throw new Error('Message too big for JSON channel'); c.dc.send(s); }; c.close = () => { c.open = false; c.pc.close(); c.emit('close'); }; return c; }
    connect(to, o) { const cid = Math.random() + '', c = this.mk(to, cid); c.ch(c.pc.createDataChannel('d', { ordered: !!o.reliable })); (async () => { await c.pc.setLocalDescription(await c.pc.createOffer()); bc.postMessage({ to, from: this.id, cid, offer: c.pc.localDescription.toJSON() }); })(); return c; }
    destroy() { this.destroyed = true; Object.values(this.cs).forEach(c => c.pc.close()); }
  };
};
const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 640, height: 300 } }), err = []; await ctx.addInitScript(fake);
const A = await ctx.newPage(), B = await ctx.newPage(); for (const p of [A, B]) { p.on('pageerror', e => err.push(e.message)); await p.goto('http://localhost:8124/'); await p.waitForTimeout(400); }
await A.click('[data-a=host]'); await A.click('[data-a=sec][data-i="3"]'); await A.click('[data-a=host-go]'); const code = await A.textContent('.code'); await A.waitForTimeout(400);
await B.click('[data-a=join]'); await B.fill('#code', code); await B.click('[data-a=join-go]'); for (const p of [A, B]) await p.waitForFunction(() => ZW.mode === 'play', null, { timeout: 9000 });
console.log('verbunden, Raum', code); const g = new Sim(load('lichtwerk.json')); g.jumpTo(3); const bots = new Bots(g); bots.sec = 3; bots.wait(20); RUN[3](bots);
const feed = p => p.evaluate(L => { const f0 = ZW.ses.f; let at = null; window.feedAt = n => at = n; ZW.bot = G => at === null || G.ses.f < at ? 264 : L[Math.min(L.length - 1, G.ses.f - at)][G.me]; }, bots.log);
await feed(A); await feed(B); const at = await A.evaluate(() => ZW.ses.f + 90); for (const p of [A, B]) await p.evaluate(n => feedAt(n), at);
const info = p => p.evaluate(() => ({ f: ZW.ses.f, ep: ZW.ses.epoch, x: ZW.sim.P.map(p => +(p.b.x - ZW.sim.L.sections[3].x).toFixed(3)), ...ZW.ses.stats }));
await A.waitForTimeout(20000); await A.screenshot({ path: '/tmp/shots/A.png' }); await B.screenshot({ path: '/tmp/shots/B.png' }); console.log(await info(A), await info(B));
await A.waitForFunction(n => ZW.ses.f > n, at + bots.log.length + 30, { timeout: 150000 }); await A.waitForTimeout(500); const a = await info(A), c = await info(B); console.log('Ende', a, c);
const same = a.x.join() === c.x.join() && !a.desync && !c.desync && a.x[0] > 78; console.log(same ? 'ok   Rätsel über WebRTC gelöst, beide Seiten gleich' : 'FEHL');
// Verbindungsabbruch: Seite B neu laden, wieder beitreten
await B.reload(); await B.waitForTimeout(500); await B.click('[data-a=join]'); await B.click('[data-a=join-go]'); await B.waitForFunction(() => ZW.mode === 'play', null, { timeout: 25000 }); await B.waitForTimeout(1500); const r = [await info(A), await info(B)]; console.log(Math.abs(r[0].x[0] - r[1].x[0]) < .01 && r[1].f > 20 ? 'ok   Wiedereinstieg an derselben Stelle' : 'FEHL', r); console.log('größte Nachricht', await A.evaluate(() => maxMsg)); console.log(err.length ? err : 'keine Fehler');
await b.close(); srv.close(); process.exit(0);
