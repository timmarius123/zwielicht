# Level bauen

Ein Level ist eine JSON-Datei in `levels/`. Neues Level: Datei anlegen und in `levels/index.json` eintragen. (Eine Levelauswahl im Menü fehlt noch, bisher startet immer der erste Eintrag.)

Ein Level besteht aus **Abschnitten** (`sections`), die automatisch aneinandergehängt werden. Alle Koordinaten gelten nur innerhalb des Abschnitts: Einheit Meter, `x` nach rechts, `y` nach **oben**, Start links bei `[0,0]`. Abschnitte lassen sich so umsortieren, löschen oder in andere Level kopieren.

| Feld | Bedeutung |
|---|---|
| `id`, `name` | Kennung und angezeigter Name |
| `len`, `rise` | Länge und Höhenunterschied bis zum nächsten Abschnitt |
| `mood` | `morgen`, `garten`, `schlucht`, `wasser`, `wind`, `abend`, `nacht` |
| `zoom` | sichtbare Höhe in Metern (8–10) |
| `ground` | Bodenlinien von links nach rechts, Lücken sind Abgründe. Punkt `[x,y,1]` = weiche Kurve |
| `solid` | freie Felsen und Plattformen als geschlossene Vielecke |
| `oneway` | Stege `[x1,y1,x2,y2]`, von unten durchspringbar |
| `obj` | Objekte (siehe unten); `x` = Mitte, `y` = Unterkante |
| `deco` | `baum`, `halle`, `turm`, `schild`, `leuchtturm`, `seilbahn` |
| `kill` | Absturzhöhe, Standard `-9` |

## Maße, auf die man sich verlassen kann
- Figur: 1,2 m hoch, geduckt 0,6 m
- Allein erreichbare Kante: bis 2,4 m · vom Kopf des anderen: 3,6 m · mit Räuberleiter: bis 4,3 m
- Sprungweite: bis 2,8 m, mit Hochziehen etwa 3,6 m
- Hand reichen von oben: bis 4 m Höhenunterschied, wenn der andere springt
- Kiste `m` 1,5 schiebt einer, ab `m` 5 braucht es zwei, ab etwa 6 geht es gar nicht

## Signale
Schalter schreiben ein Signal (`out`), Maschinen lesen es (`in`). Verknüpfen: `a&b` (beide), `a|b` (eins davon), `!a` (nicht).

| Schreibt | Felder |
|---|---|
| `plate` Druckplatte | `w`, `need` (Gewicht, Figur = 1), `latch` 1 = bleibt an |
| `lever` Hebel | `once` 1 = nur einmal |
| `crank` Kurbel | `time` Sekunden bis voll, `back` Rücklauf, `keep` 1 = bleibt, `in` = Sperre |
| `socket` Fassung | `takes`: `zahnrad` oder `akku` |
| `zone` | `w`, `h`, `n` Personen |
| `latch` Merker | `in`, `out`: bleibt an, sobald `in` einmal voll war |

| Liest | Felder |
|---|---|
| `mover` Tor, Lift, Brücke | `w`, `h`, `to` [dx,dy], `speed`, `look`: `tor`, `lift`, `floss`, `steg` |
| `water` | `w`, `lo`, `hi`, `speed` |
| `wind` | `w`, `h`, `v` Steiggeschwindigkeit |
| `lamp`, `wire` (`pts`), `gear` | Anzeige |
| `goal` | `w`; beide müssen darin stehen |

Weitere: `crate` (`w`,`h`,`m`,`look`: `schwer`, `gewicht`, `floss`), `item` (`kind`), `ball` (`r`,`m`, noch ohne Grafik), `seesaw` (`w`,`lim`), `pulley` (`dx`,`travel`,`m` [links,rechts]), `rope` (`len`), `vine` (`h`), `bounce` (`v`), `hazard` (`w`,`h`).
