# Zwielicht

Koop-Spiel für zwei Handys im Browser. Kein Build-Schritt: Dateien ändern, hochladen, fertig.

## Aufbau
| Datei | Inhalt |
|---|---|
| `src/tuning.js` | alle Werte fürs Spielgefühl (Sprunghöhe, Tempo, Kräfte) und die Versionsnummer |
| `src/physics.js` | Physik-Kern |
| `src/sim.js` | Spielregeln, Figurensteuerung, Objekte |
| `src/level.js`, `levels/` | Level-Format und Level, Anleitung in `docs/LEVELS.md` |
| `src/session.js`, `src/net.js` | Gleichlauf beider Handys, Verbindung |
| `src/render.js`, `src/character.js`, `src/audio.js` | Bild, Figuren, Ton |
| `src/main.js`, `src/input.js` | Menü, Ablauf, Touch und Tastatur |

## Regeln beim Ändern
1. In `sim.js`, `physics.js`, `level.js` niemals `Math.random`, `Math.sin/cos/pow`, `Date` oder Bildzeiten verwenden. Beide Handys rechnen dieselbe Welt getrennt und müssen exakt gleich rechnen.
2. Jeder Wert, der das Spiel beeinflusst und sich ändert, gehört in `PF` (Figur) oder `e.s` (Objekt), sonst geht er beim Zurückspulen verloren.
3. Bei jeder Änderung an Regeln oder Tuning `VERSION` in `src/tuning.js` erhöhen. Handys mit verschiedenen Versionen verbinden sich nicht.
4. Vor dem Hochladen testen:

```
node tests/play.js          # zwei Bots spielen alle Abschnitte durch
node tests/determinism.js   # Zurückspulen ändert nichts
node tests/netcode.js       # Gleichlauf bei schlechtem Netz
node tests/two-phones.mjs   # zwei echte Browser (braucht Playwright)
```

## Stand
Version 0.3.0: Grundsystem und Probelevel „Das Lichtwerk“. Offen: Levelauswahl, Level-Editor, eigene TURN-Zugangsdaten falls Mobilfunk-Verbindungen scheitern.
