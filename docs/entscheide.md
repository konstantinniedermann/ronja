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
