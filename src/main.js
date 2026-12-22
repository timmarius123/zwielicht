import { Sim, NEUTRAL, MODE, BTN } from './sim.js';
import { Session } from './session.js';
import { Net, newCode } from './net.js';
import { Renderer } from './render.js';
import { Input } from './input.js';
import { fit } from './view.js';
import { Audio2 } from './audio.js';
import { LOOKS, DEFAULTS, OUTFIT_LOOK, CharAnim } from './character.js';
import { VERSION, DT } from './tuning.js';

const $ = s => document.querySelector(s), game = $('#game'), menu = $('#menu'), PREVIEW = !!window.ZW_PREVIEW;
const store = { get(k, d) { try { const v = JSON.parse(localStorage.getItem('zw.' + k)); return v ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('zw.' + k, JSON.stringify(v)); } catch { /* privat */ } } };
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const cleanLook = (l, d) => { l = l && typeof l === 'object' ? l : {}; const n = (v, a, e) => Number.isInteger(v) && v >= 0 && v < a.length ? v : e; return { name: String(l.name || d.name).slice(0, 12), hair: n(l.hair, LOOKS.hair, d.hair), skin: n(l.skin, LOOKS.skin, d.skin), top: n(l.top, LOOKS.top, d.top), style: LOOKS.style.includes(l.style) ? l.style : d.style, acc: LOOKS.acc.includes(l.acc) ? l.acc : d.acc, outfit: LOOKS.outfit.includes(l.outfit) ? l.outfit : l.style ? 'eigenes' : d.outfit }; };
const looksSaved = store.get('looks', []); if (looksSaved[1] && !looksSaved[1].outfit && looksSaved[1].style === 'dutt' && looksSaved[1].hair === 4) looksSaved[1] = undefined; // alte Standardfigur ersetzen
 const myLooks = [0, 1].map(i => cleanLook(looksSaved[i], DEFAULTS[i]));
fit(); const R = new Renderer($('#cv')), input = new Input(game), snd = new Audio2(); snd.mute(store.get('mute', false));

const G = { sim: null, ses: null, net: null, me: 0, mode: 'menu', looks: myLooks.map(l => ({ ...l })), json: null, frozen: NEUTRAL, sec: -1, resetT: 0, doneShown: false, waiting: false };
window.ZW = G; // zum Testen in der Konsole
let levels = [], lvIndex = 0, startSec = 0;

// ---------- Ansicht: flüssige Zwischenbilder und weiches Ausgleichen nach Korrekturen
const V = { n: 0, prev: null, cur: null, err: null, a: 1, grab(t) { const B = G.sim.ph.bodies; for (let i = 0; i < V.n; i++) { t[i * 3] = B[i].x; t[i * 3 + 1] = B[i].y; t[i * 3 + 2] = B[i].a; } }, init() { V.n = G.sim.ph.bodies.length; for (const k of ['prev', 'cur', 'err', 'tmp']) V[k] = new Float64Array(V.n * 3); V.grab(V.cur); V.prev.set(V.cur); }, pos(i) { const o = [0, 0, 0]; for (let k = 0; k < 3; k++) { const j = i * 3 + k, d = V.cur[j] - V.prev[j]; o[k] = (Math.abs(d) > 1.5 ? V.cur[j] : V.prev[j] + d * V.a) + V.err[j]; } return o; } };
function rollbackView(ph) { if (!ph) V.grab(V.tmp); else { V.grab(V.cur); for (let i = 0; i < V.err.length; i++) { const d = V.tmp[i] - V.cur[i]; V.err[i] = Math.abs(d) > 2 ? 0 : V.err[i] + d; } } }

function load(json) { G.json = json; G.sim = new Sim(json); R.setLevel(G.sim); V.init(); G.sec = -1; G.doneShown = false; snapshotSound(); }
function session(send) { G.ses = new Session(G.sim, G.me, send); G.ses.onRollback = rollbackView; }

