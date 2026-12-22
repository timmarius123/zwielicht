// Zeichnet die Figuren. Ursprung = Füße, x nach vorn, y nach UNTEN positiv (also -1.2 = Kopfhöhe).
export const LOOKS = {
  hair: ['#2b1d16', '#5a3420', '#8d5a2b', '#d9a74a', '#b5452c', '#171a22', '#e9e2d3', '#6d4b8a'],
  skin: ['#f6d3b8', '#eebf9b', '#d99e73', '#a86d47', '#6f4630'],
  top: ['#d8573c', '#3f8f7a', '#e0a53a', '#4a78b8', '#8a5bb0', '#d97a96', '#e8e0d0', '#3c4654'],
  style: ['kurz', 'wuschel', 'pony', 'lang', 'zopf', 'dutt'],
  acc: ['keins', 'schal', 'mütze', 'brille', 'kopfhörer', 'rucksack'],
};
export const DEFAULTS = [{ name: 'Moos', hair: 1, skin: 0, top: 1, style: 'wuschel', acc: 'schal' }, { name: 'Funke', hair: 4, skin: 0, top: 0, style: 'dutt', acc: 'mütze' }];
const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k))); return `rgb(${f(n >> 16)},${f(n >> 8 & 255)},${f(n & 255)})`; };
const lerp = (a, b, t) => a + (b - a) * t;

