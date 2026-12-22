// Prüft: (1) gleiche Eingaben -> gleicher Zustand, (2) Zurückspulen und neu rechnen ändert nichts, (3) JSON-Übertragung ist verlustfrei.
import { Sim } from '../src/sim.js';
import { Bots, load } from './bot.js';
import { RUN } from './play.js';
const J = load('lichtwerk.json'); let bad = 0;
for (let k = 0; k < RUN.length; k++) {
  const a = new Sim(J), b = new Sim(J); a.jumpTo(k); b.jumpTo(k); const bots = new Bots(a); bots.sec = k; bots.wait(20); RUN[k](bots);
  let n = 0; for (const v of bots.log) {
    if (n % 50 === 7) { const s = JSON.parse(JSON.stringify(b.save())); for (let q = 0; q < 9; q++) b.step(17 | 200, 5000 & 8191); b.load(s); }
    b.step(...v); n++;
  }
  const ok = a.hash() === b.hash(); if (!ok) bad++; console.log(ok ? 'ok  ' : 'FEHL', a.L.sections[k].name);
}
const s = new Sim(J); s.jumpTo(3); let t = performance.now(); for (let i = 0; i < 3000; i++) { s.step(264, 264); s.save(); } t = performance.now() - t; console.log('Schritt', (t / 3000).toFixed(3), 'ms, Zustand', JSON.stringify(s.save()).length, 'Zeichen'); process.exitCode = bad;