// ---------- Hauptschleife
let last = performance.now(), acc = 0;
function loop(now) {
  requestAnimationFrame(loop); const dt = Math.min(.1, (now - last) / 1000); last = now; if (!G.sim) return;
  acc += dt; let n = 0;
  while (acc >= DT && n++ < 6) {
    acc -= DT; let ok;
    if (G.mode === 'play') {
      input.reset = G.resetT > 0; if (G.resetT > 0) G.resetT--; const mine = G.paused ? (input.reset ? NEUTRAL | BTN.RESET << 10 : NEUTRAL) : G.bot ? G.bot(G) : input.read();
      V.prev.set(V.cur); ok = G.ses.tick(G.ses.send ? [mine] : [mine, input.second() ?? G.frozen]); V.grab(V.cur);
    } else { V.prev.set(V.cur); G.sim.step(NEUTRAL, NEUTRAL); V.grab(V.cur); ok = true; }
    if (!ok) break;
  }
  if (n > 6) acc = 0; V.a = Math.min(1, acc / DT); const k = Math.exp(-dt * 14); for (let i = 0; i < V.err.length; i++) V.err[i] *= k;
  const info = R.frame(V, G.me, G.looks, dt); snd.ambient(dt, info.wind); sounds(); if (G.mode === 'play') hud(info);
}
function hud(info) {
  if (info.sec !== G.sec) { G.sec = info.sec; const s = G.sim.L.sections[info.sec]; $('#title').textContent = s.name; $('#title').classList.add('on'); clearTimeout(G.tt); G.tt = setTimeout(() => $('#title').classList.remove('on'), 2600); if (!G.ses.send || G.me === 0) store.set('last', { file: levels[lvIndex]?.file, sec: Math.min(info.sec, G.sim.cp) }); }
  const p = G.sim.P[G.me], [c] = G.sim.context(p), q = G.sim.P[1 - G.me], near = Math.abs(p.b.x - q.b.x) < 2.5; hint(p, q); const name = { socket: 'Ein-setzen', throw: 'Werfen', item: 'Nehmen', lever: 'Hebel', crank: 'Kurbeln', crate: 'Fest-halten', pose: q.mode === MODE.DEAD ? 'Greifen' : Math.abs(p.b.x - q.b.x) < 8 && q.b.y < p.b.y - 1.6 ? 'Hand reichen' : near && Math.abs(q.b.y - p.b.y) < 1.6 ? 'Räuber-leiter' : 'Greifen' }[c]; if (name !== G.gl) { G.gl = name; $('#gl').textContent = name.replace('-', '\u00ad'); $('#bGrab').classList.toggle('hot', name !== 'Greifen'); }
  const stall = G.ses.send && G.ses.stalled > 45; if (stall !== G.waiting) { G.waiting = stall; note(stall ? 'Warte auf ' + (G.looks[1 - G.me].name || 'dein Gegenüber') + ' …' : ''); }
  if (G.sim.done && !G.doneShown && (!G.ses.send || G.ses.conf > (G.doneF ??= G.ses.f))) { G.doneShown = true; snd.play('done'); setTimeout(() => { if (G.mode === 'play') { windowed(); show('done'); } }, 3600); }
}
// Hinweise: erscheinen erst, wenn man an einer Stelle eine Weile hängt, an der nur Zusammenarbeit hilft
const H = { key: '', t: 0 };
function wallAhead(p) { for (const d of [1, -1]) for (const s of [.6, 1.4, 2.4]) { const fy = p.b.y - .3, t = G.sim.ph.topAt(p.b.x + d * s, fy + 2.6, fy + 4.4); if (t && !t.b) return true; } return false; }
function hint(p, q) {
  const him = G.looks[1 - G.me].name || 'dein Gegenüber', dx = Math.abs(p.b.x - q.b.x), dy = q.b.y - p.b.y, both = p.mode === 0 && q.mode === 0 && p.ground && q.ground; let k = '', txt = '', wait = 1.6;
  if (q.mode === MODE.DEAD || p.mode !== 0) k = '';
  else if (dy < -2.4 && dy > -5 && dx < 8 && !p.hold) { if (p.pose) { k = 'up-pose'; wait = 0; const d = q.b.x < p.b.x ? -1 : 1, far = G.sim.ph.topAt(p.b.x + d * 1.7, p.b.y - .8, p.b.y + .3); txt = far ? 'Geh näher an die Kante, sonst reicht deine Hand nicht.' : dx < 2.4 ? `Gut so! ${him} muss jetzt springen.` : `Gut so, weiter halten! ${him} muss unter dich kommen und springen.`; } else { k = 'up'; txt = `Hilf ${him} hoch: an der Kante stehen bleiben und „Hand reichen“ halten.`; } }
  else if (dy > 2.4 && dy < 5 && dx < 8 && !p.hold) { if (q.pose) { k = 'low-pose'; wait = 0; txt = `Jetzt unter ${him} springen!`; } else { k = 'low'; txt = `${him} kann dich hochziehen. Stell dich an die Wand.`; } }
  else if (both && Math.abs(dy) < .6 && dx < 4 && wallAhead(p)) { if (q.pose) { k = 'boost-go'; wait = 0; txt = `Stell dich zu ${him} und spring!`; } else if (p.pose) { k = 'boost-pose'; wait = 0; txt = `Halten! ${him} springt jetzt von dir ab.`; } else { k = 'boost'; wait = 5; txt = 'Zu hoch für einen. Einer steht still und hält „Räuberleiter“, der andere springt.'; } }
  if (k !== H.key) { H.key = k; H.t = performance.now(); if (!k) $('#hint').classList.remove('on'); } if (k && performance.now() - H.t > wait * 1000) { const e = $('#hint'); if (e.textContent !== txt) e.textContent = txt; e.classList.add('on'); } else if (wait) $('#hint').classList.remove('on');
}
function note(t) { const n = $('#note'); n.hidden = !t; n.textContent = t; }

