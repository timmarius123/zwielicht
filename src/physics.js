// Kleiner deterministischer 2D-Physikkern (y zeigt nach oben).
// Nur + - * / und sqrt, damit jedes Gerät exakt dasselbe Ergebnis bekommt. Kein Math.sin/cos/random hier.
const HP = 1.5707963267948966;
export function sincos(a) {
  const k = Math.round(a / HP), r = a - k * HP, z = r * r;
  const s = r * (1 + z * (-1 / 6 + z * (1 / 120 + z * (-1 / 5040 + z / 362880))));
  const c = 1 + z * (-0.5 + z * (1 / 24 + z * (-1 / 720 + z / 40320)));
  const q = ((k % 4) + 4) % 4;
  return q === 0 ? [s, c] : q === 1 ? [c, -s] : q === 2 ? [-s, -c] : [-c, s];
}
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

export class Body {
  constructor(o) {
    Object.assign(this, { x: 0, y: 0, a: 0, vx: 0, vy: 0, w: 0, imx: 0, imy: 0, ii: 0, m: 0, mu: 0.6, g: 1, circles: null, poly: null, kin: false, player: 0, item: false, ghost: false, active: true, lim: 0, damp: 0 }, o);
    if (this.poly) {
      this.wv = this.poly.map(() => [0, 0]); this.wn = this.poly.map(() => [0, 0]);
      this.ln = this.poly.map((p, i) => { const q = this.poly[(i + 1) % this.poly.length]; const dx = q[0] - p[0], dy = q[1] - p[1], l = Math.sqrt(dx * dx + dy * dy); return [dy / l, -dx / l]; });
      this.R = Math.sqrt(Math.max(...this.poly.map(p => p[0] * p[0] + p[1] * p[1])));
    } else this.R = Math.max(...this.circles.map(c => Math.abs(c[0]) + Math.abs(c[1]) + c[2]));
    this.i = 0; this.sync();
  }
  sync() {
    if (!this.poly) return;
    const [s, c] = sincos(this.a);
    for (let i = 0; i < this.poly.length; i++) {
      const p = this.poly[i], n = this.ln[i], v = this.wv[i], w = this.wn[i];
      v[0] = this.x + p[0] * c - p[1] * s; v[1] = this.y + p[0] * s + p[1] * c;
      w[0] = n[0] * c - n[1] * s; w[1] = n[0] * s + n[1] * c;
    }
  }
}
export const box = (w, h) => [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];

