# Entscheide während der Umsetzung
Je Zeile ein offenes Detail, im Sinn der Spezifikation entschieden.

- Positionen aller Objekte und von Ronja meinen die Mitte der Unterkante; die Grafik zeichnet alles mit 2 Bildpixeln je Weltpixel.
- Das Level (528 px hoch) liegt am unteren Bildrand, die restlichen 12 px sind Himmel.
- Bodenbilder sind 4 Kacheln breit (384 × 96), damit sich die Zeichnung nicht bei jeder Kachel wiederholt; dazu optionale Randbilder für Klippen.
- `?test` in der Adresse schaltet den Testzugang ein, auch auf der veröffentlichten Seite. Sonst liesse sie sich nicht durch den Bot prüfen.
- Ein neues Profil beginnt mit dem Tutorial; wer es überspringt, bekommt Level 1 frei.
- Spitzname: Buchstaben, Ziffern, Leerzeichen und `. _ ' ’ -`, mindestens ein Buchstabe oder eine Ziffer. «Vergeben» ignoriert Gross-/Kleinschreibung, Mehrfach-Leerzeichen und ss/ß.
- Gesamtwertung bei Gleichstand: Wer sein letztes zählendes Resultat früher erreicht hat, liegt vorn.
- Scheitert das Teilen-Menü anders als durch Abbruch, wird der Text samt Link kopiert.
- Grössengrenze 15 MB = 15 000 000 Bytes.
- Musik: sechs Tonarten bei 104 bis 144 Schlägen pro Minute, höchstens 5 von 8 Stimmen. Im Hintergrund und bei stummgeschaltetem Handy bleibt es still.

## Simulation
- Die Kante ist der erste Tick ohne Boden; danach gelten 6 Ticks Nachsicht. Eis zählt nur, wenn Ronja ausschliesslich auf Eis steht.
- Wasser zählt erst ab 16 px Eintauchtiefe, sonst gäbe es am Ufer keine Nachsicht.
- Kurz losgelassene Sprünge werden gekappt, sobald 48 px erreicht sind; der kleinste Sprung ist dadurch rund 73 px hoch.
- Abprall von Gerät oder Sofa gibt die Pirouette wieder frei. Eine Landung beendet sie.
- «Von oben» gilt im Fallen auch bis 20 px unter der Oberkante; ein k.o. geht einem Treffer im selben Tick vor. Der offene Geschirrspüler geht von oben auf dem Gerät k.o., nur die Klappe trifft auch von oben.
- Checkpoint und Ziel fangen Ronja in jeder Höhe darüber auf, damit niemand sie überspringt.
- Klappe 12 px hoch, Hitzestoss 48 px hoch, beide am Boden. In der Pirouette schadet Hitze nicht; k.o. geht der Backofen nur bei Berührung des Geräts.
- Geräte und Plattformen laufen erst ab 1200 px vor und bis 480 px hinter Ronja. So trifft man sie bei gleichem Spiel immer im gleichen Takt an.
- Startphasen: Geschirrspüler 60 Ticks zu, Backofen 55 ruhig, Waschmaschine 60 ruhig.
- Der Tumbler hält vor Lücken und Wänden an.
- Durch das Sofa kann man von der Seite hindurchlaufen.
- Nach Sturz und «Nochmal!» 90 Ticks unverwundbar; nach dem Schmusen immer 45, bei einem Gerät näher als 320 px 90 Ticks.
- Während des Schmusens stehen alle Objekte still.
- Nach einem Sturz kommen Hinweise hinter dem Checkpoint nochmals. Ein wartender Hinweis in der Luft gibt die Pirouette frei.
- Vor einer Wand und beim Warten am Boden zeigt Ronja `sitz`; nach einem Treffer 20 Ticks `treffer`.
- Links und rechts ausserhalb des Levels steht eine Wand.

## Darstellung und Eingabe
- Ein Tipp rechnet sofort einen Tick und borgt sich dessen Zeit; das Tempo bleibt gleich.
- Zwei Finger zwischen zwei Ticks ergeben zwei Tipps in zwei Ticks.
- Zusätzliche Tasten: Pfeil hoch springt, Escape und P pausieren.
- Nach einem Sturz hält die Darstellung die Simulation rund 0.35 s an, bis sich die Blende um Ronja schliesst. Tipps in dieser Zeit verfallen, die Laufzeit zählt nicht weiter.
- k.o. hält das Bild 50 ms an, ein Treffer 70 ms; ein Tipp beendet das sofort.
- `onFinish` kommt 1.5 s nach dem Schmusen, `onEmpty` 1 s nach dem letzten Herz.
- `resume()` im Hochformat bleibt in Pause und meldet nochmals `hochformat`.
- In Pause und nach dem Resultat ruht die Zeichenschleife (Akku).
- Höher als 16:9 (Tablet): mehr Himmel und mehr Untergrund. Breiter als 1200: Welt läuft weiter, seitlich abgedunkelt.
- Unter etwa 48 Bildern/s wird in zwei Stufen gröber gezeichnet; bringt es nichts, geht es zurück. Im Testmodus aus.
- Blinken nur nach Treffer oder Sturz, nach dem Schmusen ein sanftes Leuchten.
- Warnschild mit Ausrufezeichen über Waschmaschine, Geschirrspüler, Backofen und erwachendem Tumbler, dazu Rütteln oder Aufblähen.
- Der Tumbler rollt auf seinen Rädern und dreht sich nicht als Ganzes, passend zur Grafik aus Task 7.
- Die Kuscheldecke liegt in Level 5 links neben dem Ziel und fliegt auf den Schoss.
- Etwas Wetter je Ort (Laub, Schnee, Glitzer), aus bei `prefers-reduced-motion`.
- `rand_links`/`rand_rechts` nur an der obersten Bodenkachel, darunter ein gezeichneter Schatten mit Kontur.
- Effektzeichen (Staub, Sterne, Finger, Sprechblase) entstehen im Browser in `zeichen.ts`, nicht als Dateien in `public/assets/`.
- Die Schrift im Spiel folgt der CSS-Schrift des Elternelements, damit sie zu den Menüs passt.

## Menüs
- Beim Tutorial-Resultat gibt es weder Punkte noch Teilen; «Weiter» führt zur Levelauswahl, sonst direkt ins nächste Level.
- Nach Level 5 kommt das Schlussbild vor dem Resultat, jedes Mal, damit es niemand verpasst.
- Die Namensfrage kommt beim ersten Knopf, der das Resultat verlässt (Weiter, Nochmal, Bestenliste, Levelauswahl), einmal pro Sitzung. Später geht es über die Bestenliste oder den Spielerknopf. Punkte und Sterne sind da schon gespeichert.
- Zurück-Taste: Spiel → Pause → Levelauswahl → Titel → Seite verlassen. Escape tut dasselbe, verlässt die Seite aber nicht und spielt aus der Pause weiter.
- Neu erscheinende Resultat-, Schluss- und Nochmal-Schirme nehmen 0.6 s keine Tipps an, damit der letzte Sprungtipp keinen Knopf trifft.
- Der Gasthund erscheint auf der Karte erst, wenn sein Level geschafft ist; Ronja sitzt beim nächsten offenen Level.
- In den Menüs läuft die Musik «haus», in der Pause ist es still.
- Homescreen-Tipp schon beim ersten Start, wegklickbar (Schlüssel `ronja-tipp`): Auf dem iPhone hat die Homescreen-Fassung einen eigenen Spielstand.
- Systemschrift, Logo als eigene Zeichnung.