// ---------- Geräusche aus Zustandswechseln ableiten (Rollback-sicher)
let old = null; function snapshotSound() { old = { p: G.sim.P.map(p => ({ air: 0, st: 0, mode: 0, hold: 0, vy: 0, swim: 0, kick: 0 })), e: G.sim.ents.map(e => e.s[0]) }; }
function sounds() {
  const me = G.sim.P[G.me].b; G.sim.P.forEach((p, i) => {
    const o = old.p[i], v = Math.max(0, 1 - Math.abs(p.b.x - me.x) / 22) * (i === G.me ? 1 : .7), air = !p.ground && p.mode === 0 && p.air > 3 ? 1 : 0;
    if (p.ground && p.mode === 0 && Math.abs(p.b.vx) > 1) { o.st += Math.abs(p.b.vx) * .016; if (o.st > .85) { o.st = 0; snd.play('step', v * (p.duck ? .4 : .8)); if (Math.abs(p.b.vx) > 3.5) R.puff(p.b.x, p.b.y - .3, 1); } }
    if (air && !o.air && p.b.vy > 5) snd.play('jump', v); if (!air && o.air && p.ground && o.vy < -4) { snd.play('land', v * Math.min(1, -o.vy / 13)); R.puff(p.b.x, p.b.y - .3, 5); }
    if (p.mode !== o.mode) { if (p.mode === MODE.DEAD) snd.play('lost', v); else if (p.mode) snd.play('grab', v); } if (!!p.hold !== !!o.hold) snd.play('grab', v); if (p.swim && !o.swim) snd.play('splash', v);
    o.air = air; o.mode = p.mode; o.hold = p.hold; o.vy = p.b.vy; o.swim = p.swim;
  });
  G.sim.ents.forEach((e, i) => { const a = e.s[0], b = old.e[i]; if (a !== b) { if (Math.abs(e.x - me.x) < 60) { if (e.t === 'socket' && a) { snd.play('good'); R.burst(e.x, e.y, '#ffe2a0', 18); } else if (e.t === 'latch' && a) snd.play('good'); else if ((e.t === 'lever' || e.t === 'plate') && (a > .5) !== (b > .5)) snd.play('clunk', .8); else if (e.t === 'bounce' && a > b) snd.play('boing'); } old.e[i] = a; } });
}

