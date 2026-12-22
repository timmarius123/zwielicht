// Spielregeln. Läuft auf beiden Handys mit denselben Eingaben identisch ab.
// Darum gilt hier: kein Math.random, kein Date, kein Math.sin/cos (stattdessen sincos).
import { Physics, Body, box, clamp, sincos } from './physics.js';
import { buildLevel } from './level.js';
import { T, DT } from './tuning.js';

export const BTN = { JUMP: 1, GRAB: 2, RESET: 4 };
export const packInput = (x, y, b) => (Math.round(clamp(x, -1, 1) * 8) + 8) | ((Math.round(clamp(y, -1, 1) * 8) + 8) << 5) | (b << 10);
export const NEUTRAL = packInput(0, 0, 0);
export const MODE = { WALK: 0, ROPE: 1, MANTLE: 2, VINE: 3, PULL: 4, DEAD: 5 };
const STAND = [[0, 0, .3], [0, .3, .3], [0, .6, .3]], DUCK = [[0, 0, .3], [0, .05, .3]];
const PF = ['mode', 'mt', 'sx', 'sy', 'mx', 'my', 'mref', 'ref', 'rs', 'hold', 'grab', 'goff', 'use', 'face', 'ground', 'gid', 'nx', 'ny', 'coyote', 'jbuf', 'pj', 'pg', 'duck', 'boost', 'pose', 'cool', 'drop', 'swim', 'wind', 'cp', 'stuck', 'air', 'deaths', 'rt', 'wall', 'kick', 'ow', 'glide', 'push'];

function compile(s) { // "a&!b|c" -> ODER von UND-Gruppen, Werte 0..1
  if (s === undefined) return null;
  return s.split('|').map(g => g.split('&').map(t => t[0] === '!' ? [t.slice(1), 1] : [t, 0]));
}

