# Beobachtungen
Befunde ohne eigenes Issue. Je Eintrag: Datum, Fundort, Beobachtung, Ursprung, Einschätzung. Erledigtes wird gelöscht.

- 2026-12-22 · `src/ui/style.css` (Levelkarte) · Neben einer Notch rücken Haus und Berge nach innen und verdecken die äussersten Pfoten teilweise. · Re-Review · kosmetisch
- 2026-12-22 · `src/ui/style.css` (Levelkarte) · Auf Tablets im Format 4:3 ist die Karte sichtbar gedehnt, Orte und Weg passen trotzdem. · Re-Review · kosmetisch
- 2026-12-22 · `playwright.config.ts` · `npx playwright test` prüft den vorhandenen Bau in `dist/`. Nach Änderungen zuerst `npm run build`, oder `npm run e2e` benutzen, das selbst baut. · Schlussrunde · beachten
- 2026-12-24 · `src/levels/level5.ts` (Wand bei Spalte 592) · Mit Rettungsblase und ganz ohne Tipp federt Ronja dort endlos; jeder Tipp befreit sie. · Schlussprüfung Ausbau · kein Festsitzen, aber ein Kind könnte ratlos sein. Idee: Hinweis aus `src/game/stau.ts` auch nach mehreren Rettungen am selben Ort
- 2026-12-24 · `tests/levels/pruefung.ts:205` · Die Abschnittstests spielen bis ins Ziel statt nur bis zum nächsten Menschen, das macht rund 30 % der Testzeit aus. · Schlussprüfung Ausbau · nur Laufzeit; lohnt sich, wenn die Tests zu lange dauern
- 2026-12-24 · `tests/levels/` · Doppelte Hilfen: `hoheFlaechen` und `spielraum` in `segelwege.ts` und `level4-hilfen.ts`, `einTipp` in `level4-pflicht.test.ts` und `level5-pflicht.test.ts`, `LANGE` mehrfach. · Schlussprüfung Ausbau · Aufräumen, beim nächsten Eingriff in diese Tests zusammenlegen
- 2026-12-24 · `tests/e2e/offline.spec.ts` · Beim Update von der ersten Fassung fehlt der Fall «ein Tab lädt neu, der andere bleibt alt offen». Zuerst muss `mitNeuemLevelPaket` geänderte Pakete umbenennen wie ein echter Bau. · Nachprüfung Ausbau · Verhalten von Hand in beiden Browsern belegt, nur der Test fehlt