// ---------- Menüs
function show(name, arg) { G.screen = name; game.classList.add('menu'); menu.innerHTML = '<div' + (name === 'fig' || name === 'help' ? ' class="wide"' : '') + '>' + SCREENS[name](arg) + '</div>'; menu.scrollTop = 0; menu.style.background = name === 'fig' || name === 'help' ? 'rgba(14,26,30,.84)' : ''; AFTER[name]?.(arg); }
function hide() { G.screen = null; G.paused = false; game.classList.remove('menu'); }
const btn = (a, t, c = '') => `<button class="b ${c}" data-a="${a}">${t}</button>`;
const chapters = () => G.sim.L.sections.map((s, i) => `<button class="b s ${i === startSec ? 'sel' : ''}" data-a="sec" data-i="${i}">${esc(s.name)}</button>`).join('');
const SCREENS = {
  home: () => `<h1>Zwielicht</h1><p>Ein kleines Abenteuer für zwei. Jeder auf dem eigenen Handy.</p>` + (PREVIEW ? `<div class="row">${btn('solo', 'Allein ausprobieren', 'p')}${btn('fig', 'Figuren')}${btn('help', 'Steuerung')}</div><p>Diese Vorschau läuft nur auf einem Gerät. Zu zweit geht es mit der Version auf GitHub Pages.</p>` : `<div class="row">${btn('host', 'Raum öffnen', 'p')}${btn('join', 'Beitreten')}</div><div class="row">${btn('solo', 'Allein testen')}${btn('fig', 'Figuren')}${btn('help', 'Steuerung')}</div>`),
  solo: () => `<h2>Allein testen</h2><p>Du steuerst eine Figur und wechselst oben rechts zur anderen. Hältst du beim Wechseln „Greifen“ gedrückt, hilft die erste Figur weiter.</p><span class="lab">Start bei</span><div class="row">${chapters()}</div><div class="row">${btn('solo-go', 'Los', 'p')}${btn('home', 'Zurück')}</div>`,
  host: () => `<h2>Raum öffnen</h2><span class="lab">Start bei</span><div class="row">${chapters()}</div><div class="row">${btn('host-go', 'Raum öffnen', 'p')}${btn('home', 'Zurück')}</div>`,
  wait: c => `<h2>Dein Raum</h2><div class="code">${esc(c)}</div><p id="st">Verbinde …</p><div class="row">${btn('share', 'Link schicken', 'p')}${btn('leave', 'Abbrechen')}</div><p>Lass diese Seite offen, bis ihr verbunden seid.</p>`,
  join: () => `<h2>Beitreten</h2><label for="code">Raumcode</label><div class="row"><input id="code" maxlength="5" autocapitalize="characters" autocomplete="off" spellcheck="false" value="${esc(store.get('join', ''))}">${btn('join-go', 'Verbinden', 'p')}</div><div class="row">${btn('home', 'Zurück')}</div>`,
  joining: c => `<h2>Raum ${esc(c)}</h2><p id="st">Verbinde …</p><div class="row">${btn('leave', 'Abbrechen')}</div>`,
  fig: i => { const l = myLooks[i || 0], sw = (k, t) => `<span class="lab">${t}</span><div class="row">${LOOKS[k].map((c, n) => `<button class="sw ${l[k] === n ? 'sel' : ''}" aria-label="${t} ${n + 1}" style="background:${c}" data-a="look" data-k="${k}" data-i="${n}"></button>`).join('')}</div>`, tx = (k, t) => `<span class="lab">${t}</span><div class="row">${LOOKS[k].map(c => `<button class="b s ${l[k] === c ? 'sel' : ''}" data-a="look" data-k="${k}" data-v="${c}">${c[0].toUpperCase() + c.slice(1)}</button>`).join('')}</div>`; return `<div class="row"><h2 style="margin-right:auto">Figuren</h2>${btn('fig0', 'Ich', 's ' + (i ? '' : 'sel'))}${btn('fig1', 'Zweite Figur', 's ' + (i ? 'sel' : ''))}${btn('home', 'Fertig', 's p')}</div><div class="fig"><canvas id="fc" width="300" height="420"></canvas><div><label for="nm">Name</label><div class="row"><input id="nm" maxlength="12" value="${esc(l.name)}"></div>${tx('outfit', 'Outfit')}${tx('style', 'Frisur')}${sw('hair', 'Haarfarbe')}${sw('skin', 'Haut')}${l.outfit === 'eigenes' ? sw('top', 'Oberteil') + tx('acc', 'Accessoire') : ''}<p>„Ich“ ist deine Figur beim Spielen zu zweit. Dein Gegenüber stellt die eigene auf dem eigenen Handy ein.</p></div></div>`; },
  help: () => `<h2>Steuerung</h2><dl><dt>Links</dt><dd>Daumen auflegen und ziehen: laufen, hoch/runter klettern, nach unten ducken</dd><dt>Springen</dt><dd>Länger halten springt höher. Im Aufwind halten: fliegen. An Kanten ziehst du dich selbst hoch.</dd><dt>Greifen (halten)</dt><dd>Kisten ziehen und schieben, kurbeln</dd><dt>Greifen (tippen)</dt><dd>Gegenstand nehmen, einsetzen oder werfen, Hebel umlegen</dd><dt>Räuberleiter</dt><dd>Stillstehen und Greifen halten, der andere springt bei dir ab</dd><dt>Hand reichen</dt><dd>Oben an der Kante stillstehen und Greifen halten, der andere springt unter dir hoch. So fängst du auch Geworfenes.</dd></dl><p>Laptop: A/D laufen, W/S klettern und ducken, Leertaste springen, E greifen. Zweite Figur: Pfeile, Enter, rechte Umschalttaste.</p><div class="row">${btn(G.mode === 'play' ? 'pause' : 'home', 'Zurück', 'p')}</div>`,
  pause: () => `<h2>Pause</h2><div class="row">${btn('go', 'Weiter', 'p')}${btn('reset', 'Abschnitt neu starten')}</div><div class="row">${!G.ses.send || G.me === 0 ? btn('chap', 'Zu Abschnitt …') : ''}${btn('help', 'Steuerung')}${btn('mute', snd.on ? 'Ton aus' : 'Ton an')}${btn('leave', 'Verlassen')}</div>${G.ses.send ? `<p>Das Spiel läuft bei deinem Gegenüber weiter. Verbindung: ${Math.round(G.ses.stats.ping)} ms hin und zurück, ${G.ses.stats.rollbacks} Korrekturen, Abweichungen: ${G.ses.stats.desync || 0}. Raum ${esc(G.net?.code || '')}</p>` : ''}<p>Version ${VERSION}</p>`,
  chap: () => `<h2>Zu Abschnitt</h2><div class="row">${G.sim.L.sections.map((s, i) => `<button class="b s" data-a="jump" data-i="${i}">${esc(s.name)}</button>`).join('')}</div><div class="row">${btn('pause', 'Zurück')}</div>`,
  done: () => { const s = Math.round(G.sim.done / 60); return `<h2>Es ist wieder Licht</h2><p>Geschafft in ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} Minuten, mit ${G.sim.P[0].deaths + G.sim.P[1].deaths} Stürzen.</p><div class="row">${btn('go', 'Noch umsehen', 'p')}${btn('leave', 'Zum Menü')}</div>`; },
};
const AFTER = {
  fig(i) { const c = $('#fc').getContext('2d'), a = new CharAnim(); const draw = () => { if (G.screen !== 'fig' || !$('#fc') || $('#fc').getContext('2d') !== c) return; requestAnimationFrame(draw); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 300, 420); const S = { mode: 0, vx: 0, vy: 0, rvx: 0, ground: 1, face: 1 }; a.update(S, 1 / 60); c.setTransform(265, 0, 0, 265, 150, 385); a.draw(c, myLooks[i || 0], S, null); }; draw(); $('#nm').oninput = e => { myLooks[i || 0].name = e.target.value; saveLooks(); }; },
  join() { $('#code').onkeydown = e => { if (e.key === 'Enter') act('join-go'); }; },
};
function saveLooks() { store.set('looks', myLooks); if (G.mode === 'menu') G.looks = myLooks.map(l => ({ ...l })); }
function status(t) { const s = $('#st'); if (s) s.textContent = t; else if (G.mode === 'play') note(t); }
async function immersive() { snd.start(); if (PREVIEW) return; try { await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); await screen.orientation?.lock?.('landscape'); } catch { /* iPhone: über den Home-Bildschirm */ } wake(); }
// Vollbild nur beim Spielen. In Menü und Pause sind die Leisten des Handys normal da.
const APP = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
async function windowed(force) { try { if (document.fullscreenElement && (APP || force)) await document.exitFullscreen(); } catch { /* egal */ } }
async function wake() { try { G.wl = await navigator.wakeLock?.request('screen'); } catch { /* egal */ } }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { last = performance.now(); if (G.mode === 'play') { wake(); snd.start(); } } else snd.c?.suspend?.(); });

