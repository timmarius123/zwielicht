// Querformat auch dann, wenn das Handy die Drehung sperrt: Dann wird das Spiel selbst um 90° gedreht.
export const view = { w: 844, h: 390, rot: false };
export function fit() {
  const W = innerWidth, H = innerHeight, g = document.querySelector('#game'); view.rot = H > W && W < 760; view.w = view.rot ? H : W; view.h = view.rot ? W : H;
  Object.assign(g.style, view.rot ? { width: H + 'px', height: W + 'px', transformOrigin: '0 0', transform: `translateX(${W}px) rotate(90deg)` } : { width: '', height: '', transform: '' });
}
export const local = (x, y) => view.rot ? [y, innerWidth - x] : [x, y];
