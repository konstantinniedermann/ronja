# Stand der Umsetzung
Umgesetzt und veröffentlicht. Ein Push auf `main` prüft, baut und veröffentlicht.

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
| 10 Veröffentlichen | fertig: https://konstantinniedermann.github.io/ronja-jr/ |

**Nächster Schritt:** auf echten Handys ausprobieren, siehe letzte Zeile der Nachweise.

## Nachweise zu Spec §12
| Punkt | Nachweis |
|---|---|
| Orte, Geschichte, Menüs, Ton, Bestenliste vollständig | E2E `komplett`, `menue`, `spiel`; Suche nach TODO und Platzhaltern ohne Fund, Ersatzgrafik gibt es nur im Entwicklungsserver |
| Ronja erkennbar, Animationen ohne Sprünge | Vergleich Standbild gegen drei Fotos; Bildfolgen aus `node tools/schau.mjs <ordner> bewegung` Bild für Bild angesehen |
| Übergänge, Ladeanzeige, Rückmeldung, Feier | Bildfolgen Ziel, Umarmung, Finale; zwei Durchgänge «Blick von aussen» ohne Vorwissen, Befunde behoben |
| Bot beendet alle Levels, Tests, Lint, Build | `npm test` 447, `npm run e2e` Chromium und WebKit, Leistung 3, `pages-check` 8.37 MB |
| Jeder Bildschirm und Levelabschnitt angesehen | `node tools/schau.mjs <ordner>`: 300 Bilder in 667×375, 844×390, 915×412, mit Notch und im Hochformat |
| Veröffentlichte Seite durchgespielt | `RONJA_URL=https://konstantinniedermann.github.io/ronja-jr/ npm run e2e`: alle sechs Levels in Chromium und WebKit; dazu Level 1 mit Tipps, Bestwert nach dem Neuladen, Start ohne Netz, keine fremden Anfragen, keine Konsolenfehler |
| Nur auf dem echten Handy prüfbar | Bildrate, Ton (auch nach einem Anruf), Tippgefühl, Tastatur bei der Namensfrage, Installation auf dem Startbildschirm |