export class Physics {
  constructor() { this.bodies = []; this.segs = []; this.bins = new Map(); this.cache = new Map(); this.contacts = []; this.pulleys = []; this.links = []; }
  add(b) { b.i = this.bodies.length; this.bodies.push(b); return b; }
  addSeg(x1, y1, x2, y2, oneway) {
    const dx = x2 - x1, dy = y2 - y1, l = Math.sqrt(dx * dx + dy * dy); if (l < 1e-6) return;
    const s = { x1, y1, x2, y2, tx: dx / l, ty: dy / l, nx: dy / l, ny: -dx / l, len: l, oneway: !!oneway, i: this.segs.length };
    if (oneway && s.ny < 0) { s.nx = -s.nx; s.ny = -s.ny; }
    this.segs.push(s);
    for (let b = Math.floor(Math.min(x1, x2) / 4); b <= Math.floor(Math.max(x1, x2) / 4); b++) { if (!this.bins.has(b)) this.bins.set(b, []); this.bins.get(b).push(s); }
  }
  nearSegs(x0, x1, y0, y1) {
    const out = [], a = Math.floor(x0 / 4), z = Math.floor(x1 / 4);
    for (let b = a; b <= z; b++) for (const s of this.bins.get(b) || []) {
      if (b > a && Math.floor(Math.min(s.x1, s.x2) / 4) < b) continue; // schon gesehen
      if (Math.max(s.x1, s.x2) < x0 || Math.min(s.x1, s.x2) > x1 || Math.max(s.y1, s.y2) < y0 || Math.min(s.y1, s.y2) > y1) continue;
      out.push(s);
    }
    return out;
  }
  push(a, b, px, py, nx, ny, pen, key, seg) {
    const old = this.cache.get(key);
    this.contacts.push({ a, b, px, py, nx, ny, pen, key, seg, jn: old ? old[0] : 0, jt: old ? old[1] : 0, mu: a.mu === 0 || (b && b.mu === 0) ? 0 : Math.sqrt(a.mu * (b ? b.mu : 0.6)) });
  }
  collide() {
    this.contacts = []; const B = this.bodies, n = B.length;
    for (let i = 0; i < n; i++) {
      const a = B[i]; if (!a.active || a.ghost) continue;
      const dyn = a.imx + a.imy + a.ii > 0;
      if (dyn && !(a.imx === 0 && a.ii === 0 && !a.player) && !a.noTerrain) {
        for (const s of this.nearSegs(a.x - a.R - .1, a.x + a.R + .1, a.y - a.R - .1, a.y + a.R + .1)) if (a.circles) this.circSeg(a, s);
        if (a.poly) this.polySegs(a, this.nearSegs(a.x - a.R - .1, a.x + a.R + .1, a.y - a.R - .1, a.y + a.R + .1));
      }
      for (let j = i + 1; j < n; j++) {
        const b = B[j]; if (!b.active || b.ghost) continue;
        if (!dyn && b.imx + b.imy + b.ii === 0) continue;
        const R = a.R + b.R, dx = a.x - b.x, dy = a.y - b.y; if (dx > R || dx < -R || dy > R || dy < -R) continue;
        if ((a.player && b.item) || (b.player && a.item)) continue;
        if (a.player && b.player) { this.players(a, b); continue; }
        if (a.circles && b.poly) this.circPoly(a, b); else if (b.circles && a.poly) this.circPoly(b, a);
        else if (a.poly && b.poly) this.polyPoly(a, b); else this.circCirc(a, b);
      }
    }
  }
  players(a, b) { // nur von oben fest: auf dem Kopf stehen, sonst aneinander vorbeilaufen
    if (a.y < b.y) { const t = a; a = b; b = t; }
    const top = b.circles[b.circles.length - 1][1], dy = a.y - (b.y + top), dx = a.x - b.x;
    if (dy < 0.4 || dy > 0.6 || dx > .42 || dx < -.42) return;
    this.push(a, b, a.x, a.y - .3, 0, 1, .6 - dy, (a.i * 1048576 + b.i) * 16 + 9, null);
  }
  circSeg(a, s) {
    for (let k = 0; k < a.circles.length; k++) {
      const c = a.circles[k], x = a.x + c[0], y = a.y + c[1], r = c[2];
      const u = (x - s.x1) * s.tx + (y - s.y1) * s.ty, d = (x - s.x1) * s.nx + (y - s.y1) * s.ny;
      if (d < -0.02 || d > r) continue;
      if (s.oneway) { if (k > 0 || a.drop > 0 || u < 0 || u > s.len || d < r - .16 || (a.vx * s.nx + a.vy * s.ny) > .5) continue; }
      let nx = s.nx, ny = s.ny, dist = d;
      if (u < 0 || u > s.len) {
        const qx = u < 0 ? s.x1 : s.x2, qy = u < 0 ? s.y1 : s.y2, ex = x - qx, ey = y - qy; dist = Math.sqrt(ex * ex + ey * ey);
        if (dist >= r || dist < 1e-6) continue; nx = ex / dist; ny = ey / dist;
      }
      this.push(a, null, x - nx * r, y - ny * r, nx, ny, r - dist, (a.i * 1048576 + 524288 + s.i) * 16 + k, s);
    }
  }
  polySegs(a, segs) {
    if (a.poly) for (let k = 0; k < a.wv.length; k++) {
      const v = a.wv[k]; let best = null, bp = .45;
      for (const s of segs) {
        const u = (v[0] - s.x1) * s.tx + (v[1] - s.y1) * s.ty; if (u < -1e-9 || u > s.len + 1e-9) continue;
        const d = -((v[0] - s.x1) * s.nx + (v[1] - s.y1) * s.ny); if (d < 0 || d >= bp) continue;
        if (s.oneway && (d > .16 || a.vy > .5)) continue;
        bp = d; best = s;
      }
      if (best) this.push(a, null, v[0], v[1], best.nx, best.ny, bp, (a.i * 1048576 + 524288 + best.i) * 16 + k, best);
    }
    for (const s of segs) {
      if (s.oneway) continue;
      let sep = -1e9, f = -1;
      for (let k = 0; k < a.wv.length; k++) { const d = (s.x1 - a.wv[k][0]) * a.wn[k][0] + (s.y1 - a.wv[k][1]) * a.wn[k][1]; if (d > sep) { sep = d; f = k; } }
      if (sep < 0 && sep > -.4) this.push(a, null, s.x1, s.y1, -a.wn[f][0], -a.wn[f][1], -sep, (a.i * 1048576 + 524288 + s.i) * 16 + 12, s);
    }
  }
  circPoly(a, b) {
    for (let k = 0; k < a.circles.length; k++) {
      const c = a.circles[k], x = a.x + c[0], y = a.y + c[1], r = c[2], V = b.wv, N = b.wn; let sep = -1e9, f = 0;
      for (let i = 0; i < V.length; i++) { const d = (x - V[i][0]) * N[i][0] + (y - V[i][1]) * N[i][1]; if (d > sep) { sep = d; f = i; } }
      if (sep >= r) continue;
      const p = V[f], q = V[(f + 1) % V.length]; let nx = N[f][0], ny = N[f][1], dist = sep;
      if (sep > 0) {
        const ex = q[0] - p[0], ey = q[1] - p[1], u = ((x - p[0]) * ex + (y - p[1]) * ey) / (ex * ex + ey * ey);
        if (u < 0 || u > 1) { const w = u < 0 ? p : q, gx = x - w[0], gy = y - w[1]; dist = Math.sqrt(gx * gx + gy * gy); if (dist >= r || dist < 1e-6) continue; nx = gx / dist; ny = gy / dist; }
      }
      this.push(a, b, x - nx * r, y - ny * r, nx, ny, r - dist, (a.i * 1048576 + b.i) * 16 + k, null);
    }
  }
  circCirc(a, b) {
    const c = a.circles[0], d = b.circles[0], dx = a.x + c[0] - b.x - d[0], dy = a.y + c[1] - b.y - d[1], r = c[2] + d[2], l = Math.sqrt(dx * dx + dy * dy);
    if (l >= r || l < 1e-6) return; this.push(a, b, b.x + d[0] + dx / l * d[2], b.y + d[1] + dy / l * d[2], dx / l, dy / l, r - l, (a.i * 1048576 + b.i) * 16, null);
  }
  polyPoly(a, b) {
    const sepOf = (p, q) => { let best = -1e9, f = 0; for (let i = 0; i < p.wv.length; i++) { let mn = 1e9; for (const v of q.wv) { const d = (v[0] - p.wv[i][0]) * p.wn[i][0] + (v[1] - p.wv[i][1]) * p.wn[i][1]; if (d < mn) mn = d; } if (mn > best) { best = mn; f = i; } } return [best, f]; };
    const [sa, fa] = sepOf(a, b); if (sa >= 0) return; const [sb, fb] = sepOf(b, a); if (sb >= 0) return;
    let p = a, q = b, f = fa, flip = false; if (sb > sa + .002) { p = b; q = a; f = fb; flip = true; }
    const n = p.wn[f], v1 = p.wv[f], v2 = p.wv[(f + 1) % p.wv.length]; let inc = 0, md = 1e9;
    for (let i = 0; i < q.wn.length; i++) { const d = q.wn[i][0] * n[0] + q.wn[i][1] * n[1]; if (d < md) { md = d; inc = i; } }
    let c1 = q.wv[inc].slice(), c2 = q.wv[(inc + 1) % q.wv.length].slice();
    const tx = -n[1], ty = n[0], lo = v1[0] * tx + v1[1] * ty, hi = v2[0] * tx + v2[1] * ty;
    const clip = (P, Q, t, sg) => { const dp = sg * (P[0] * tx + P[1] * ty - t), dq = sg * (Q[0] * tx + Q[1] * ty - t); if (dp < 0 && dq < 0) return null; if (dp < 0) { const k = dp / (dp - dq); return [[P[0] + (Q[0] - P[0]) * k, P[1] + (Q[1] - P[1]) * k], Q]; } if (dq < 0) { const k = dp / (dp - dq); return [P, [P[0] + (Q[0] - P[0]) * k, P[1] + (Q[1] - P[1]) * k]]; } return [P, Q]; };
    let r = clip(c1, c2, Math.min(lo, hi), 1); if (!r) return; r = clip(r[0], r[1], Math.max(lo, hi), -1); if (!r) return;
    for (let k = 0; k < 2; k++) {
      const P = r[k], d = (P[0] - v1[0]) * n[0] + (P[1] - v1[1]) * n[1]; if (d > 0) continue;
      this.push(a, b, P[0], P[1], flip ? n[0] : -n[0], flip ? n[1] : -n[1], -d, (a.i * 1048576 + b.i) * 16 + k + (flip ? 4 : 0) + 1, null);
    }
  }
  imp(b, jx, jy, rx, ry) { b.vx += jx * b.imx; b.vy += jy * b.imy; b.w += (rx * jy - ry * jx) * b.ii; }
  solve(dt) {
    const C = this.contacts;
    for (const c of C) {
      const { a, b, nx, ny } = c; c.ax = c.px - a.x; c.ay = c.py - a.y; if (b) { c.bx = c.px - b.x; c.by = c.py - b.y; }
      const K = (x, y) => { let r = c.ax * y - c.ay * x, k = a.imx * x * x + a.imy * y * y + a.ii * r * r; if (b) { r = c.bx * y - c.by * x; k += b.imx * x * x + b.imy * y * y + b.ii * r * r; } return k; };
      const kn = K(nx, ny), kt = K(-ny, nx); c.kn = kn > 0 ? 1 / kn : 0; c.kt = kt > 0 ? 1 / kt : 0;
      c.bias = Math.min(4, .2 / dt * Math.max(0, c.pen - .006));
      const jx = nx * c.jn - ny * c.jt, jy = ny * c.jn + nx * c.jt; this.imp(a, jx, jy, c.ax, c.ay); if (b) this.imp(b, -jx, -jy, c.bx, c.by);
    }
    for (const l of this.links) l.j = 0;
    for (const p of this.pulleys) if (p.a.active) { const s = p.e.s; p.a.vy += (s[0] + s[1]) * p.a.imy; p.b.vy += (s[0] + s[2]) * p.b.imy; }
    for (let it = 0; it < 12; it++) {
      for (const p of this.pulleys) {
        const { a, b } = p; if (!a.active) continue;
        const S = p.e.s, o = S[0]; S[0] = Math.max(0, o - (a.vy + b.vy + .2 / dt * (a.y + b.y - p.sum)) / (a.imy + b.imy)); const j = S[0] - o; a.vy += j * a.imy; b.vy += j * b.imy; // Seilzug
        const stop = (q, k) => { const o = S[k]; S[k] = Math.max(0, o - (q.vy + (q.y - p.lo) * (q.y > p.lo ? 1 : .2) / dt) / q.imy); q.vy += (S[k] - o) * q.imy; }; stop(a, 1); stop(b, 2); // Anschlag unten
      }
      for (const l of this.links) { // Spieler hält Kiste
        const rel = l.p.vx - l.b.vx + .15 / dt * (l.p.x - l.b.x - l.off); let j = -rel / (l.p.imx + l.b.imx); const o = l.j; l.j = clamp(o + j, -l.max, l.max); j = l.j - o; l.p.vx += j * l.p.imx; l.b.vx -= j * l.b.imx;
      }
      for (const c of C) {
        const { a, b, nx, ny } = c;
        let dx = a.vx - a.w * c.ay, dy = a.vy + a.w * c.ax; if (b) { dx -= b.vx - b.w * c.by; dy -= b.vy + b.w * c.bx; }
        if (c.mu > 0) { const jt = -(-dx * ny + dy * nx) * c.kt, m = c.mu * c.jn, o = c.jt; c.jt = clamp(o + jt, -m, m); const j = c.jt - o; this.imp(a, -ny * j, nx * j, c.ax, c.ay); if (b) this.imp(b, ny * j, -nx * j, c.bx, c.by); }
        dx = a.vx - a.w * c.ay; dy = a.vy + a.w * c.ax; if (b) { dx -= b.vx - b.w * c.by; dy -= b.vy + b.w * c.bx; }
        const o = c.jn; c.jn = Math.max(0, o + (c.bias - (dx * nx + dy * ny)) * c.kn); const j = c.jn - o;
        this.imp(a, nx * j, ny * j, c.ax, c.ay); if (b) this.imp(b, -nx * j, -ny * j, c.bx, c.by);
      }
    }
    this.cache = new Map(); for (const c of C) this.cache.set(c.key, [c.jn, c.jt]);
    for (const b of this.bodies) {
      if (!b.active || b.fixed) continue;
      b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.w * dt;
      if (b.lim) { if (b.a > b.lim) { b.a = b.lim; if (b.w > 0) b.w = 0; } else if (b.a < -b.lim) { b.a = -b.lim; if (b.w < 0) b.w = 0; } }
      b.sync();
    }
  }
  // höchste begehbare Oberfläche bei x zwischen y0 und y1
  topAt(x, y0, y1, skip) {
    let best = null;
    for (const s of this.nearSegs(x, x, y0 - 1, y1 + 1)) { if (s.ny < .7) continue; const u = (x - s.x1) / (s.x2 - s.x1); if (u < 0 || u > 1) continue; const y = s.y1 + (s.y2 - s.y1) * u; if (y >= y0 && y <= y1 && (!best || y > best.y)) best = { y, b: null, ny: s.ny }; }
    for (const b of this.bodies) {
      if (!b.active || b.ghost || !b.poly || b === skip || b.item || Math.abs(b.x - x) > b.R) continue;
      for (let i = 0; i < b.wv.length; i++) { if (b.wn[i][1] < .7) continue; const p = b.wv[i], q = b.wv[(i + 1) % b.wv.length], u = (x - p[0]) / (q[0] - p[0]); if (u < 0 || u > 1) continue; const y = p[1] + (q[1] - p[1]) * u; if (y >= y0 && y <= y1 && (!best || y > best.y)) best = { y, b, ny: b.wn[i][1] }; }
    }
    return best;
  }
  free(x, y, r) { // Kreis frei?
    for (const s of this.nearSegs(x - r, x + r, y - r, y + r)) { if (s.oneway) continue; const u = clamp((x - s.x1) * s.tx + (y - s.y1) * s.ty, 0, s.len), dx = x - s.x1 - s.tx * u, dy = y - s.y1 - s.ty * u; if (dx * dx + dy * dy < r * r) return false; }
    for (const b of this.bodies) {
      if (!b.active || b.ghost || !b.poly || b.item || Math.abs(b.x - x) > b.R + r || Math.abs(b.y - y) > b.R + r) continue;
      let sep = -1e9; for (let i = 0; i < b.wv.length; i++) { const d = (x - b.wv[i][0]) * b.wn[i][0] + (y - b.wv[i][1]) * b.wn[i][1]; if (d > sep) sep = d; } if (sep < r) return false;
    }
    return true;
  }
}