export class Sim {
  constructor(json) {
    this.L = buildLevel(json); this.ph = new Physics(); this.ents = []; this.sigNames = []; this.sig = [];
    const ph = this.ph;
    for (const p of this.L.polys) for (let i = 0; i < p.pts.length; i++) { const a = p.pts[i], b = p.pts[(i + 1) % p.pts.length]; ph.addSeg(a[0], a[1], b[0], b[1]); }
    for (const o of this.L.oneway) ph.addSeg(o[0], o[1], o[2], o[3], true);
    this.P = [0, 1].map(i => {
      const c = this.L.sections[0].cp, b = ph.add(new Body({ x: c[0] + i * .9, y: c[1] + .35, circles: STAND, imx: 1, imy: 1, m: 1, mu: 0, player: i + 1, g: 0 }));
      const p = {}; for (const k of PF) p[k] = 0; p.face = 1; p.ny = 1; p.b = b; p.i = i; return p;
    });
    for (const o of this.L.objects) this.addEnt(o);
    for (const e of this.ents) { e.inx = compile(e.o.in); if (e.o.out) e.oi = this.sigIndex(e.o.out); }
    for (const e of this.ents) if (e.inx) e.inx = e.inx.map(g => g.map(([n, inv]) => { const i = this.sigNames.indexOf(n); if (i < 0) throw new Error('Unbekanntes Signal ' + n + ' bei ' + e.t); return [i, inv]; }));
    this.frame = 0; this.cp = 0; this.done = 0; this.init = this.save();
  }
  sigIndex(n) { let i = this.sigNames.indexOf(n); if (i < 0) { i = this.sigNames.push(n) - 1; this.sig.push(0); } return i; }
  read(e) { if (!e.inx) return 1; let r = 0; for (const g of e.inx) { let v = 1; for (const [i, inv] of g) { const s = inv ? 1 - this.sig[i] : this.sig[i]; if (s < v) v = s; } if (v > r) r = v; } return r; }
  addEnt(o) {
    const e = { o, t: o.t, i: this.ents.length, s: [], b: null, x: o.x, y: o.y, w: o.w || 1, h: o.h || 1, sec: o.sec }; this.ents.push(e);
    const add = q => { const b = this.ph.add(new Body(q)); b.ent = e; b.sec = o.sec; b.x0 = b.x; b.y0 = b.y; return b; };
    const dynBox = (w, h, m, more) => add({ x: o.x, y: o.y + h / 2, poly: box(w, h), m, imx: 1 / m, imy: 1 / m, ii: .6 * 12 / (m * (w * w + h * h)), a: 0, damp: 1, ...more });
    switch (o.t) {
      case 'crate': e.w = o.w || 1.2; e.h = o.h || 1.2; e.b = dynBox(e.w, e.h, o.m || 1.5, { mu: o.mu || .27 }); break;
      case 'ball': e.b = add({ x: o.x, y: o.y + o.r, circles: [[0, 0, o.r]], m: o.m || 2, imx: 1 / (o.m || 2), imy: 1 / (o.m || 2), ii: 2 / ((o.m || 2) * o.r * o.r), mu: .8 }); break;
      case 'item': e.w = e.h = .6; e.b = add({ x: o.x, y: o.y + .3, poly: box(.56, .56), m: .4, imx: 2.5, imy: 2.5, ii: 20, item: true, mu: .7, damp: 1 }); e.s = [0]; break;
      case 'mover': e.b = add({ x: o.x, y: o.y + e.h / 2, poly: box(e.w, e.h), kin: true, fixed: true }); e.s = [0]; break;
      case 'seesaw': e.h = o.h || .25; e.b = add({ x: o.x, y: o.y, poly: box(e.w, e.h), ii: 12 / ((o.m || 1.2) * e.w * e.w), lim: o.lim || .35, noTerrain: true, mu: .9, damp: 2.5 }); break;
      case 'pulley': {
        const m = o.m || [.8, .8], y1 = o.y + (o.start || 0), sum = 2 * o.y + o.travel;
        const mk = (x, y, m) => add({ x, y: y - .125, poly: box(e.w, .25), m, imy: 1 / m, mu: .9, damp: 2 });
        e.b = mk(o.x, y1, m[0]); e.b2 = mk(o.x + o.dx, sum - y1, m[1]); e.s = [0, 0, 0]; this.ph.pulleys.push({ a: e.b, b: e.b2, sum: sum - .25, lo: o.y - .125, hi: o.y + o.travel - .125, e }); break;
      }
      case 'plate': e.s = [0]; break;
      case 'lever': e.s = [o.on || 0]; break;
      case 'crank': e.s = [0, 0]; break;
      case 'socket': e.s = [0]; break;
      case 'zone': e.s = [0]; break;
      case 'rope': e.s = [o.a || 0, 0]; break;
      case 'water': e.s = [o.lo]; break;
      case 'wind': e.s = [0]; break;
      case 'bounce': e.s = [0]; break;
      case 'latch': e.s = [0]; break;
      case 'vine': case 'hazard': case 'wire': case 'lamp': case 'goal': case 'gear': e.s = [0]; break;
      default: throw new Error('Unbekannter Objekttyp ' + o.t);
    }
  }
  // ---------- Zustand sichern/laden (für Rollback und Synchronisation)
  save() {
    const n = [this.frame, this.cp, this.done];
    for (const b of this.ph.bodies) n.push(b.x, b.y, b.a, b.vx, b.vy, b.w);
    for (const p of this.P) for (const k of PF) n.push(p[k]);
    for (const e of this.ents) for (const v of e.s) n.push(v);
    for (const v of this.sig) n.push(v);
    const c = []; for (const [k, v] of this.ph.cache) c.push(k, v[0], v[1]);
    return { n, c };
  }
  load(s) {
    let i = 0; const n = s.n; this.frame = n[i++]; this.cp = n[i++]; this.done = n[i++];
    for (const b of this.ph.bodies) { b.x = n[i++]; b.y = n[i++]; b.a = n[i++]; b.vx = n[i++]; b.vy = n[i++]; b.w = n[i++]; b.sync(); }
    for (const p of this.P) { for (const k of PF) p[k] = n[i++]; this.shape(p); }
    for (const e of this.ents) for (let k = 0; k < e.s.length; k++) e.s[k] = n[i++];
    for (let k = 0; k < this.sig.length; k++) this.sig[k] = n[i++];
    this.ph.cache = new Map(); for (let k = 0; k < s.c.length; k += 3) this.ph.cache.set(s.c[k], [s.c[k + 1], s.c[k + 2]]);
  }
  shape(p) { p.b.circles = p.duck ? DUCK : STAND; p.b.ghost = p.mode !== 0 && p.mode !== 3; p.b.drop = p.drop; }
  resetSection(si) {
    const keep = this.save(), f = this.frame, cp = this.cp, dn = this.done; this.load(this.init); const fresh = this.ph.bodies.map(b => [b.x, b.y, b.a]), fs = this.ents.map(e => e.s.slice()), sg = this.sig.slice();
    this.load(keep); this.frame = f; this.cp = cp; this.done = dn;
    this.ph.bodies.forEach((b, i) => { if (b.sec === si) { [b.x, b.y, b.a] = fresh[i]; b.vx = b.vy = b.w = 0; b.sync(); } });
    this.ents.forEach((e, i) => { if (e.sec === si) e.s = fs[i]; });
    this.sigNames.forEach((n, i) => { if (n.startsWith(si + '_')) this.sig[i] = sg[i]; });
    for (const p of this.P) this.toCheckpoint(p, si);
  }
  jumpTo(si) { this.load(this.init); this.cp = si; for (const p of this.P) { p.cp = si; this.toCheckpoint(p, si); } this.setActive(); }
  toCheckpoint(p, si) {
    const c = this.L.sections[si].cp; this.release(p); p.mode = 0; p.duck = 0; p.stuck = 0; p.cool = 0; p.b.x = c[0] + p.i * .9; p.b.y = c[1] + .4; p.b.vx = p.b.vy = 0; this.shape(p);
  }
  release(p) { if (p.hold) { const e = this.ents[p.hold - 1]; e.s[0] = 0; e.b.vx = p.b.vx; e.b.vy = p.b.vy; p.hold = 0; } p.grab = 0; p.use = 0; p.pose = 0; p.ref = 0; }
  kill(p) { if (p.mode === MODE.DEAD) return; this.release(p); p.mode = MODE.DEAD; p.mt = T.respawn; p.deaths++; p.b.vx = 0; p.b.vy = 0; this.shape(p); }
  setActive() { const a = this.P[0].b.x, b = this.P[1].b.x; for (const o of this.ph.bodies) o.active = Math.abs(o.x - a) < 45 || Math.abs(o.x - b) < 45; }
  near(e) { return Math.abs(e.x - this.P[0].b.x) < 90 || Math.abs(e.x - this.P[1].b.x) < 90; }

