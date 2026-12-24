# Entwicklung
`make help` zeigt alle Befehle.

- **Playwright** startet nur ohne Bash-Sandbox. Die Browser (Chromium, WebKit) sind installiert. In parallelen Worktrees je einen eigenen Port setzen: `RONJA_PORT=4181 npm run e2e`. Die veröffentlichte Seite prüft `RONJA_URL=https://… npm run e2e`: ohne Bau und ohne eigenen Server, mit den Menüs, allen Levels, dem Weggehen nach dem Ziel, der CSP, den Aussetzern beim Laden, der Ladegrösse und der Leistung; was nur den lokalen Stand prüft, wird als übersprungen genannt. Nicht `npx playwright test` nehmen, sonst läuft die Leistungsprüfung neben den anderen Tests und misst deren Last.
- **Blender** startet nur ohne Bash-Sandbox, immer über `grafik/blender.sh <skript>`. Eine Sperre lässt über alle Worktrees höchstens einen Lauf gleichzeitig zu, weitere warten.
- **Testzugang:** Mit `?test` in der Adresse gibt es `window.__ronja` (Vertrag `TestApi` in `src/shared/types.ts`).
- **Massstab:** 2 Bildpixel = 1 Weltpixel, Standlinie 16 Bildpixel über dem unteren Bildrand. Einzelheiten in `src/shared/types.ts`.

## Architektur
Gliederung nach arc42, nur mit den Kapiteln, die etwas aussagen. Die Wahl der Technik begründet [ADR 0001](adr/0001-techstack.md).

### Randbedingungen
- Rein statisch auf GitHub Pages unter `/ronja-jr/`, darum sind alle Pfade relativ.
- Kein Server, keine Anfragen an Dritte; Spielstand im `localStorage`.
- iOS Safari ab 17 und Chrome für Android.

### Bausteine
```mermaid
flowchart LR
  ui["src/ui: Menüs und Ablauf"] --> game["src/game: Darstellung mit Phaser"]
  ui --> audio["src/audio: Ton"]
  ui --> gemeinsam["src/gemeinsam: Startbildschirm-Anleitung und Spielende"]
  ui --> shared["src/shared: Verträge und Punkte"]
  game --> sim["src/sim: Regeln und Physik"]
  game --> levels["src/levels: Levels"]
  sim --> shared
  grafik["grafik: Blender-Skripte"] --> assets["public/assets"]
  assets --> game
  assets --> ui
```
`src/sim/`, `src/shared/` und `src/levels/` kennen weder Browser noch Uhr noch Zufall; einzige Ausnahme ist `src/shared/lader.ts`, der Menüs und Spiel die Grafik holt. Darum spielt der Bot (`src/sim/bot.ts`) in den Tests genau das Spiel, das auch auf dem Handy läuft. Menüs und Spiel reden nur über den Vertrag in `src/game/vertrag.ts`; Phaser wird erst nach dem Titelbild geladen.

`src/gemeinsam/` ist in ronja-td Byte für Byte gleich und bringt Texte und Stile selbst mit. Geändert wird nur hier, dann kopiert `make gemeinsam NACH=<Ordner>` den Baustein hinüber. Warum kopiert statt als Paket: [Entscheide](entscheide.md#gemeinsamer-baustein-mit-ronja-td).

## Tests
| Befehl | Prüft |
|---|---|
| `make test` | Simulation, Levels (vom Bot fehlerfrei zu schaffen), Punkte, Speicher, Ton, Werkzeuge |
| `make lint` | Typen, ESLint, Formatierung |
| `make e2e` | gebautes Spiel in Chromium und WebKit: Menüs, Darstellung, Offline-Betrieb, Grössenbudget, danach allein die Leistung |
| `make schau` | nichts von selbst: Bildschirmfotos aller Menüs und Levelabschnitte in drei Grössen, als Kontaktbögen zum Durchsehen |
| `node tools/pages-check.mjs dist` | nur relative Pfade, keine Fotos oder Bild-Metadaten, höchstens 15 MB |

Die Browser-Tests sperren den Service Worker, damit er nicht an `page.route` vorbeiliefert; nur `tests/e2e/offline.spec.ts` lässt ihn zu. Dort heisst «offline», dass der eigene Testserver abgeschaltet wird: Das wirkt in beiden Browsern gleich.

Die Leistungsprüfung (`tests/e2e/leistung.spec.ts`, nur Chromium) bremst den Prozessor vierfach und verlangt an der dichtesten Stelle der Levels 3 und 5 im 95. Perzentil unter 8 ms Rechenzeit je Bild; dazu darf der Speicher nicht wachsen. `npm run e2e` führt sie nach den übrigen Tests allein aus. Einzeln: `npm run e2e -- leistung.spec.ts --workers 1`.

`make schau` legt die Bilder nach `test-results/schau` (anders mit `ORDNER=…`). `FILTER` wählt aus, z. B. `make schau FILTER="level3 844"`; die Bildfolgen der Bewegungen gibt es nur mit `FILTER=bewegung`, das Testlevel mit allen Elementen des Ausbaus (`tests/fixtures/ausbau.ts`) nur mit `FILTER=ausbau`.

## Offline-Prinzip
- Beim Build trägt `tools/offline-plugin.ts` jede Datei aus `dist/` mit Inhalts-Hash in `public/sw.js` ein. Die Version ist der Hash dieser Liste und des Service Workers.
- Im Entwicklungsserver gibt es keinen Service Worker. Im Build meldet `src/main.ts` ihn kurz nach dem Laden an; er holt dann im Hintergrund das ganze Spiel.
- Jede Version hat einen eigenen Cache. Unveränderte Dateien kommen aus dem vorherigen, nur Geändertes aus dem Netz. Passt eine Datei auch nach Wiederholungen nicht zu ihrem Hash, bleibt die bisherige Version. Fehlt später eine Datei im Cache, wird sie nachgeholt. Fehler im Cache verhindern nie eine Antwort.
- Eine neue Version gilt ab dem nächsten Laden. Offene Seiten behalten ihre Dateien und werden nie von selbst neu geladen.
- Gelöscht werden nur Caches mit dem Präfix `ronja-jr-offline-`, denn andere Projekte teilen sich die Domain. Dazu kommen Einträge der ersten Fassung (`ronja-offline-`), aber nur die unter der eigenen Adresse.

## Sicherheitsregel für Inhalte (CSP)
`tools/csp-plugin.ts` schreibt beim Bauen eine Content-Security-Policy als Meta-Tag ins `index.html`: nur eigene Dateien, keine eingebetteten Skripte. Der Entwicklungsserver läuft ohne. Stile setzt der Code deshalb über `style.cssText`, nie als HTML-Attribut. `tests/e2e/csp.spec.ts` prüft ein ganzes Level in beiden Browsern.

## Veröffentlichung
`npm run build`, dann `node tools/pages-check.mjs dist` und `make e2e`. Ein Push auf `main` veröffentlicht das Spiel auf GitHub Pages. Wer das Spiel schon hat, sieht die neue Version nach dem zweiten Öffnen: Beim ersten wird sie im Hintergrund geholt.
