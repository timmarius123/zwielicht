// Verbindung zweier Handys per WebRTC. PeerJS vermittelt nur den Kontakt, danach reden die Geräte direkt.
const PREFIX = 'zwielicht-koop-v1-';
const CDN = ['https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js', 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js'];
const CHUNK = 3500; // PeerJS erlaubt 16300 Byte je Nachricht, doppeltes Maskieren von Anführungszeichen eingerechnet
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), v => ABC[v % 32]).join('');
async function lib() {
  if (window.Peer) return window.Peer;
  for (const src of CDN) { try { await new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); setTimeout(no, 9000); }); if (window.Peer) return window.Peer; } catch { /* nächste Quelle */ } }
  throw new Error('Verbindungsdienst nicht erreichbar. Internet prüfen.');
}
export class Net {
  constructor(on) { this.on = on; this.conn = null; this.dead = false; this.seen = 0; this.parts = {}; this.pid = 0; }
  async start(isHost, code) {
    this.isHost = isHost; this.code = code; this.on.status('Verbinde mit dem Vermittlungsdienst …');
    try { this.Peer = await lib(); } catch (e) { this.on.status(e.message, true); return; }
    if (this.dead) return; this.open();
    this.timer = setInterval(() => this.watch(), 1000);
  }
  open() {
    if (this.dead) return; const p = this.peer = this.isHost ? new this.Peer(PREFIX + this.code) : new this.Peer();
    p.on('open', () => { if (this.isHost) this.on.status('Raum ist offen. Warte auf dein Gegenüber …'); else this.dial(); });
    p.on('connection', c => this.isHost ? this.use(c) : c.close());
    p.on('disconnected', () => { if (!this.dead) setTimeout(() => { try { if (!p.destroyed && p.disconnected) p.reconnect(); } catch { /* egal */ } }, 1500); });
    p.on('error', e => {
      if (this.dead || p !== this.peer) return;
      if (e.type === 'peer-unavailable') { this.on.status('Raum ' + this.code + ' ist noch nicht offen. Ich versuche es weiter …'); this.retry = 3; }
      else if (e.type === 'unavailable-id') { this.on.status('Der Raum wird gerade frei. Einen Moment …'); this.again(4000); }
      else if (e.type === 'browser-incompatible') this.on.status('Dieser Browser kann keine Direktverbindung (WebRTC).', true);
      else { this.on.status('Verbindungsproblem. Neuer Versuch …'); this.again(4000); }
    });
  }
  again(ms) { clearTimeout(this.re); this.re = setTimeout(() => { if (this.dead || this.live()) return; try { this.peer.destroy(); } catch { /* egal */ } this.open(); }, ms); }
  dial() { if (this.dead || !this.peer || this.peer.disconnected || this.peer.destroyed) return; this.tries = (this.tries || 0) + 1; this.on.status(this.tries < 3 ? 'Suche Raum ' + this.code + ' …' : 'Raum ' + this.code + ' antwortet nicht. Ich versuche es weiter. Am besten beide ins selbe WLAN gehen.'); this.dialed = performance.now(); this.retry = 12; this.use(this.peer.connect(PREFIX + this.code, { reliable: false, serialization: 'json' })); }
  live() { return this.conn && this.conn.open; }
  use(c) {
    const old = this.conn; this.conn = c;
    c.on('open', () => { if (this.conn !== c) return; if (old && old !== c) try { old.close(); } catch { /* egal */ } this.tries = 0; this.seen = performance.now(); this.on.open(); });
    c.on('data', d => { if (this.conn !== c) return; this.seen = performance.now(); this.receive(d); });
    c.on('close', () => { if (this.conn === c) this.lost(); });
  }
  lost() { if (this.dead) return; this.conn = null; this.on.close(); this.retry = 2; }
  watch() {
    if (this.dead) return;
    if (this.live()) { if (performance.now() - this.seen > 9000 && document.visibilityState === 'visible') { try { this.conn.close(); } catch { /* egal */ } if (this.conn) this.lost(); } return; }
    if (!this.isHost && this.retry > 0 && --this.retry === 0) { if (this.peer?.destroyed) this.open(); else if (this.peer?.disconnected) { this.peer.reconnect(); this.retry = 3; } else this.dial(); }
  }
  send(o) {
    const c = this.conn; if (!c || !c.open) return; const s = JSON.stringify(o);
    try { if (s.length < CHUNK) c.send(s); else { const id = ++this.pid, n = Math.ceil(s.length / CHUNK); for (let k = 0; k < n; k++) c.send('#' + JSON.stringify([id, k, n, s.slice(k * CHUNK, k * CHUNK + CHUNK)])); } } catch { /* Verbindung gerade weg */ }
  }
  receive(d) {
    if (typeof d !== 'string') return; try {
      if (d[0] === '#') { const [id, k, n, s] = JSON.parse(d.slice(1)); if (n > 40) return; const p = this.parts[id] ||= { got: 0, a: [] }; if (p.a[k] === undefined) { p.a[k] = s; p.got++; } if (p.got === n) { delete this.parts[id]; this.on.message(JSON.parse(p.a.join(''))); } } else this.on.message(JSON.parse(d));
    } catch (e) { console.warn('Nachricht unlesbar', e); }
  }
  stop() { this.dead = true; clearInterval(this.timer); clearTimeout(this.re); try { this.peer?.destroy(); } catch { /* egal */ } }
}
