// Zwei Sessions über ein simuliertes, wackliges Netz (Verzögerung, Jitter, Verlust) – müssen am Ende gleich sein.
import { Sim } from '../src/sim.js';
import { Session, hashState } from '../src/session.js';
import { Bots, load } from './bot.js';
import { RUN } from './play.js';
const J = load('lichtwerk.json'); let bad = 0, seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
for (const [name, lat, jit, loss] of [['WLAN', 5, 5, 0], ['Internet', 35, 15, .01], ['schlechter Mobilfunk', 75, 45, .05]]) for (const k of [1, 3, 5]) {
  const g = new Sim(J); g.jumpTo(k); const b = new Bots(g); b.sec = k; b.wait(20); RUN[k](b);
  const q = []; let now = 0; const sims = [new Sim(J), new Sim(J)], S = [];
  for (const i of [0, 1]) S[i] = new Session(sims[i], i, m => { if (m.t !== 'sync' && rnd() < loss) return; q.push([now + (m.t === 'sync' ? 80 : lat + rnd() * jit), 1 - i, JSON.stringify(m)]); });
  sims[0].jumpTo(k); S[0].sync(); const n = [0, 0], N = b.log.length; let guard = 0, stall = 0;
  while ((S[0].f < N || S[1].f < N || S[0].conf < N || S[1].conf < N) && guard++ < N * 60) {
    now += 1000 / 120; for (let z = q.length - 1; z >= 0; z--) if (q[z][0] <= now) { const [, to, s] = q.splice(z, 1)[0], m = JSON.parse(s); m.t === 'sync' ? S[to].applySync(m) : S[to].message(m); }
    const i = guard % 2; if (i === 1 && S[1].epoch === 0) continue; const v = b.log[S[i].f + 1 < N ? S[i].f + 1 : N - 1]; if (!S[i].tick([v[i]])) stall++;
  }
  // gemeinsamen, bestätigten Stand vergleichen
  const F = Math.min(S[0].f, S[1].f, S[0].conf, S[1].conf) - 2; for (const s of S) s.tick([264]); const h = S.map(s => hashState(s.saves[F % 64]));
  const ok = h[0] === h[1] && !S[0].stats.desync && !S[1].stats.desync; if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'FEHL', name.padEnd(22), J.sections[k].name.padEnd(18), 'Rollbacks', S[0].stats.rollbacks + '/' + S[1].stats.rollbacks, 'max', S[0].stats.max, 'Wartebilder', stall, 'P0 ends', (sims[0].P[0].b.x - sims[0].L.sections[k].x).toFixed(1));
}
process.exitCode = bad;
