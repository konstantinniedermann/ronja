# Ronja J&R – Jump'n'Run
Handyspiel im Browser. Spezifikation: `docs/spec.md`, Umsetzungsplan: `docs/plan.md`. Beide liegen bewusst im Repo.

## Regeln
- `src/sim/` bleibt frei von Phaser, DOM, `Date` und `Math.random`: Spiel, Bot und Tests benutzen denselben Code.
- Punkte rechnet nur `src/shared/score.ts`.
- Dateien aus `fotos/` nie committen, ausliefern oder hochladen.
- Grafik entsteht ausschliesslich aus Skripten in `grafik/`; erzeugte Dateien in `public/assets/` nie von Hand ändern.
- Alle Texte im Spiel auf Hochdeutsch mit «ss», gesammelt in `src/ui/texte.ts`; nur der Baustein `src/gemeinsam/` hat seine eigenen in `texte.ts`.
- `src/gemeinsam/` ist in ronja-jr und ronja-td gleich: nur hier ändern, danach `make gemeinsam NACH=<Ordner von ronja-td>`.
- Das Repo ist öffentlich: keine Adresse, kein Link zum Hausmodell, keine privaten Angaben. Ein Push auf `main` veröffentlicht.

## Befehle
`make help` zeigt alle Befehle.

## Context-Scopes
| Aufgabe | Pfade |
|---|---|
| Spielgefühl, Physik, Gegner | `src/sim/`, `tests/sim/` |
| Levels | `src/levels/`, `tests/levels/` |
| Darstellung | `src/game/`, `public/assets/manifest.json` |
| Menüs, Texte | `src/ui/` |
| Startbildschirm-Anleitung, Spielende | `src/gemeinsam/`, `tests/gemeinsam/`, `tools/gemeinsam.mjs` |
| Bestenliste | `src/ui/{storage,bestenliste,teilen}.ts`, `src/shared/score.ts` |
| Grafik | `grafik/`, `docs/referenz/` |