function play() { G.mode = 'play'; G.sec = -1; G.doneF = undefined; acc = 0; hide(); note(''); $('#bSwap').hidden = !!G.ses.send; }
function leave() { windowed(true); G.net?.stop(); G.net = null; G.mode = 'menu'; G.me = 0; G.looks = myLooks.map(l => ({ ...l })); note(''); history.replaceState(null, '', location.pathname + location.search); load(levels[lvIndex].json); show('home'); }
let pending = null;
function connect(isHost, code) {
  G.net?.stop(); G.me = isHost ? 0 : 1; const mine = store.get('looks', null) ? myLooks[0] : cleanLook({}, DEFAULTS[isHost ? 0 : 1]); G.looks = isHost ? [mine, cleanLook({}, DEFAULTS[1])] : [cleanLook({}, DEFAULTS[0]), mine];
  const hi = () => G.net.send({ t: 'hi', v: VERSION, look: mine });
  G.net = new Net({
    status, open: hi,
    close() { if (G.mode === 'play') note('Verbindung unterbrochen. Ich verbinde neu …'); },
    message(m) {
      if (m.t === 'i') { if (G.ses && G.mode === 'play') G.ses.message(m); return; }
      if (m.t === 'hi') {
        if (m.v !== VERSION) { status(`Ihr habt verschiedene Versionen (${VERSION} und ${String(m.v).slice(0, 9)}). Bitte auf beiden Handys die Seite neu laden.`); return; }
        G.looks[1 - G.me] = cleanLook(m.look, DEFAULTS[1 - G.me]);
        if (isHost) { const fresh = G.mode !== 'play'; if (fresh) { load(levels[lvIndex].json); if (startSec) { G.sim.jumpTo(startSec); V.init(); } session(o => G.net?.send(o)); } G.net.send({ t: 'level', json: G.json }); G.ses.sync(); if (fresh) play(); else note(''); }
      } else if (m.t === 'level' && !isHost) { load(m.json); session(o => G.net?.send(o)); if (pending) { const p = pending; pending = null; begin(p); } }
      else if (m.t === 'sync' && !isHost) { if (!G.ses) pending = m; else begin(m); }
    },
  });
  const begin = m => { if (m.e <= G.ses.epoch) return; G.ses.applySync(m); V.grab(V.cur); V.prev.set(V.cur); V.err.fill(0); snapshotSound(); if (G.mode !== 'play') play(); else note(''); };
  G.ses = null; G.net.start(isHost, code);
}
async function act(a, el) {
  const i = el ? +el.dataset.i : 0;
  switch (a) {
    case 'home': if (G.mode !== 'play') show('home'); break; case 'solo': case 'host': startSec = Math.min(store.get('last', { sec: 0 }).sec || 0, G.sim.L.sections.length - 1); show(a); break; case 'join': show('join'); break; case 'help': show('help'); break;
    case 'fig': case 'fig0': show('fig', 0); break; case 'fig1': show('fig', 1); break; case 'sec': startSec = i; show(G.screen); break;
    case 'look': { const l = myLooks[$('[data-a=fig1]').classList.contains('sel') ? 1 : 0], k = el.dataset.k; l[k] = el.dataset.v ?? i; if (k === 'outfit' && l.outfit !== 'eigenes') { Object.assign(l, OUTFIT_LOOK); if (l.name === DEFAULTS[0].name) l.name = DEFAULTS[1].name; } saveLooks(); const t = menu.scrollTop; show('fig', l === myLooks[1] ? 1 : 0); menu.scrollTop = t; break; }
    case 'solo-go': immersive(); G.me = 0; G.frozen = NEUTRAL; load(levels[lvIndex].json); if (startSec) { G.sim.jumpTo(startSec); V.init(); } session(null); play(); break;
    case 'host-go': { immersive(); let c = store.get('room', null); if (!/^[A-Z2-9]{5}$/.test(c || '')) store.set('room', c = newCode()); show('wait', c); connect(true, c); break; }
    case 'join-go': { const c = $('#code').value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.length !== 5) { $('#code').focus(); break; } immersive(); store.set('join', c); show('joining', c); connect(false, c); break; }
    case 'share': { const url = location.origin + location.pathname + '#raum=' + G.net.code, d = { title: 'Zwielicht', text: 'Komm in meinen Raum ' + G.net.code, url }; try { if (navigator.share) await navigator.share(d); else { await navigator.clipboard.writeText(url); el.textContent = 'Link kopiert'; } } catch { /* abgebrochen */ } break; }
    case 'leave': leave(); break; case 'go': immersive(); hide(); break; case 'pause': windowed(); show('pause'); G.paused = true; break; case 'chap': show('chap'); break; case 'mute': snd.mute(snd.on); store.set('mute', !snd.on); show('pause'); break;
    case 'reset': immersive(); G.resetT = 60; hide(); break; case 'jump': immersive(); G.sim.jumpTo(i); V.init(); snapshotSound(); if (G.ses.send) G.ses.sync(); G.sec = -1; G.doneShown = false; G.doneF = undefined; hide(); break;
  }
}
menu.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) act(b.dataset.a, b); });
$('#bPause').onclick = () => act('pause');
const swap = () => { if (G.mode !== 'play' || G.ses.send) return; const v = input.read(), b = v >> 10 & BTN.GRAB, y = v >> 5 & 31, pose = b || (G.sim.P[G.me].pose || G.sim.P[G.me].use ? BTN.GRAB : 0); const next = 8 | (y < 4 ? y : 8) << 5 | pose << 10; G.me = 1 - G.me; G.frozen = next; G.ses.me = G.me; };
$('#bSwap').onclick = swap; addEventListener('keydown', e => { if (e.code === 'Tab') { e.preventDefault(); swap(); } if (e.code === 'Escape' && G.mode === 'play') G.paused ? hide() : act('pause'); });
addEventListener('resize', () => { fit(); R.dirty = true; }); // Größe erst beim nächsten Bild ändern, sonst blitzt es

(async () => {
  if (window.ZW_LEVELS) levels = window.ZW_LEVELS; else { levels = await (await fetch('levels/index.json')).json(); for (const l of levels) l.json = await (await fetch('levels/' + l.file)).json(); }
  load(levels[0].json); requestAnimationFrame(loop);
  const m = /raum=([A-Za-z0-9]{5})/.exec(location.hash); if (m && !PREVIEW) { store.set('join', m[1].toUpperCase()); show('join'); } else show('home');
  if (!PREVIEW && 'serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})().catch(e => { menu.innerHTML = '<div><h2>Das Spiel konnte nicht laden</h2><p>' + esc(e.message) + '</p></div>'; game.classList.add('menu'); });