export class CharAnim {
  constructor() { this.ph = 0; this.sq = 0; this.lean = 0; this.hx = 0; this.duck = 0; this.air = 0; this.arm = [0, 0, 0, 0]; this.blink = 2; this.t = 0; this.hairv = 0; this.hair = 0; this.wasAir = false; this.vy = 0; this.umb = 0; }
  update(s, dt) { // s: mode, vx, vy, ground, duck, face, pose, use, grab, hold, ...
    this.t += dt; const sp = Math.abs(s.rvx); if (s.ground) this.ph += s.rvx * s.face * dt * (s.duck ? 5.2 : 3.1);
    if (s.mode === 3) this.ph += Math.abs(s.vy) * dt * 3;
    if (s.air && !this.wasAir) this.sq = -.12; if (!s.air && this.wasAir) this.sq = Math.min(.3, Math.abs(this.vy) * .022); this.wasAir = s.air; this.vy = s.vy;
    this.sq += (0 - this.sq) * Math.min(1, dt * 11); this.duck += ((s.duck ? 1 : 0) - this.duck) * Math.min(1, dt * 16); this.air += ((s.air ? 1 : 0) - this.air) * Math.min(1, dt * 14);
    this.lean += ((s.grab ? .28 : s.air ? s.vx * s.face * .012 : sp * .035) - this.lean) * Math.min(1, dt * 9);
    const target = -s.vx * s.face * .05 + s.vy * .018; this.hairv += ((target - this.hair) * 90 - this.hairv * 9) * dt; this.hair += this.hairv * dt; this.hair = Math.max(-.5, Math.min(.5, this.hair));
    this.umb += ((s.glide ? 1 : 0) - this.umb) * Math.min(1, dt * 10); this.blink -= dt; if (this.blink < -.12) this.blink = 1.5 + Math.random() * 3.5;
    // Zielposition der Hände (relativ zur Schulter), vordere und hintere
    const w = Math.sin(this.ph), run = Math.min(1, sp / 3); let a = [w * .2 * run + .03, .3 - Math.abs(w) * .05 * run, -w * .2 * run + .03, .3 - Math.abs(w) * .05 * run];
    if (s.air) a = [.24, -.02 - s.vy * .012, -.2, .02 - s.vy * .012]; if (s.duck) a = [.2, .2, .08, .22];
    if (s.grab) a = [.36, .06, .34, .1]; if (s.pose) a = s.reach ? [.3, .34, .18, .36] : [.26, .22, .22, .24]; if (s.hold) a = [.12, -.42, -.1, -.42]; if (s.use) { const c = this.t * 6 * (s.turn ? 1 : 0); a = [.36 + Math.cos(c) * .09, .06 + Math.sin(c) * .09, .33 + Math.cos(c) * .09, .1 + Math.sin(c) * .09]; }
    if (s.mode === 1) a = [-.06, -.33, .07, -.2]; if (s.mode === 3) a = [.12, -.28 + w * .1, .1, -.28 - w * .1]; if (s.mode === 2) a = [.26, -.2 + s.prog * .5, .22, -.18 + s.prog * .5]; if (s.mode === 4) a = [.1, -.42, .02, -.4]; if (s.glide) a = [.06, -.36, -.18, .1]; if (s.kick) a = [.34, -.12, .3, -.1];
    if (s.cheer) a = [.22, -.36 + Math.sin(this.t * 9) * .06, -.22, -.36 - Math.sin(this.t * 9) * .06];
    const k = Math.min(1, dt * (s.use ? 24 : 15)); for (let i = 0; i < 4; i++) this.arm[i] += (a[i] - this.arm[i]) * k;
  }
  draw(c, look, s, rim) {
    const d = this.duck, w = Math.sin(this.ph), run = Math.min(1, Math.abs(s.rvx) / 3) * (1 - this.air), sq = this.sq, bob = Math.abs(Math.cos(this.ph)) * .035 * run + Math.sin(this.t * 2.2) * .006;
    const skin = LOOKS.skin[look.skin] || LOOKS.skin[0], hair = LOOKS.hair[look.hair] || LOOKS.hair[0], top = LOOKS.top[look.top] || LOOKS.top[0], pants = '#2e3444', H = lerp(1, .58, d) * (1 - sq) - (s.pose && !s.reach ? .1 : 0), W = 1 + sq * .7;
    c.save(); c.lineCap = 'round'; c.lineJoin = 'round'; if (s.mode === 1) c.rotate(-s.ropeA * s.face); 
    const hipY = -.36 * H - bob, shY = -.66 * H - bob, lx = this.lean * (1 + d);
    // Beine
    const leg = (o, col) => { const q = Math.sin(this.ph + o), l = Math.max(0, Math.cos(this.ph + o)); let fx = q * .23 * run, fy = -l * .13 * run; if (this.air > .3 || s.mode === 1 || s.mode === 4) { fx = lerp(fx, o ? -.13 : .12, this.air); fy = lerp(fy, o ? -.02 : -.12, this.air); } if (s.mode === 3) { fx = .1; fy = -.08 - q * .08; } if (d > .4) { fx = fx * .8 + (o ? -.16 : .1); }
      const kx = (fx + lx * .3) / 2 + .07, ky = (hipY + fy) / 2 - .02; c.strokeStyle = col; c.lineWidth = .125; c.beginPath(); c.moveTo((o ? -.05 : .05), hipY); c.quadraticCurveTo(kx, ky, fx, fy - .06); c.stroke(); c.fillStyle = shade('#3a2d28', o ? -.25 : 0); c.beginPath(); c.ellipse(fx + .04, fy - .045, .105, .055, 0, 0, 7); c.fill(); };
    const arm = (hx, hy, col, back) => { const sx = lx + (back ? -.07 : .06), sy = shY + .04, ex = sx + hx, ey = sy + hy, mx = (sx + ex) / 2 - .05, my = (sy + ey) / 2 + .05; c.strokeStyle = col; c.lineWidth = .1; c.beginPath(); c.moveTo(sx, sy); c.quadraticCurveTo(mx, my, ex, ey); c.stroke(); c.fillStyle = back ? shade(skin, -.2) : skin; c.beginPath(); c.arc(ex, ey, .056, 0, 7); c.fill(); };
    if (look.acc === 'rucksack') { c.fillStyle = '#8a5a34'; c.beginPath(); c.roundRect(lx - .3, shY - .02, .2, .32 * H + .02, .07); c.fill(); c.fillStyle = '#c98d4f'; c.fillRect(lx - .3, shY + .1, .2, .035); }
    arm(this.arm[2], this.arm[3], shade(top, -.32), true); leg(Math.PI, shade(pants, -.25)); leg(0, pants);
    // Körper
    const g = c.createLinearGradient(-.2, 0, .22, 0); g.addColorStop(0, shade(top, -.28)); g.addColorStop(1, shade(top, .1)); c.fillStyle = g;
    c.beginPath(); c.moveTo(-.17 * W, hipY + .06); c.quadraticCurveTo(-.2 * W + lx * .5, (hipY + shY) / 2, lx - .13 * W, shY - .02); c.quadraticCurveTo(lx, shY - .09, lx + .13 * W, shY - .02); c.quadraticCurveTo(.2 * W + lx * .5, (hipY + shY) / 2, .17 * W, hipY + .06); c.quadraticCurveTo(0, hipY + .11, -.17 * W, hipY + .06); c.fill();
    c.strokeStyle = shade(top, -.35); c.lineWidth = .018; c.beginPath(); c.moveTo(lx + .05, shY + .02); c.lineTo(.06, hipY + .07); c.stroke();
    // Kopf
    const hx = lx * 1.35 + .02 + d * .1, hy = shY - .235 + sq * .1, R = .235, hl = this.hair; c.save(); c.translate(hx, hy); c.rotate(this.lean * .35 + (s.look || 0));
    const back = look.style; c.fillStyle = shade(hair, -.22);
    if (back === 'lang') { c.beginPath(); c.moveTo(-.2, -.12); c.quadraticCurveTo(-.36 + hl * .3, .12, -.27 + hl * .8, .43); c.quadraticCurveTo(-.1 + hl * .6, .46, .02, .2); c.lineTo(.1, -.1); c.fill(); }
    if (back === 'zopf') { c.beginPath(); c.moveTo(-.18, -.1); c.quadraticCurveTo(-.5 + hl * .5, -.12 - hl * .3, -.46 + hl * .9, .3 - hl * .3); c.quadraticCurveTo(-.33 + hl * .4, .1, -.15, .06); c.fill(); c.fillStyle = '#e8b04a'; c.beginPath(); c.arc(-.215, -.06, .04, 0, 7); c.fill(); }
    if (back === 'dutt') { c.beginPath(); c.arc(-.12 + hl * .12, -.29, .115, 0, 7); c.fill(); }
    const f = c.createRadialGradient(.07, -.05, .03, 0, 0, R * 1.15); f.addColorStop(0, shade(skin, .16)); f.addColorStop(1, shade(skin, -.12)); c.fillStyle = f; c.beginPath(); c.ellipse(0, 0, R * 1.02, R, 0, 0, 7); c.fill();
    c.fillStyle = 'rgba(224,104,84,.3)'; c.beginPath(); c.ellipse(.13, .075, .045, .03, 0, 0, 7); c.fill();
    // Gesicht
    const bl = this.blink < 0 ? .12 : 1, ey = -.005 + d * .01 - Math.max(-.03, Math.min(.03, s.vy * .004)); c.fillStyle = '#231a18'; for (const x of [.07, .175]) { c.beginPath(); c.ellipse(x, ey, .021, .037 * bl, 0, 0, 7); c.fill(); if (bl === 1) { c.fillStyle = '#fff'; c.beginPath(); c.arc(x + .008, ey - .014, .008, 0, 7); c.fill(); c.fillStyle = '#231a18'; } }
    c.strokeStyle = '#6d3a30'; c.lineWidth = .016; c.beginPath(); if (s.cheer || s.glide || s.kick) { c.fillStyle = '#8c3b35'; c.arc(.125, .085, .035, 0, Math.PI); c.fill(); } else if (s.air && s.vy < -7) { c.arc(.13, .1, .022, 0, 7); c.stroke(); } else { c.arc(.12, .075, .035, .3, 2.6); c.stroke(); }
    // Haare vorn
    c.fillStyle = hair; c.beginPath();
    if (back === 'wuschel') { c.moveTo(.2, -.07); for (const [x, y, r] of [[.17, -.15, .09], [.07, -.22, .11], [-.06, -.23, .12], [-.18, -.15, .12], [-.225, -.02, .1], [-.2, .08, .075]]) { c.moveTo(x + r, y); c.arc(x + hl * .06, y, r, 0, 7); } c.fill(); }
    else { c.moveTo(.225, -.05); c.bezierCurveTo(.24, -.3, -.12, -.36, -.23, -.1); c.quadraticCurveTo(-.27, .04, -.2, back === 'kurz' ? .06 : .14); c.quadraticCurveTo(-.13, .06, -.12, -.04); if (back === 'pony' || back === 'lang') { c.quadraticCurveTo(-.02, -.06, .02, -.055); c.lineTo(.21, -.07); } else { c.quadraticCurveTo(.02, -.1, .08, -.14); c.quadraticCurveTo(.15, -.08, .225, -.05); } c.fill(); }
    c.strokeStyle = shade(hair, .28); c.globalAlpha = .55; c.lineWidth = .02; c.beginPath(); c.arc(-.01, -.02, .215, -2.2, -1.1); c.stroke(); c.globalAlpha = 1;
    if (look.acc === 'mütze') { c.fillStyle = '#e3b04b'; c.beginPath(); c.moveTo(-.235, -.09); c.bezierCurveTo(-.24, -.36, .2, -.37, .23, -.09); c.fill(); c.fillStyle = '#f3dfae'; c.beginPath(); c.roundRect(-.255, -.13, .5, .075, .035); c.fill(); c.beginPath(); c.arc(-.03 + hl * .1, -.325, .062, 0, 7); c.fill(); }
    if (look.acc === 'brille') { c.strokeStyle = '#2a2420'; c.lineWidth = .017; c.beginPath(); c.arc(.07, 0, .05, 0, 7); c.moveTo(.23, 0); c.arc(.18, 0, .05, 0, 7); c.moveTo(.02, -.01); c.lineTo(-.15, -.03); c.stroke(); }
    if (look.acc === 'kopfhörer') { c.strokeStyle = '#ece6da'; c.lineWidth = .04; c.beginPath(); c.arc(-.02, -.01, .25, -2.75, -.5); c.stroke(); c.fillStyle = '#e2674a'; c.beginPath(); c.ellipse(-.09, .01, .07, .09, 0, 0, 7); c.fill(); }
    if (rim) { c.strokeStyle = rim; c.lineWidth = .02; c.globalAlpha = .7; c.beginPath(); c.arc(0, 0, R + .015, -2.5, -.9); c.stroke(); c.globalAlpha = 1; }
    c.restore();
    if (look.acc === 'schal') { c.strokeStyle = '#e2674a'; c.lineWidth = .085; c.beginPath(); c.moveTo(lx - .11, shY - .03); c.quadraticCurveTo(lx + .02, shY + .03, lx + .13, shY - .035); c.stroke(); c.lineWidth = .07; c.beginPath(); c.moveTo(lx - .1, shY - .02); c.quadraticCurveTo(lx - .25 + hl * .5, shY + .02 - hl * .4, lx - .33 + hl * 1.1, shY + .16 - hl * .9); c.stroke(); }
    arm(this.arm[0], this.arm[1], shade(top, -.08), false);
    if (this.umb > .05) { const u = this.umb, ux = lx + this.arm[0] + .06, uy = shY + this.arm[1]; c.strokeStyle = '#7a5738'; c.lineWidth = .03; c.beginPath(); c.moveTo(ux, uy + .06); c.lineTo(ux, uy - .62 * u); c.stroke(); const y = uy - .5 * u, r = .62 * u; for (let i = 0; i < 4; i++) { c.fillStyle = i % 2 ? '#f0d9a8' : '#e2674a'; const a = Math.PI + i * Math.PI / 4, b = a + Math.PI / 4; c.beginPath(); c.moveTo(ux, y - r * .62); c.quadraticCurveTo(ux + Math.cos((a + b) / 2 - .25) * r * .8, y + Math.sin(a + .3) * r * .72, ux + Math.cos(a) * r, y + (i === 0 ? .03 : -.0)); c.quadraticCurveTo(ux + (Math.cos(a) + Math.cos(b)) / 2 * r, y - .09, ux + Math.cos(b) * r, y); c.quadraticCurveTo(ux + Math.cos((a + b) / 2 + .25) * r * .8, y + Math.sin(b - .3) * r * .72, ux, y - r * .62); c.fill(); } }
    c.restore();
  }
}
