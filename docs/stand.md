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
| Ausbau «Ronja lernt dazu» (Spec §13) | fertig: fünf neu gebaute Levels, Fähigkeiten, Rettungsblase, Kissen, Kapitelbilder, zwei Tonschalter |
| Gemeinsamer Baustein: Startbildschirm-Anleitung, «Das Spiel ist zu Ende» | fertig und veröffentlicht, hier und in ronja-td |

**Nächster Schritt:** auf echten Handys ausprobieren, siehe letzte Zeile der Nachweise.

## Nachweise zu Spec §12
| Punkt | Nachweis |
|---|---|
| Orte, Geschichte, Menüs, Ton, Bestenliste vollständig | E2E `komplett`, `menue`, `spiel`; Suche nach TODO und Platzhaltern ohne Fund, Ersatzgrafik gibt es nur im Entwicklungsserver |
| Ronja erkennbar, Animationen ohne Sprünge | Vergleich Standbild gegen drei Fotos; Bildfolgen aus `node tools/schau.mjs <ordner> bewegung` Bild für Bild angesehen |
| Übergänge, Ladeanzeige, Rückmeldung, Feier | Bildfolgen Ziel, Umarmung, Finale; zwei Durchgänge «Blick von aussen» ohne Vorwissen, Befunde behoben |
| Bot beendet alle Levels, Tests, Lint, Build | `npm test`: 1019 Tests, 1 übersprungen («Pflichtweg ohne Fähigkeiten» im Tutorial, wo es noch keine gibt); `npm run e2e`: Chromium 166, WebKit 165 und 1 übersprungen (volle Speichergrenze, nur in Chromium prüfbar); `pages-check` 9.22 MB |
| Unter 8 ms je Bild bei vierfach gebremstem Prozessor | auf der veröffentlichten Seite 95 % der Bilder unter 3.6 bis 5.3 ms, Median 1.6 bis 2.5 ms. Auf dem ausgelasteten Rechner einmal bis 8.6 ms, zwei Wiederholungen bis 7.4 ms. Speicher wächst über Level 5 nicht |
| Update von der ersten Fassung | E2E `offline` mit dem damaligen Service Worker: Offene Seiten spielen zu Ende, danach läuft die neue Fassung, Spielstand bleibt |
| Schwierigkeit | künstlicher Spieler mit Streuung: steigt von Level 1 bis 5, ausser dass Level 3 im Modell etwas schwerer ist als Level 4. Von Kindern noch nicht gespielt |
| Jeder Bildschirm und Levelabschnitt angesehen | `node tools/schau.mjs <ordner>` in 667×375, 844×390, 915×412, mit Notch und im Hochformat |
| Veröffentlichte Seite durchgespielt | `RONJA_URL=https://konstantinniedermann.github.io/ronja-jr/ npm run e2e` nach dem Ausbau: Chromium und WebKit je 120 grün, 46 übersprungen (prüfen nur den lokalen Stand), Leistung 5 grün |
| Nur auf dem echten Handy prüfbar | Bildrate, Ton (auch nach einem Anruf), Tippgefühl, Tastatur bei der Namensfrage, Anleitung und Installation auf dem Startbildschirm (iPhone und Android), Vorleser |
