// Zwei Bots spielen das Level wie Menschen: nur über Joystick- und Tasteneingaben.
import fs from 'fs';
import { Sim, packInput, BTN } from '../src/sim.js';
export const load = f => JSON.parse(fs.readFileSync(new URL('../levels/' + f, import.meta.url)));
export class Bots {
  constructor(sim, onStep) { this.s = sim; this.I = [[0, 0, 0], [0, 0, 0]]; this.log = []; this.onStep = onStep; }
  p(i) { const p = this.s.P[i], S = this.s.L.sections[this.sec || 0]; return { x: p.b.x - S.x, y: p.b.y - .3 - S.y, p, g: p.ground }; }
  step() { const v = this.I.map(a => packInput(...a)); this.log.push(v); this.s.step(...v); this.onStep?.(v); }
  wait(n) { for (let k = 0; k < n; k++) this.step(); }
  until(f, max, what) { for (let k = 0; k < max; k++) { if (f()) return k; this.step(); } const a = this.p(0), b = this.p(1); throw new Error(`Zeit abgelaufen: ${what} | P0 ${a.x.toFixed(2)},${a.y.toFixed(2)} m${a.p.mode} P1 ${b.x.toFixed(2)},${b.y.toFixed(2)} m${b.p.mode}`); }
  set(i, x = 0, y = 0, b = 0) { this.I[i] = [x, y, b]; }
  go(i, x, max = 900, y = 0, b = 0) { this.until(() => { const d = x - this.p(i).x; if (Math.abs(d) < .12) { this.set(i, 0, y, b); return true; } const a = Math.min(1, Math.max(.25, Math.abs(d))); this.set(i, d > 0 ? a : -a, y, b); return false; }, max, `P${i} nach x=${x}`); this.wait(3); }
  jump(i, dir, hold = 24, after) { this.set(i, dir, 0, BTN.JUMP); this.wait(hold); this.set(i, dir); if (after) after(); }
  hop(i, fromX, dir, landed, max = 150, what = 'Sprung') { this.go(i, fromX); this.set(i, dir, 0, 0); this.jump(i, dir, 26); this.until(landed, max, what + ' P' + i); this.set(i); this.wait(6); }
  tap(i) { const k = this.I[i]; this.set(i, k[0], k[1], BTN.GRAB); this.wait(2); this.set(i, k[0], k[1]); this.wait(6); }
  grab(i) { this.set(i, 0, 0, BTN.GRAB); this.wait(2); }
  boostUp(lo, up, x, dir, topY) { // lo macht Räuberleiter, up springt; danach zieht up lo hoch
    this.go(lo, x); this.go(up, x - dir * .3); this.set(up, 0); this.grab(lo); this.wait(4);
    this.set(up, 0, 0, BTN.JUMP); this.wait(20); this.set(up, dir, 0, BTN.JUMP); this.until(() => this.p(up).g && this.p(up).y > topY - .1, 120, `Räuberleiter P${up} auf ${topY}`); this.set(up); this.set(lo); this.wait(4);
  }
  pullUp(up, lo, edgeX, dir, topY) {
    this.go(up, edgeX + dir * .45); this.set(up, -dir * .2); this.wait(1); this.grab(up); this.wait(3); this.go(lo, edgeX - dir * .5);
    this.set(lo, 0, 0, BTN.JUMP); this.until(() => this.p(lo).g && this.p(lo).y > topY - .1, 150, `Hochziehen P${lo}`); this.set(up); this.set(lo); this.wait(4);
  }
}
