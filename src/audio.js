// Klänge werden im Handy erzeugt, es gibt keine Audiodateien.
const SC = [0, 3, 5, 7, 10, 12, 15, 17, 19];
export class Audio2 {
  constructor() { this.on = true; this.c = null; this.next = 0; }
  start() {
    if (this.c) { this.c.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const c = this.c = new C(); this.out = c.createGain(); this.out.gain.value = this.on ? .8 : 0; const cp = c.createDynamicsCompressor(); this.out.connect(cp); cp.connect(c.destination);
    const n = this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const dl = this.echo = c.createDelay(1); dl.delayTime.value = .42; const fb = c.createGain(); fb.gain.value = .45; const lp = c.createBiquadFilter(); lp.frequency.value = 1500; dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(this.out);
    const w = c.createBufferSource(); w.buffer = n; w.loop = true; const f = this.wf = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 320; f.Q.value = .6; const g = this.wg = c.createGain(); g.gain.value = .035; w.connect(f); f.connect(g); g.connect(this.out); w.start();
    const pg = c.createGain(); pg.gain.value = .022; const pf = c.createBiquadFilter(); pf.frequency.value = 500; pf.connect(pg); pg.connect(this.out); for (const h of [98, 146.8, 196.4, 233.4]) { const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = h; o.detune.value = Math.random() * 10 - 5; o.connect(pf); o.start(); }
  }
  mute(v) { this.on = !v; if (this.out) this.out.gain.value = v ? 0 : .8; }
  tone(f, len, vol, type = 'sine', to, echo) { if (!this.c) return; const c = this.c, t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0004, t + len); o.connect(g); g.connect(this.out); if (echo) g.connect(this.echo); o.start(t); o.stop(t + len + .02); }
  puff(f, len, vol, q = 1) { if (!this.c) return; const c = this.c, t = c.currentTime, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0004, t + len); s.connect(b); b.connect(g); g.connect(this.out); s.start(t, Math.random()); s.stop(t + len); }
  play(n, v = 1) {
    if (!this.c || !this.on || v < .03) return;
    if (n === 'step') this.puff(500 + Math.random() * 300, .07, .1 * v, 1.2); else if (n === 'jump') { this.tone(260, .16, .07 * v, 'triangle', 420); this.puff(900, .1, .05 * v); } else if (n === 'land') { this.tone(110, .14, .2 * v, 'sine', 55); this.puff(300, .12, .16 * v); }
    else if (n === 'grab') this.puff(1400, .05, .14 * v, 2); else if (n === 'clunk') { this.tone(150, .25, .22 * v, 'triangle', 80); this.puff(700, .1, .16 * v); } else if (n === 'good') [0, 4, 7, 12].forEach((s, i) => setTimeout(() => this.tone(392 * 2 ** (s / 12), .7, .09 * v, 'sine', 0, true), i * 90));
    else if (n === 'boing') this.tone(180, .35, .16 * v, 'sine', 560); else if (n === 'splash') this.puff(900, .4, .22 * v, .5); else if (n === 'lost') this.tone(420, .5, .1 * v, 'triangle', 130, true); else if (n === 'done') [0, 4, 7, 11, 12, 16, 19].forEach((s, i) => setTimeout(() => this.tone(294 * 2 ** (s / 12), 1.6, .1, 'sine', 0, true), i * 170));
  }
  ambient(dt, wind) { if (!this.c || !this.on) return; this.wg.gain.value += (.03 + wind * .16 - this.wg.gain.value) * Math.min(1, dt * 2); this.wf.frequency.value = 300 + wind * 350 + Math.sin(this.c.currentTime * .4) * 70; this.next -= dt; if (this.next < 0) { this.next = 1.6 + Math.random() * 3.6; const s = SC[Math.random() * SC.length | 0]; this.tone(293.7 * 2 ** (s / 12), 2.2, .028, 'sine', 0, true); if (Math.random() < .3) setTimeout(() => this.tone(293.7 * 2 ** ((s + 7) / 12), 2, .02, 'sine', 0, true), 420); } }
}
