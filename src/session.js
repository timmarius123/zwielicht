// Rollback-Netcode: Beide Handys rechnen die ganze Welt selbst und tauschen nur Eingaben aus.
// Kommt eine Eingabe des anderen verspätet an, wird kurz zurückgespult und neu gerechnet.
import { NEUTRAL } from './sim.js';
const RING = 64, MAX_AHEAD = 14, DELAY = 1;
export function hashState(s) { let h = 2166136261; const f = new Float64Array(1), u = new Uint32Array(f.buffer); for (const v of s.n) { f[0] = v + 0; h = Math.imul(h ^ u[0], 16777619); h = Math.imul(h ^ u[1], 16777619); } return h >>> 0; }

export class Session {
  constructor(sim, me, send) { this.sim = sim; this.me = me; this.send = send; this.epoch = 0; this.stats = { rollbacks: 0, max: 0, resync: 0, ping: 0 }; this.onRollback = null; this.reset(); }
  reset() {
    this.f = 0; this.inp = [[], []]; this.used = []; this.saves = new Array(RING); this.conf = -1; this.acked = -1; this.rb = Infinity; this.hashes = new Map(); this.other = new Map();
    this.last = NEUTRAL; this.remoteF = 0; this.adv = 0; this.rAdv = 0; this.skip = 0; this.stalled = 0; this.lastH = 0; this.outH = undefined;
    for (let i = 0; i < DELAY; i++) this.inp[0][i] = this.inp[1][i] = NEUTRAL; this.conf = DELAY - 1; this.acked = DELAY - 1;
  }
  // Host: aktuellen Zustand als neue gemeinsame Basis verteilen
  sync() { this.epoch++; const s = this.sim.save(); this.reset(); this.send?.({ t: 'sync', e: this.epoch, s }); }
  applySync(m) { this.epoch = m.e; this.sim.load(m.s); this.reset(); this.stats.resync++; }
  message(m) {
    if (m.t !== 'i' || m.e !== this.epoch) return;
    const o = 1 - this.me;
    if (m.a > this.acked) this.acked = m.a;
    if (m.f > this.remoteF) { this.remoteF = m.f; this.adv = this.f - m.f; this.rAdv = m.d; }
    if (m.p) this.stats.ping = Math.max(0, performance.now() - m.p) ;
    this.echo = m.ts;
    if (m.s <= this.conf + 1) for (let k = 0; k < m.i.length; k++) {
      const fr = m.s + k; if (fr <= this.conf) continue; const v = m.i[k]; this.inp[o][fr] = v; this.conf = fr; this.last = v;
      if (fr < this.f && this.used[fr] !== v && fr < this.rb) this.rb = fr;
    }
    if (m.h) { this.other.set(m.h[0], m.h[1]); this.compare(m.h[0]); }
  }
  compare(F) { const a = this.hashes.get(F), b = this.other.get(F); if (a === undefined || b === undefined) return; this.hashes.delete(F); this.other.delete(F); if (a !== b) { this.stats.desync = (this.stats.desync || 0) + 1; if (this.me === 0) this.sync(); } }
  step() {
    const o = 1 - this.me, f = this.f, r = this.inp[o][f] ?? this.last, l = this.inp[this.me][f] ?? NEUTRAL;
    this.used[f] = r; this.saves[f % RING] = this.sim.save(); this.me ? this.sim.step(r, l) : this.sim.step(l, r); this.f++;
  }
  // Liefert true, wenn die Welt einen Schritt weiter ist
  tick(input) {
    if (!this.send) { this.me ? this.sim.step(input[1], input[0]) : this.sim.step(input[0], input[1]); return true; } // allein
    if (this.rb < this.f) {
      const end = this.f, n = end - this.rb; this.onRollback?.(0); this.sim.load(this.saves[this.rb % RING]); this.f = this.rb; this.rb = Infinity; while (this.f < end) this.step(); this.onRollback?.(1);
      this.stats.rollbacks++; if (n > this.stats.max) this.stats.max = n;
    }
    // Prüfsumme über einen Zustand, der sich nicht mehr ändern kann
    const F = Math.floor(Math.min(this.conf + 1, this.f - 1) / 60) * 60; if (F > 0 && F !== this.lastH && this.f - F < RING - 2) { this.lastH = F; const h = hashState(this.saves[F % RING]); this.hashes.set(F, h); this.outH = [F, h]; this.compare(F); if (this.epochSent !== this.epoch) this.epochSent = this.epoch; }
    // Wer vorausläuft, wartet ab und zu ein Bild
    if ((this.adv - this.rAdv) / 2 > 1.5 && ++this.skip >= 8) { this.skip = 0; this.adv--; this.transmit(); return false; }
    if (this.f - this.conf > MAX_AHEAD) { this.stalled++; if (this.stalled % 4 === 1) this.transmit(); return false; }
    this.stalled = 0; this.inp[this.me][this.f + DELAY] = input[0]; this.step(); this.transmit();
    const old = this.f - RING * 4; if (old > 0) { delete this.inp[0][old]; delete this.inp[1][old]; delete this.used[old]; }
    return true;
  }
  transmit() {
    const s = this.acked + 1, i = []; for (let k = s; k < this.f + DELAY && i.length < 60; k++) i.push(this.inp[this.me][k] ?? NEUTRAL);
    this.send({ t: 'i', e: this.epoch, s, i, a: this.conf, f: this.f, d: this.adv, h: this.outH, ts: Math.round(performance.now()), p: this.echo }); this.outH = undefined; this.echo = undefined;
  }
}
