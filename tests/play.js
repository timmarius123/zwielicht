import { Sim, BTN } from '../src/sim.js';
import { Bots, load } from './bot.js';
const J = BTN.JUMP, G = BTN.GRAB;
const rope = (b, i, from, ropeX, land, y, dir = 1) => { // anschwingen und abspringen
  b.go(i, from); b.set(i, dir, 0, J); b.until(() => b.p(i).p.mode === 1, 60, 'Seil fassen P' + i); swingOff(b, i, land, y);
};
const swingOff = (b, i, land, y) => {
  const e = () => b.s.ents[b.p(i).p.ref - 1]; b.set(i, 0);
  b.until(() => { const s = e().s; b.set(i, s[1] > 0 ? 1 : -1); return s[0] > .55 && s[1] > .6; }, 900, 'Schwung P' + i);
  b.set(i, 1, 0, J); b.wait(3); b.until(() => b.p(i).p.mode === 1 && b.p(i).p.cool === 0 || (b.p(i).g && b.p(i).x > land && b.p(i).y > y - .1), 120, 'Absprung P' + i);
};
export const RUN = [
  b => { // Waldrand
    for (const i of [0, 1]) { b.hop(i, 19.6, 1, () => b.p(i).g && b.p(i).x > 22.6); b.go(i, 26.5); b.go(i, 32.6, 900, -1); b.set(i, 0); b.wait(3); b.go(i, 35.5);
      b.set(i, .6, 0, J); b.until(() => b.p(i).g && b.p(i).y > 3.9, 200, 'Pilz'); b.set(i); b.wait(4); rope(b, i, 45.6, 48.3, 51, 4); b.set(i); b.go(i, 53 + i); }
    b.boostUp(0, 1, 56.4, 1, 8); b.pullUp(1, 0, 57, 1, 8); b.go(1, 61.5); b.go(0, 61);
  },
  b => { // Gärtnerei
    b.go(0, 5.6); b.go(1, 6.3); b.set(0, 1); b.set(1, 1); const c = () => b.s.ents.find(e => e.o.look === 'schwer' && e.t === 'crate' && e.sec === 1).b.x - b.s.L.sections[1].x;
    b.set(0); b.go(1, 6.75); b.set(1, .3); b.wait(2); b.grab(1); b.set(1, 1, 0, G); b.wait(60); if (c() > 8.3) throw new Error('Schwere Kiste geht allein'); // allein darf es nicht gehen
    b.set(0, 1); b.until(() => c() > 15.05, 1200, 'Kiste an Wand'); b.set(0); b.set(1); b.wait(5);
    for (const i of [1, 0]) { b.go(i, 13); b.set(i, 1, 0, J); b.until(() => b.p(i).g && b.p(i).y > 1.5, 100, 'auf Kiste'); b.set(i); b.wait(10); b.go(i, 15.3); }
    b.boostUp(0, 1, 15.45, 1, 5.6); b.pullUp(1, 0, 16, 1, 5.6); b.go(1, 21.5); b.tap(1); b.wait(90);
    for (const i of [0, 1]) { b.set(i, -1); b.until(() => b.p(i).x < 13 && b.p(i).g, 400, 'runter'); b.set(i); }
    b.set(0, 1); b.set(1, 1); b.until(() => c() > 31, 1500, 'Kiste auf Platte'); b.set(0); b.set(1); b.wait(160);
    for (const i of [0, 1]) { b.go(i, b.p(i).x - .8); b.set(i, 1, 0, J); b.until(() => b.p(i).g && b.p(i).y > 1.5, 100, 'über Kiste'); b.go(i, 45 + i); }
  },
  b => { // Schlucht
    b.go(0, 7.05); b.go(1, 11.8); b.grab(0); b.until(() => b.s.ents.find(e => e.t === 'mover' && e.sec === 2).s[0] > .99, 400, 'Brücke'); b.go(1, 26.5); b.set(0); b.wait(240);
    b.go(0, 11.8); b.grab(1); b.until(() => b.s.ents.find(e => e.t === 'mover' && e.sec === 2).s[0] > .99, 400, 'Brücke 2'); b.go(0, 25.5); b.set(1); b.go(0, 32.5); b.go(1, 31.5);
    b.go(0, 35); b.go(1, 33.5); // P0 hält links unten
    b.go(1, 41.2, 600); b.set(1, 1, 0, J); b.until(() => b.p(1).g && b.p(1).y > 2.5, 100, 'Wippe -> Kante'); b.set(1); b.pullUpW = 1;
    b.go(1, 42.45); b.set(1, -.2); b.wait(1); b.grab(1); b.wait(3); b.go(0, 41.3); b.wait(40); b.set(0, 0, 0, J); b.until(() => b.p(0).g && b.p(0).y > 2.5, 120, 'hochziehen'); b.set(0); b.set(1); b.wait(5);
    for (const i of [1, 0]) { rope(b, i, 51.6, 54.4, 62, 2.6); if (b.p(i).p.mode === 1) swingOff(b, i, 62, 2.6); b.set(i); b.go(i, 65); }
  },
  b => { // Wasserwerk
    b.boostUp(0, 1, 7.4, 1, 4); b.go(1, 11.7); b.tap(1); if (!b.p(1).p.hold) throw new Error('Zahnrad nicht gegriffen'); b.go(1, 15); b.go(1, 19.4); b.tap(1);
    b.go(1, 21.2); b.go(0, 22); b.set(0, -.2); b.wait(1); b.grab(0); b.grab(1); b.until(() => b.s.ents.find(e => e.t === 'water').s[0] - b.s.L.sections[3].y > -.4, 900, 'Wasser'); b.set(0); b.set(1); b.wait(120);
    for (const i of [1, 0]) { b.set(i, 1); b.until(() => b.p(i).x > 28, 300, 'rein'); const r = () => b.s.ents.find(e => e.o.look === 'floss' && e.t === 'crate').b.x - b.s.L.sections[3].x;
      b.until(() => { b.set(i, .8, 0, b.s.frame % 40 < 20 ? J : 0); return b.p(i).g && Math.abs(b.p(i).x - r()) < 1.3; }, 900, 'aufs Floß'); b.set(i); b.wait(100); b.go(i, r() + .7); b.wait(100);
      b.set(i, 1, 0, J); b.until(() => b.p(i).g && b.p(i).x > 38 && b.p(i).y > 2.5, 200, 'vom Floß an Land'); b.set(i); b.go(i, 40); }
    b.boostUp(0, 1, 42.4, 1, 6.6); b.go(1, 45.4); b.tap(1); b.go(1, 49); b.go(1, 52); b.tap(1); for (const i of [0, 1]) { b.go(i, 56.3); b.until(() => b.p(i).y > 7.55, 400, 'Lift'); b.go(i, 60 + i); b.wait(200); }
    b.go(1, 71.5); b.go(0, 64.55); b.grab(1); b.grab(0); b.wait(230); b.set(0); b.set(1); b.go(0, 81); b.go(1, 80);
  },
  b => { // Windschacht
    b.go(0, 6); b.go(1, 14.8); b.set(1, 0, 0, J); b.until(() => b.p(1).y > 8.3, 400, 'Aufwind'); b.set(1, 1, 0, J); b.until(() => b.p(1).x > 18.6, 200, 'Kante'); b.set(1); b.wait(30); b.go(1, 21.8); b.tap(1);
    b.go(0, 14.8); b.set(0, 0, 0, J); b.until(() => b.p(0).y > 8.3, 400, 'Aufwind'); b.set(0, 1, 0, J); b.until(() => b.p(0).x > 18.6, 200, 'Kante'); b.set(0); b.wait(30);
    for (const i of [0, 1]) { b.go(i, 26.5); b.until(() => { const q = b.p(i); b.set(i, 1, 0, q.y < 10 || q.x > 40.8 || (q.x > 33 && q.x < 36.6) ? J : 0); return q.g && q.x > 43; }, 700, 'Flug'); b.set(i); b.go(i, 50 + i); }
  },
  b => { // Waage
    b.go(0, 9); b.set(0, 0, 0, J); b.until(() => b.p(0).g && b.p(0).y > 1.2, 100, 'Steg'); b.set(0); b.go(0, 9.8); b.set(0, .5, 0, J); b.until(() => b.p(0).g && b.p(0).y > 2.6, 100, 'Steg 2'); b.set(0); b.go(0, 12.8); b.set(0, 1, 0, J); b.until(() => b.p(0).g && b.p(0).y > 4.7, 100, 'oben'); b.set(0);
    b.go(1, 29.7); b.go(0, 18.05); b.set(0, .3); b.wait(3); b.grab(0); b.set(0, 1, 0, G); // schiebt eine Kiste vor sich her
    b.until(() => b.s.ents.find(e => e.o.look === 'gewicht').b.x - b.s.L.sections[5].x > 24.9, 900, 'Kiste auf Schale'); b.set(0); b.until(() => b.p(1).y > 4.5, 600, 'Waage hebt'); b.set(0); b.set(1, 1, 0, J); b.wait(8); b.set(1, 1); b.go(1, 34); b.tap(1); b.wait(220);
    b.go(0, 27.6); b.set(0, 1, 0, J); b.until(() => b.p(0).g && b.p(0).x > 28.4, 90, 'auf Schale'); b.go(0, 32.5, 900);
    for (const i of [1, 0]) { b.go(i, 37); b.go(i, 42.6, 900, -1); b.set(i); b.go(i, 43.5); b.set(i, 1, 0, J); b.until(() => b.p(i).g && b.p(i).x > 49, 300, 'Pilz 2'); b.set(i); b.go(i, 50 + i); }
  },
  b => { // Lichtturm
    b.go(0, 5); b.tap(0); if (!b.p(0).p.hold) throw new Error('Akku'); b.go(1, 9.4); b.set(1, 1, 0, J); b.until(() => b.p(1).p.mode === 1 || b.p(1).g && b.p(1).x > 13, 80, 'Seil'); if (b.p(1).p.mode === 1) { b.until(() => { b.set(1, b.s.ents[b.p(1).p.ref - 1].s[1] > 0 ? 1 : -1); return b.p(1).x > 13.6 && b.p(1).x < 14.6; }, 600, 'über Insel'); b.set(1, 0, -1, J); b.until(() => b.p(1).g, 60, 'Insel'); }
    b.go(1, 14.4); b.set(1, -.2); b.wait(1); b.grab(1); b.go(0, 9.5); b.set(0, 1); b.wait(1); b.tap(0); b.set(0); b.until(() => b.p(1).p.hold, 120, 'Fangen'); b.set(1);
    b.go(1, 15.2); b.set(1, 1); b.wait(1); b.tap(1); b.set(1); b.wait(60);
    b.hop(1, 15.2, 1, () => b.p(1).g && b.p(1).x > 18.7); b.go(0, 9.4); b.set(0, 1, 0, J); b.until(() => b.p(0).p.mode === 1, 60, 'Seil'); b.until(() => { b.set(0, b.s.ents[b.p(0).p.ref - 1].s[1] > 0 ? 1 : -1); return b.p(0).x > 13.6 && b.p(0).x < 14.6; }, 600, 'über Insel'); b.set(0, 0, -1, J); b.until(() => b.p(0).g, 60, 'Insel'); b.hop(0, 15.2, 1, () => b.p(0).g && b.p(0).x > 18.7);
    const a = () => b.s.ents.find(e => e.o.kind === 'akku' && e.sec === 6).b.x - b.s.L.sections[6].x; b.go(1, a()); b.tap(1); b.go(1, 24); b.tap(1); for (const i of [0, 1]) { b.go(i, 30.2); b.until(() => b.p(i).y > 7.9, 500, 'Lift'); b.go(i, 34 + i); b.wait(280); }
    b.go(1, 48.5); b.go(0, 40.5); b.grab(0); b.grab(1); b.until(() => b.s.done, 500, 'Licht an'); }
];
const only = process.argv[2]; const s = new Sim(load('lichtwerk.json'));
let fail = 0; const t0 = Date.now();
if (process.argv[1].endsWith('play.js')) for (let k = 0; k < RUN.length; k++) {
  if (only !== undefined && +only !== k) continue; s.jumpTo(k); const b = new Bots(s); b.sec = k; b.wait(20);
  try { RUN[k](b); console.log('ok  ', s.L.sections[k].name, (b.log.length / 60).toFixed(0) + ' s', 'Tode', s.P.map(p => p.deaths).join('/')); } catch (e) { fail++; console.log('FEHL', s.L.sections[k].name, e.message); }
}
if (process.argv[1].endsWith('play.js')) console.log((Date.now() - t0) + ' ms');
