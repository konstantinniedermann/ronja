# Stand der Umsetzung
Arbeitsweise: Orchestrator auf `main` (nur lokal, Push erst in Task 10), Subagenten in Worktrees unter `.claude/worktrees/`.
Protokoll mit Commits und Reviews: `.superpowers/sdd/plan/progress.md` (nicht in Git).

| Task | Stand |
|---|---|
| 0 Gerüst | fertig |
| 1 Simulation | fertig |
| 2 Levels und Bot | fertig |
| 3 Bestenliste, Pages | fertig |
| 4 Darstellung | fertig |
| 5 Menüs | fertig |
| 6 Ronja | fertig |
| 7 Welt | fertig |
| 8 Ton | fertig |
| 9 Zusammenbau | fertig |
| 10 Veröffentlichen | offen |

**Nächster Schritt:** Task 10, veröffentlichen und die veröffentlichte Seite durchspielen.

## Nachweise zu Spec §12
| Punkt | Nachweis |
|---|---|
| Orte, Geschichte, Menüs, Ton, Bestenliste vollständig | E2E `komplett`, `menue`, `spiel`; Suche nach TODO und Platzhaltern ohne Fund, Ersatzgrafik gibt es nur im Entwicklungsserver |
| Ronja erkennbar, Animationen ohne Sprünge | Vergleich Standbild gegen drei Fotos; Bildfolgen aus `node tools/schau.mjs <ordner> bewegung` Bild für Bild angesehen |
| Übergänge, Ladeanzeige, Rückmeldung, Feier | Bildfolgen Ziel, Umarmung, Finale; zwei Durchgänge «Blick von aussen» ohne Vorwissen, Befunde behoben |
| Bot beendet alle Levels, Tests, Lint, Build | `npm test` 447, `npm run e2e` Chromium und WebKit, Leistung 3, `pages-check` 8.37 MB |
| Jeder Bildschirm und Levelabschnitt angesehen | `node tools/schau.mjs <ordner>`: 300 Bilder in 667×375, 844×390, 915×412, mit Notch und im Hochformat |
| Veröffentlichte Seite durchgespielt | offen bis Task 10 |
| Nur auf dem echten Handy prüfbar | Bildrate, Ton (auch nach einem Anruf), Tippgefühl, Tastatur bei der Namensfrage, Installation auf dem Startbildschirm |
