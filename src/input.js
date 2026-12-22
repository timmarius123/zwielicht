// Touch: links wandernder Joystick, rechts Springen und Greifen. Dazu Tastatur für den Laptop.
import { packInput, BTN } from './sim.js';
import { view, local } from './view.js';
export class Input {
  constructor(root) {
    this.root = root; this.k = {}; this.ptr = new Map(); this.stick = null; this.reset = false; this.js = root.querySelector('#stick'); this.kn = root.querySelector('#knob'); this.bj = root.querySelector('#bJump'); this.bg = root.querySelector('#bGrab');
    const down = e => { if (e.target.closest('button.ui,#menu')) return; e.preventDefault(); const w = view.w, [X, Y] = local(e.clientX, e.clientY); if (X < w * .45 && this.stick === null) { this.stick = e.pointerId; this.ptr.set(e.pointerId, { k: 'stick', x0: X, y0: Y, x: 0, y: 0 }); this.show(X, Y); } else if (X >= w * .45) this.ptr.set(e.pointerId, { k: this.which(e) }); this.vis(); };
    const move = e => { const p = this.ptr.get(e.pointerId); if (!p) return; if (p.k === 'stick') { const R = this.R(), [X, Y] = local(e.clientX, e.clientY); let dx = X - p.x0, dy = Y - p.y0, l = Math.hypot(dx, dy); if (l > R * 1.25) { p.x0 += dx * (1 - R * 1.25 / l); p.y0 += dy * (1 - R * 1.25 / l); dx = X - p.x0; dy = Y - p.y0; l = Math.hypot(dx, dy); this.show(p.x0, p.y0); } p.x = dx / R; p.y = dy / R; this.kn.style.transform = `translate(${Math.max(-1, Math.min(1, p.x)) * R * .7}px,${Math.max(-1, Math.min(1, p.y)) * R * .7}px)`; } else { p.k = this.which(e); this.vis(); } };
    const up = e => { const p = this.ptr.get(e.pointerId); if (!p) return; this.ptr.delete(e.pointerId); if (p.k === 'stick') { this.stick = null; this.js.classList.remove('on'); this.kn.style.transform = ''; } this.vis(); };
    root.addEventListener('pointerdown', down, { passive: false }); addEventListener('pointermove', move, { passive: true }); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    for (const t of ['touchstart', 'touchmove', 'gesturestart', 'contextmenu', 'dblclick']) root.addEventListener(t, e => { if (!e.target.closest('#menu,button.ui')) e.preventDefault(); }, { passive: false });
    addEventListener('keydown', e => { if (e.target.closest?.('input')) return; this.k[e.code] = 1; if (/Arrow|Space/.test(e.code)) e.preventDefault(); }); addEventListener('keyup', e => { this.k[e.code] = 0; }); addEventListener('blur', () => { this.k = {}; this.ptr.clear(); this.stick = null; this.vis(); });
  }
  R() { return Math.min(64, view.h * .16); }
  show(x, y) { this.js.style.left = x + 'px'; this.js.style.top = y + 'px'; this.js.classList.add('on'); }
  which(e) { const d = el => { const r = el.getBoundingClientRect(); return Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2) - r.width / 2; }; return d(this.bg) < d(this.bj) ? 'grab' : 'jump'; }
  vis() { const v = [...this.ptr.values()]; this.bj.classList.toggle('on', v.some(p => p.k === 'jump')); this.bg.classList.toggle('on', v.some(p => p.k === 'grab')); }
  touch() { return this.ptr.size > 0; }
  read() { // Hauptfigur
    let x = 0, y = 0, b = 0; for (const p of this.ptr.values()) { if (p.k === 'stick') { x = p.x; y = -p.y; } else if (p.k === 'jump') b |= BTN.JUMP; else b |= BTN.GRAB; }
    if (Math.abs(x) < .16) x = 0; else x = Math.sign(x) * Math.min(1, (Math.abs(x) - .1) * 1.35); if (Math.abs(y) < .45) y = 0; if (y < 0 && Math.abs(x) > .8 && y > -.7) y = 0;
    const k = this.k; if (k.KeyA) x = -1; if (k.KeyD) x = 1; if (k.KeyW) y = 1; if (k.KeyS) y = -1; if (k.Space) b |= BTN.JUMP; if (k.KeyE) b |= BTN.GRAB; if (this.reset) b |= BTN.RESET; return packInput(x, y, b);
  }
  second() { const k = this.k; if (!(k.ArrowLeft || k.ArrowRight || k.ArrowUp || k.ArrowDown || k.Enter || k.ShiftRight)) return null; return packInput((k.ArrowRight ? 1 : 0) - (k.ArrowLeft ? 1 : 0), (k.ArrowUp ? 1 : 0) - (k.ArrowDown ? 1 : 0), (k.Enter ? BTN.JUMP : 0) | (k.ShiftRight ? BTN.GRAB : 0)); }
}
