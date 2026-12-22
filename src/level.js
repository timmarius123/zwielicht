// Baut aus Level-JSON (Abschnitte in lokalen Koordinaten) die Weltdaten. Format: docs/LEVELS.md
const area = p => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return a / 2; };
export function smooth(pts) { // Punkte mit drittem Wert 1 werden zu weichen Kurven verbunden
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[i + 1]; out.push([p[0], p[1]]);
    if (!q || !p[2] || !q[2]) continue;
    const a = pts[i - 1] && pts[i - 1][2] ? pts[i - 1] : p, b = pts[i + 2] && pts[i + 2][2] ? pts[i + 2] : q;
    for (let k = 1; k < 5; k++) { const t = k / 5, u = t * t, v = u * t, f = j => .5 * (2 * p[j] + (q[j] - a[j]) * t + (2 * a[j] - 5 * p[j] + 4 * q[j] - b[j]) * u + (3 * p[j] - a[j] - 3 * q[j] + b[j]) * v); out.push([f(0), f(1)]); }
  }
  return out;
}
export function buildLevel(L) {
  const W = { id: L.id, name: L.name, sections: [], polys: [], oneway: [], objects: [], deco: [], tops: [] };
  let ox = 0, oy = 0, grounds = [];
  L.sections.forEach((S, si) => {
    W.sections.push({ id: S.id, name: S.name, x: ox, y: oy, len: S.len, rise: S.rise || 0, mood: S.mood || 'abend', zoom: S.zoom || 8.5, cp: [ox + (S.cp ? S.cp[0] : 1.5), oy + (S.cp ? S.cp[1] : 0)], killY: oy + (S.kill ?? -9) });
    const mv = p => [p[0] + ox, p[1] + oy];
    for (const g of S.ground || []) {
      const pts = smooth(g).map(mv), last = grounds[grounds.length - 1], e = last && last[last.length - 1];
      if (e && Math.abs(e[0] - pts[0][0]) < .01 && Math.abs(e[1] - pts[0][1]) < .01) last.push(...pts.slice(1)); else grounds.push(pts);
    }
    for (const p of S.solid || []) W.polys.push({ pts: smooth(p).map(mv), kind: 'solid' });
    for (const p of S.oneway || []) W.oneway.push([p[0] + ox, p[1] + oy, p[2] + ox, p[3] + oy]);
    for (const o of S.obj || []) W.objects.push({ ...o, x: (o.x || 0) + ox, y: (o.y || 0) + oy, pts: o.pts && o.pts.map(mv), ...(o.t === 'water' ? { lo: o.lo + oy, hi: o.hi + oy } : {}), sec: si, in: scope(o.in, si), out: scope(o.out, si) });
    for (const d of S.deco || []) W.deco.push({ ...d, x: d.x + ox, y: d.y + oy, sec: si });
    ox += S.len; oy += S.rise || 0;
  });
  for (const g of grounds) { const lo = Math.min(...g.map(p => p[1])) - 16; W.tops.push(g); W.polys.push({ pts: [...g, [g[g.length - 1][0], lo], [g[0][0], lo]], kind: 'ground', top: g }); }
  for (const p of W.polys) if (area(p.pts) < 0) p.pts.reverse();
  W.width = ox; return W;
}
// Signalnamen gelten nur innerhalb ihres Abschnitts
function scope(s, si) { return s === undefined ? undefined : String(s).replace(/[A-Za-z]\w*/g, m => si + '_' + m); }