  // ---------- ein Zeitschritt (1/60 s)
  step(i0, i1) {
    this.frame++; this.setActive(); const ph = this.ph; ph.links = [];
    for (const p of this.P) this.shape(p); for (const e of this.ents) if (e.t === 'item') e.b.ghost = e.s[0] > 0;
    const I = [i0, i1].map(v => ({ x: ((v & 31) - 8) / 8, y: (((v >> 5) & 31) - 8) / 8, j: v >> 10 & 1, g: v >> 11 & 1, r: v >> 12 & 1 }));
    // zurücksetzen: eine Person hält die Taste 40 Frames
    for (const p of this.P) { if (I[p.i].r) { p.rt++; if (p.rt === 40) { this.resetSection(this.cp); return; } } else p.rt = 0; }
    this.emit(); this.consume();
    for (const b of ph.bodies) {
      if (!b.active || b.player || b.fixed) continue;
      if (b.item && b.ghost) continue;
      b.vy -= T.gravity * DT * (b.imy > 0 ? 1 : 0); if (b.damp) b.w *= 1 - b.damp * DT;
      if (b.vy < -18) b.vy = -18;
    }
    this.water();
    for (const p of this.P) this.control(p, I[p.i], this.P[1 - p.i]);
    ph.collide(); this.preGround(); ph.solve(DT); this.post();
  }
  emit() {
    const S = this.sig; for (let i = 0; i < S.length; i++) S[i] = 0;
    const out = (e, v) => { if (e.oi !== undefined && v > S[e.oi]) S[e.oi] = v; };
    for (const e of this.ents) {
      const o = e.o, s = e.s;
      switch (e.t) {
        case 'plate': {
          let m = 0; for (const b of this.ph.bodies) {
            if (!b.active || b.ghost || b.fixed || Math.abs(b.x - e.x) > e.w / 2 + .15 || b === e.b) continue;
            let lo = b.y - .3; if (b.wv) { lo = 1e9; for (const v of b.wv) if (v[1] < lo) lo = v[1]; } else if (!b.player) lo = b.y - b.circles[0][2];
            if (Math.abs(lo - e.y) < .14) m += b.m;
          }
          const on = m >= (o.need || .9) ? 1 : 0; s[0] = o.latch && s[0] ? 1 : on; out(e, s[0]); break;
        }
        case 'lever': out(e, s[0]); break;
        case 'crank': {
          let n = 0, d = 0; for (const p of this.P) if (p.use === e.i + 1) { n++; }
          const lock = this.read(e); s[1] = n && lock > .5 ? 1 : 0;
          if (s[1]) s[0] = Math.min(1, s[0] + n * DT / (o.time || 2.5)); else if (!o.keep || (o.keep !== 1)) s[0] = Math.max(0, s[0] - DT / (o.back || 3));
          out(e, s[0]); break;
        }
        case 'latch': out(e, s[0]); break;
        case 'socket': out(e, s[0] ? 1 : 0); break;
        case 'zone': { let n = 0; for (const p of this.P) if (p.mode !== 5 && Math.abs(p.b.x - e.x) < e.w / 2 && p.b.y > e.y && p.b.y < e.y + e.h) n++; s[0] = o.latch && s[0] ? 1 : n >= (o.n || 1) ? 1 : 0; out(e, s[0]); break; }
      }
    }
  }
  consume() {
    for (const e of this.ents) {
      const o = e.o, s = e.s;
      if (e.t === 'mover') {
        const want = this.read(e), L = Math.sqrt(o.to[0] * o.to[0] + o.to[1] * o.to[1]), sp = (o.speed || 2) * DT / L; let t = s[0] + clamp(want - s[0], -(o.back ? o.back * DT / L : sp), sp);
        const nx = o.x + o.to[0] * t, ny = o.y + e.h / 2 + o.to[1] * t, b = e.b;
        if (ny < b.y - 1e-9) { const lo = b.y - e.h / 2; for (const c of this.ph.bodies) { if (c === b || !c.active || c.ghost || c.fixed || Math.abs(c.x - b.x) > e.w / 2 + .28) continue; let top = c.player ? c.y + c.circles[c.circles.length - 1][1] + .3 : c.y + (c.poly ? Math.abs(c.ent.h) / 2 : c.R); if (top > lo - .06 && top < lo + .4) t = s[0]; } }
        s[0] = t; const X = o.x + o.to[0] * t, Y = o.y + e.h / 2 + o.to[1] * t; b.vx = (X - b.x) / DT; b.vy = (Y - b.y) / DT; b.x = X; b.y = Y; b.sync();
      } else if (e.t === 'latch') { if (this.read(e) > .97) s[0] = 1; }
      else if (e.t === 'water') { const w = o.lo + (o.hi - o.lo) * (e.inx ? this.read(e) : 0), v = (o.speed || .7) * DT; s[0] += clamp(w - s[0], -v, v); }
      else if (e.t === 'wind') s[0] += clamp((e.inx ? (this.read(e) > .5 ? 1 : 0) : 1) - s[0], -.04, .04);
      else if (e.t === 'wire' || e.t === 'lamp' || e.t === 'gear') s[0] += clamp(this.read(e) - s[0], -.06, .06);
      else if (e.t === 'rope') {
        const on = this.P.filter(p => p.mode === 1 && p.ref === e.i + 1); let l = o.len * .8; if (on.length) l = Math.max(...on.map(p => p.rs));
        // Echtes Pendel ohne Anschlag. Schwung holen bringt umso weniger, je mehr Energie schon drin ist,
        // dadurch läuft der Ausschlag sanft gegen ropeMax statt dagegenzustoßen.
        const [sn, cs] = sincos(s[0]), top = 1 - sincos(T.ropeMax)[1], en = (s[1] * s[1] * l / (2 * T.ropeG) + 1 - cs) / top;
        for (const p of on) { const x = p.push, with_ = x * s[1] > 0, k = with_ ? Math.sqrt(clamp(1 - en, 0, 1)) : 1; s[1] += x * T.ropePump * cs * k * DT / l; }
        s[1] += -T.ropeG / l * sn * DT; s[1] *= 1 - (on.length ? en > 1 ? 1.5 : .06 : .9) * DT; s[0] += s[1] * DT;
      } else if (e.t === 'bounce' && s[0] > 0) s[0] = Math.max(0, s[0] - .06);
    }
  }
  waterAt(x, y) { for (const e of this.ents) if (e.t === 'water' && Math.abs(x - e.x) < e.w / 2 && y > e.y - .5) return e; return null; }
  water() {
    for (const e of this.ents) if (e.t === 'water' && this.near(e)) for (const b of this.ph.bodies) {
      if (!b.active || b.ghost || !b.poly || !(b.imx > 0) || Math.abs(b.x - e.x) > e.w / 2 || b.y - b.R > e.s[0] || b.y < e.y - 1) continue;
      const L = e.s[0]; let lo = 1e9, hi = -1e9, sum = 0; for (const v of b.wv) { if (v[1] < lo) lo = v[1]; if (v[1] > hi) hi = v[1]; if (v[1] < L) sum += L - v[1]; } if (sum <= 0) continue;
      const f = clamp((L - lo) / (hi - lo), 0, 1), F = 1.75 * b.ent.w * b.ent.h * T.gravity * f * DT;
      for (const v of b.wv) if (v[1] < L) this.ph.imp(b, 0, F * (L - v[1]) / sum, v[0] - b.x, 0); // Auftrieb nach Archimedes
      b.vx *= 1 - .8 * f * DT; b.vy *= 1 - 3 * f * DT;
      b.w *= 1 - 2.5 * DT;
    }
  }
  // Was würde "Greifen" gerade tun? Auch für die Anzeige auf dem Knopf.
  context(p) {
    const b = p.b, f = p.face;
    if (p.hold) { const it = this.ents[p.hold - 1]; for (const e of this.ents) if (e.t === 'socket' && !e.s[0] && (e.o.takes || 'zahnrad') === it.o.kind && Math.abs(e.x - b.x) < 1.3 && Math.abs(e.y - b.y) < 2) return ['socket', e.i]; return ['throw', 0]; }
    let best = null, bd = 1.25;
    for (const e of this.ents) {
      if (e.t === 'item' && !e.s[0]) { const dx = Math.abs(e.b.x - b.x), dy = Math.abs(e.b.y - b.y - .2); if (dy < 1.3 && dx < bd) { bd = dx; best = ['item', e.i]; } }
      else if ((e.t === 'lever' && !(e.o.once && e.s[0])) || e.t === 'crank') { const dx = Math.abs(e.x - b.x), dy = b.y - .3 - e.y; if (dy > -.4 && dy < .7 && dx < Math.min(bd, .85)) { bd = dx; best = [e.t, e.i]; } }
    }
    if (best) return best;
    for (const c of this.ph.bodies) { if (!c.active || c.player || !c.ent || c.ent.t !== 'crate') continue; const hw = c.ent.w / 2; const d = (c.x - b.x) * f - hw - .3; if (d > -.12 && d < .22 && Math.abs(c.a - Math.round(c.a / 1.5707963) * 1.5707963) < .3 && b.y + .3 > c.y - c.ent.h / 2 && b.y < c.y + c.ent.h / 2) return ['crate', c.i]; }
    return ['pose', 0];
  }
  control(p, I, q) {
    const b = p.b, jp = I.j && !p.pj, gp = I.g && !p.pg; p.pj = I.j; p.pg = I.g;
    if (p.cool > 0) p.cool--; if (p.kick > 0) p.kick--; if (p.drop > 0) p.drop--;
    if (jp) p.jbuf = T.buffer; else if (p.jbuf > 0) p.jbuf--;
    p.swim = 0; p.wind = 0;
    if (p.mode === MODE.DEAD) { b.vx = b.vy = 0; if (--p.mt <= 0) { const c = Math.max(p.cp, q.cp); this.toCheckpoint(p, c); } return; }
    if (p.mode === MODE.MANTLE || p.mode === MODE.PULL) {
      const N = p.mode === MODE.MANTLE ? T.mantleFrames : T.pullFrames, t = Math.min(1, ++p.mt / N), ty = Math.min(1, t * 1.7), tx = clamp((t - .45) / .55, 0, 1); let ax = 0, ay = 0;
      if (p.mref) { const m = this.ph.bodies[p.mref - 1]; ax = m.x; ay = m.y; }
      b.x = p.sx + (p.mx + ax - p.sx) * tx * (2 - tx); b.y = p.sy + (p.my + ay - p.sy) * ty * (2 - ty); b.vx = b.vy = 0;
      if (t >= 1) { p.mode = 0; p.ground = 1; p.coyote = T.coyote; p.cool = 6; this.shape(p); } return;
    }
    if (p.mode === MODE.ROPE) {
      const e = this.ents[p.ref - 1], [sn, cs] = sincos(e.s[0]), len = e.o.len; p.push = I.x; p.rs = clamp(p.rs - I.y * T.ropeClimb * DT, .9, len);
      // Hände am Seil, der Körper hängt in Seilrichtung darunter. Die ersten Bilder nach dem Zugreifen gleiten weich hinein.
      const r = p.rs + T.ropeHang, k = Math.min(1, ++p.mt / 8), x = e.x + sn * r, y = e.y - cs * r; b.x = p.sx + (x - p.sx) * k; b.y = p.sy + (y - p.sy) * k; if (Math.abs(I.x) > .3) p.face = I.x > 0 ? 1 : -1;
      if (p.jbuf) { p.jbuf = 0; const v = e.s[1] * r; b.vx = v * cs * 1.1 + I.x * 1.4; b.vy = v * sn + (I.y < -.5 ? 0 : T.ropeJump); p.mode = 0; p.ref = 0; p.push = 0; p.cool = 28; p.boost = 1; this.shape(p); }
      else { b.vx = 0; b.vy = 0; } return;
    }
    if (p.mode === MODE.VINE) {
      const e = this.ents[p.ref - 1], inside = Math.abs(b.x - e.x) < e.w / 2 + .3 && b.y > e.y - .3 && b.y < e.y + e.h + .35;
      b.vx = clamp(e.x - b.x, -.05, .05) / DT * (Math.abs(I.x) < .3 ? 1 : 0); b.vy = I.y * T.climb; if (b.y > e.y + e.h && b.vy > 0) b.vy = 0;
      if (p.jbuf) { p.jbuf = 0; b.vy = I.y < -.5 ? 0 : T.jump * .85; b.vx = I.x * T.run; p.mode = 0; p.ref = 0; p.cool = 16; } else if (!inside || (p.ground && I.y < -.3)) { p.mode = 0; p.ref = 0; p.cool = 10; } return;
    }
    const g = p.ground, run = Math.abs(I.x) > .12; if (g) { p.coyote = T.coyote; p.air = 0; p.boost = 0; p.glide = 0; } else { if (p.coyote > 0) p.coyote--; p.air++; }
    if (run && !p.grab && !p.use) p.face = I.x > 0 ? 1 : -1;
    // Ducken
    const wantDuck = I.y < -.55 && g && !p.grab && !p.use ? 1 : 0;
    if (wantDuck !== p.duck) { if (wantDuck || this.ph.free(b.x, b.y + .6, .27)) { p.duck = wantDuck; this.shape(p); } }
    // Greifen
    if (gp) {
      const [k, i] = this.context(p);
      if (k === 'socket') { const it = this.ents[p.hold - 1], e = this.ents[i]; e.s[0] = it.i + 1; it.s[0] = 3; p.hold = 0; it.b.x = e.x; it.b.y = e.y; it.b.a = 0; it.b.vx = it.b.vy = it.b.w = 0; it.b.sync(); p.kick = 12; }
      else if (k === 'throw') { const it = this.ents[p.hold - 1]; it.s[0] = 0; p.hold = 0; p.kick = 14; const th = run || I.y > .4; it.b.vx = th ? (run ? I.x : 0) * T.throwX : p.face * 1.2; it.b.vy = th ? T.throwY + Math.max(0, I.y) * 3 : .5; if (!th) { it.b.y = b.y + .3; it.b.x = b.x + (this.ph.free(b.x + p.face * .55, b.y + .3, .2) ? p.face * .5 : 0); it.b.sync(); } it.b.ghost = false; p.cool = 20; }
      else if (k === 'item') { this.ents[i].s[0] = p.i + 1; p.hold = i + 1; }
      else if (k === 'lever' && g) { const e = this.ents[i]; e.s[0] = e.s[0] ? 0 : 1; p.kick = 14; }
    }
    if (I.g && !p.hold && g && !p.grab && !p.use && p.cool === 0) {
      const [k, i] = this.context(p);
      if (k === 'crank') { p.use = i + 1; p.pose = 0; } else if (k === 'crate') { p.grab = i + 1; p.goff = b.x - this.ph.bodies[i].x; p.pose = 0; } else p.pose = (k === 'pose' || k === 'item') && !run && !p.duck ? 1 : 0;
    } else if (!I.g || !g) p.pose = 0;
    if (p.pose && run) p.pose = 0;
    if (p.use && (!I.g || !g)) p.use = 0;
    if (p.grab) { const c = this.ph.bodies[p.grab - 1]; if (!I.g || p.air > 6 || Math.abs(b.x - c.x - p.goff) > .35 || Math.abs(b.y - c.y) > c.ent.h / 2 + .5) p.grab = 0; else this.ph.links.push({ p: b, b: c, off: p.goff, max: 90 * DT, j: 0 }); }
    // Wasser / Wind
    const w = this.waterAt(b.x, b.y), depth = w ? w.s[0] - (b.y - .3) : 0;
    let grav = T.gravity * (g ? 1 : b.vy < 0 ? T.fallMul : !I.j && !p.boost && b.vy > 0 ? T.cutMul : 1);
    if (depth > .8) { p.swim = 1; p.duck = 0; this.shape(p); grav = 0; b.vy += clamp((w.s[0] - .55 - b.y) * 45 - b.vy * 7, -30, 45) * DT; }
    for (const e of this.ents) {
      if (e.t === 'wind' && e.s[0] > .2 && Math.abs(b.x - e.x) < e.w / 2 && b.y > e.y - .2 && b.y < e.y + e.h) { p.wind = 1; if (I.j && !p.hold) { grav = 0; b.vy += clamp((e.o.v || T.windUp) * e.s[0] - b.vy, -60 * DT, 42 * DT); p.boost = 1; p.wind = 2; p.glide = 1; if (e.o.vx) b.vx += e.o.vx * DT * 8; } else grav *= .75; }
      else if (e.t === 'bounce' && b.vy <= .5 && Math.abs(b.x - e.x) < e.w / 2 + .15 && b.y - .3 < e.y + .22 && b.y > e.y - .2) { b.vy = (e.o.v || 13) * (I.j ? 1.08 : 1); p.boost = 1; p.jbuf = 0; p.coyote = 0; e.s[0] = 1; p.ground = 0; }
      else if (e.t === 'rope' && !g && !p.hold && p.cool === 0 && this.near(e)) { const [sn, cs] = sincos(e.s[0]), hx = b.x - e.x, hy = b.y + T.ropeHang - e.y, s = hx * sn - hy * cs, d = hx * cs + hy * sn; if (s > 1 && s < e.o.len + .35 && Math.abs(d) < .42) { p.mode = MODE.ROPE; p.ref = e.i + 1; p.rs = Math.min(s, e.o.len); e.s[1] += (b.vx * cs + b.vy * sn) / (p.rs + T.ropeHang) * .8; p.mt = 0; p.sx = b.x; p.sy = b.y; p.push = 0; p.jbuf = 0; this.shape(p); return; } }
      else if (e.t === 'vine' && !p.hold && p.cool === 0 && Math.abs(b.x - e.x) < e.w / 2 + .15 && b.y > e.y - .3 && b.y < e.y + e.h && (I.y > .45 || (!g && Math.abs(I.x) < .3 && b.vy < 2 && I.y > -.3))) { p.mode = MODE.VINE; p.ref = e.i + 1; this.shape(p); return; }
    }
    b.vy = Math.max(p.glide && I.j && !p.hold ? -T.glide : -T.maxFall, b.vy - grav * DT);
    // Laufen: Antrieb entlang des Bodens, relativ zu dem, worauf man steht
    const gb = p.gid ? this.ph.bodies[p.gid - 1] : null, max = p.use || p.pose ? 0 : p.swim ? T.swim : p.grab ? T.pushRun : p.duck ? T.crawl : p.hold ? T.carryRun : T.run;
    if (g && !p.swim) {
      const tx = p.ny, ty = -p.nx; let vg = 0; if (gb) vg = (gb.vx - gb.w * (b.y - .3 - gb.y)) * tx + (gb.kin ? gb.vy * ty : 0);
      const F = p.wall && !p.grab ? T.pushFree : p.grab ? T.pushGrab : T.groundAcc, d = clamp(I.x * max + vg - (b.vx * tx + b.vy * ty), -F * DT, F * DT); b.vx += d * tx; b.vy += d * ty;
      if (!gb && !p.jbuf) { b.vx -= p.nx * .6; b.vy -= p.ny * .6; }
    } else { const F = p.wall ? T.pushFree * .5 : T.airAcc, tgt = I.x * max; if (run || p.swim) { if (!(Math.abs(b.vx) > max && b.vx * I.x > 0)) b.vx += clamp(tgt - b.vx, -F * DT, F * DT); } else if (!p.boost) b.vx += clamp(-b.vx, -10 * DT, 10 * DT); }
    if (p.use) { const e = this.ents[p.use - 1]; b.vx += clamp((e.x - p.face * .45 - b.x) * 6 - b.vx, -1, 1); }
    // Springen
    if (p.jbuf && (p.coyote > 0 || (p.swim && depth < 1.6)) && !p.grab && !p.use) {
      const oneway = p.gid === 0 && I.y < -.55 && p.ow;
      if (p.duck && !this.ph.free(b.x, b.y + .6, .27)) { /* kein Platz */ } else {
        const dx = Math.abs(b.x - q.b.x), dy = b.y - q.b.y, up = q.pose && dx < .85 && dy > -.5 && dy < 1.5 && !p.hold;
        p.jbuf = 0; p.coyote = 0; p.duck = 0; this.shape(p); if (oneway) { p.drop = 14; this.shape(p); } else {
          b.vy = (up ? T.jumpBoost : p.swim ? T.jumpSwim : p.hold ? T.jumpCarry : T.jump) + (gb && !up ? clamp(gb.vy + gb.w * (b.x - gb.x), 0, 5) : 0); if (up) { p.boost = 1; q.kick = 14; }
          if (gb && !gb.player && gb.imy + gb.ii > 0) this.ph.imp(gb, 0, -2.5, b.x - gb.x, 0);
        } p.ground = 0;
      }
    }
    // Kante hochziehen
    if (!p.ground && !p.hold && p.mode === 0 && p.cool === 0 && Math.abs(I.x) > .3 && b.vy < 3.5 && !p.wind) {
      const d = I.x > 0 ? 1 : -1, fy = b.y - .3, X = b.x + d * .55, t = this.ph.topAt(X, fy + T.mantleMin, fy + T.mantleMax, null);
      if (t && !(t.b && t.b.w > .5) && !this.ph.free(b.x + d * .3, t.y - .22, .2) && this.ph.free(X, t.y + .33, .28) && this.ph.free(X, t.y + .9, .28) && this.ph.free(b.x, t.y + .9, .2)) {
        p.mode = MODE.MANTLE; p.mt = 0; p.sx = b.x; p.sy = b.y; p.mref = t.b ? t.b.i + 1 : 0; p.mx = X - (t.b ? t.b.x : 0); p.my = t.y + .305 - (t.b ? t.b.y : 0); p.face = d; b.vx = b.vy = 0; this.shape(p); return;
      }
    }
    // Partner reicht von oben die Hand
    if (q.pose && !p.ground && p.mode === 0 && !p.boost) { const dx = Math.abs(b.x - q.b.x), dy = q.b.y - b.y; if (dx < T.pullWide && dy > .5 && dy < T.pullReach) { p.mode = MODE.PULL; p.mt = 0; p.sx = b.x; p.sy = b.y; p.mref = 0; p.mx = q.b.x; p.my = q.b.y + .02; q.kick = T.pullFrames; b.vx = b.vy = 0; this.shape(p); } }
    p.drop = p.drop; b.drop = p.drop;
  }
  preGround() {
    for (const p of this.P) { p.ground = 0; p.gid = 0; p.wall = 0; p.ow = 0; let best = .62; let pen = 0;
      for (const c of this.ph.contacts) {
        let nx, ny, o; if (c.a === p.b) { nx = c.nx; ny = c.ny; o = c.b; } else if (c.b === p.b) { nx = -c.nx; ny = -c.ny; o = c.a; } else continue;
        if (c.pen > pen) pen = c.pen;
        if (ny > best && (p.b.vy - (o ? o.vy : 0)) < 3) { best = ny; p.ground = 1; p.nx = nx; p.ny = ny; p.gid = o ? o.i + 1 : 0; p.ow = c.seg && c.seg.oneway ? 1 : 0; }
        if (o && !o.fixed && !o.player && Math.abs(nx) > .7) p.wall = 1;
      }
      p.stuck = pen > .22 && !p.b.ghost ? p.stuck + 1 : 0; if (p.stuck > 25) this.kill(p); }
  }
  post() {
    for (const p of this.P) {
      const b = p.b; if (p.mode === 5) continue; const S = this.L.sections; let si = 0; while (si < S.length - 1 && b.x >= S[si + 1].x) si++;
      if (si > p.cp && p.ground) p.cp = si; if (b.y < S[si].killY) this.kill(p);
      for (const e of this.ents) if (e.t === 'hazard' && Math.abs(b.x - e.x) < e.w / 2 + .18 && b.y > e.y - .3 && b.y - .3 < e.y + e.h) this.kill(p);
      if (p.hold) { const it = this.ents[p.hold - 1].b; it.x = b.x + p.face * .12; it.y = b.y + (p.duck ? .55 : 1.12); it.vx = b.vx; it.vy = b.vy; it.a = 0; it.w = 0; it.sync(); }
      else if (p.pose && p.cool === 0) for (const e of this.ents) if (e.t === 'item' && !e.s[0] && Math.abs(e.b.x - b.x) < .8 && Math.abs(e.b.y - b.y - .5) < .95 && e.b.vy < 1) { e.s[0] = p.i + 1; p.hold = e.i + 1; p.pose = 0; break; }
    }
    if (this.P[0].cp > this.cp && this.P[1].cp > this.cp) this.cp = Math.min(this.P[0].cp, this.P[1].cp);
    for (const b of this.ph.bodies) if (b.active && b.ent && !b.fixed && !b.ghost && b.imx > 0 && b.y < this.L.sections[b.sec].killY) { b.x = b.x0; b.y = b.y0 + .3; b.a = b.vx = b.vy = b.w = 0; b.sync(); }
    for (const e of this.ents) if (e.t === 'goal') { const n = this.P.filter(p => p.mode !== 5 && Math.abs(p.b.x - e.x) < e.w / 2 && p.b.y > e.y - .5).length; if (n === 2 && !this.done && (!e.inx || this.read(e) > .5)) this.done = this.frame; }
  }
  hash() { let h = 2166136261; const f = new Float64Array(1), u = new Uint32Array(f.buffer); for (const v of this.save().n) { f[0] = v + 0; h = Math.imul(h ^ u[0], 16777619); h = Math.imul(h ^ u[1], 16777619); } return h >>> 0; }
}
