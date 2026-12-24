# Ronja J&R – Spezifikation
Stand 2026-12-22. «Vorgabe» stammt vom Auftraggeber, alles andere ist Entscheid des Planers.

## 1. Ziel
**Vorgabe:** Jump'n'Run mit der Hündin Ronja, für Kinder und Erwachsene, spielbar auf einem normalen Handy, einfache Steuerung. Tutorial plus 5 Levels mit steigender Schwierigkeit, Leaderboard. Familie und Freunde spielen per Link. Ronja und die Welt entstehen als 3D-Modelle in Blender im Comicstil. Nach der Umsetzungs-Session ist das Spiel fix fertig und online, kein Prototyp.

**Erfolg:** Ein Kind schafft Tutorial und Level 1 ohne Erklärung. Erwachsene wollen in Level 5 und bei den Bonuszielen nochmals ran. Wer Ronja kennt, erkennt sie sofort.

**Nicht-Ziele:** App Store, Mehrspieler, Endgegner, Level-Editor, Käufe, Werbung, Tracking, Benutzerkonten.
**Wäre ein Misserfolg:** Ronja sieht aus wie irgendein Hund. Tippen fühlt sich verzögert an. Kinder bleiben hängen.

## 2. Geschichte
Ronja liegt auf dem Sofa und schaut aus dem Fenster. Da machen sich Waschmaschine, Tumbler, Geschirrspüler und Backofen mit ihrer Kuscheldecke davon. Ronja hinterher! Im letzten Level bekommt sie die Decke zurück. Erzählt wird mit 3 Bildern am Anfang, 1 Kapitelbild vor jedem der Levels 1 bis 5 (§13) und 1 am Schluss, je höchstens zwei kurze Sätze, überspringbar.

## 3. Steuerung und Bewegung
**Vorgabe:** Querformat. Ronja läuft von selbst, Tippen = Springen, länger halten = höher.
- Der ganze Bildschirm ist die Taste. Am Computer: Leertaste oder Mausklick.
- **Pirouette:** Zweites Tippen in der Luft. Ronja stellt sich auf die Hinterbeine und dreht sich: Zusatzhüpfer, langsamerer Fall, Geräte gehen k.o. Einmal pro Sprung. Früh ausgelöst trägt sie höher (rund 236 statt 147 px), das ist die Technik für Könner. Pflichtwege kommen ohne aus, ausser an der Lehrstelle im Tutorial.
- Ein Tipp bis 6 Ticks vor der Landung zählt als nächster Sprung, nicht als Pirouette.
- Vor einer Wand bleibt Ronja stehen und kann aus dem Stand hochspringen, immer auf volle Höhe, auch bei kurzem Tipp. Das kostet kein Herz.
- Pause-Knopf oben rechts. Automatische Pause bei App-Wechsel und im Hochformat (Hinweis «Bitte Handy drehen»).

| Wert | Zahl |
|---|---|
| Simulationstakt | 60 Hz fest |
| Kachel / Bildhöhe | 48 px / 540 px, Breite 960 bis 1200 je nach Handy |
| Trefferfläche Ronja | 60 × 44 px |
| Schwerkraft / maximale Fallgeschwindigkeit | 2400 px/s² / 900 px/s |
| Reihenfolge je Tick | Eingabe → Schwerkraft → Bewegung → Berührungen |
| Absprung | −860 px/s; beim Loslassen auf höchstens −350 gekappt. Gilt nur für selbst ausgelöste Sprünge, nie nach Abprall, Sofa oder Pirouette. Mindesthöhe 48 px, auch bei gepuffertem Tipp |
| Pirouette | vy = min(vy, −420), 27 Ticks, Schwerkraft × 0.6 |
| Nachsicht nach Kante / Tipp-Puffer | je 6 Ticks |
| Abprall von Gerät / Sofa | −620 / −1050 px/s |
| Unverwundbar nach Treffer | 90 Ticks |

## 4. Spielelemente
- **Mensch (Checkpoint):** Ronja springt von selbst in die Arme, Herzchen fliegen, +1 Herz (max. 3). Dauer 60 Ticks, zählt nicht zur Zeit.
- **Ziel:** Mensch auf Sofa oder Bank. Ronja springt auf den Schoss und schmust.
- **Knochen:** 10 Punkte. **Kuschelkissen:** 3 pro Level, versteckt oder schwierig, 250 Punkte.
- **Serie:** Mehrere Geräte k.o. ohne Bodenkontakt geben Zusatzpunkte: das 2. +50, das 3. +100, das 4. +150 und so weiter. Hier holen Könner den Vorsprung.
- **Sofa:** Trampolin.
- **Abgrund, Wasser:** −1 Herz, zurück zum letzten Checkpoint. Besiegte Geräte bleiben weg, die übrigen starten neu. Jeder Herzverlust beendet «fehlerfrei».
- **Keine Sackgassen:** Pflichtstufen höchstens 2 Kacheln hoch, tiefere Gruben enden immer im Abgrund.
- **Geräte:** Von oben oder mit Pirouette k.o. (50 Punkte), sonst −1 Herz. Comic-Gesichter, frech statt gruselig.

| Gerät | Verhalten |
|---|---|
| Waschmaschine | hüpft im Schleudergang auf der Stelle, alle 90 Ticks |
| Tumbler | rollt Ronja mit 80 px/s entgegen, sobald sie näher als 672 px ist |
| Geschirrspüler | Klappe 60 Ticks offen, 60 zu; offen ist sie 48 px lang und trifft auch von oben |
| Backofen | Hitzestoss 96 px nach links, 45 Ticks an, 75 aus, 20 Ticks Vorwarnung durch Glühen |

**Kein Herz mehr:** «Nochmal!» am letzten Checkpoint mit 3 Herzen. Gesammeltes bleibt, Herz- und Fehlerfrei-Bonus entfallen.

## 5. Levels
**Vorgabe:** Haus, Garten, dann Vorschlag des Planers. Weil das sechs Orte sind, ist das Haus das Tutorial. Aussehen des Hauses: §8.

| Nr. | Ort | Tempo px/s | Länge Kacheln | Checkpoints | Neu |
|---|---|---|---|---|---|
| 0 | Haus (Tutorial) | 240 | 200 | 2 | Tippen, Halten, Pirouette, Mensch, Waschmaschine |
| 1 | Garten | 260 | 330 | 3 | Lücken, Tumbler, Sofa, Segeln |
| 2 | Wald | 285 | 430 | 4 | Einweg-Plattformen, Geschirrspüler, Aufwind |
| 3 | Bach | 310 | 540 | 5 | Wasser, bewegte Plattformen, Strömung |
| 4 | Dorf | 335 | 660 | 6 | Dächer, Backofen, Gerätekombinationen, Wandsprung |
| 5 | Berge im Schnee | 360 | 820 | 7 | Eis (hier: Absprung-Nachsicht 0), Schneeball, alles kombiniert |

Neues kommt zuerst gefahrlos, dann mit Risiko, dann kombiniert. Level n+1 öffnet sich nach Abschluss von n. Das Tutorial ist überspringbar und erklärt mit kurzen Einblendungen; die erste Lücke wartet, bis getippt wird.

## 6. Punkte und Sterne
`Knochen×10 + Kissen×250 + K.o.×50 + Serie×50 + Herzen×100 + (fehlerfrei ? 500 : 0) + max(0, round((Richtzeit − Zeit) × 20))`
Serie = Summe von (n−1) über das n-te k.o. jeder Serie. Bei Gleichstand liegt das frühere Resultat vorn. Zeiten in Sekunden, Richtzeit = Länge × 48 / Tempo × 1.25. Sterne: 1 Ziel erreicht, 1 fehlerfrei, 1 alle Kissen (über mehrere Läufe gesammelt, §13). Das Tutorial zählt nicht für die Bestenliste.

## 7. Bestenliste auf dem Gerät
**Vorgabe:** GitHub Pages ohne Server, darum keine gemeinsame Online-Bestenliste.
- Mehrere Spielerinnen und Spieler am selben Handy: Spitzname 2 bis 12 Zeichen, Wechsel in der Levelauswahl. Jeder Name hat eigenen Fortschritt.
- Ansichten: Gesamt (Summe der besten Resultate) und je Level, Top 10. Gefragt wird nach dem Namen erst nach dem ersten gewerteten Level.
- **Teilen:** Knopf «Resultat teilen» öffnet das Teilen-Menü des Handys mit Text und Link, sonst wird der Text kopiert. So fordert man Freunde heraus.
- Alles bleibt auf dem Gerät, es wird nichts übertragen.
- Seite mit `<meta name="robots" content="noindex">`.

## 8. Bild und Ton
- **Stil:** Comic mit zwei Helligkeitsstufen und dunkler Kontur, belegt durch `docs/referenz/blender-machbarkeit.png`. Das ist die Technik, nicht das Qualitätsziel: Ronja bekommt einen durchgehenden Körper mit Skelett und ausdrucksvolle Augen.
- **Ronja nach Fotos und Video:** struppiges, halblanges Fell in Creme bis hellem Beige, Stirn und Schnauze fast weiss, Rücken und Pfoten wärmer. **Beide Hängeohren grau mit dunklen Spitzen, das Tier ist symmetrisch** (Vorgabe; wo ein Ohr auf einem Foto bräunlich wirkt, ist es das Licht). Grosse dunkle Augen, schwarze Nase, kleiner Bart, buschige Rute, die sich beim Laufen nach oben einrollt, schlanke Beine, schwarzes Brustgeschirr. Struppigkeit durch gezackte Fellbüschel in der Silhouette, nicht durch Einzelhaare.
- **Im Bach** trägt sie die gelb-schwarze Schwimmweste vom Surf-GIF.
- **Kuscheldecke:** hellblaues Frottiertuch wie auf dem Foto.
- **Familie:** An jedem Ziel sitzt ein Familienmitglied und wedelt, reine Dekoration. Im Schlussbild sitzen alle sieben wie auf dem Familienfoto vor der Efeumauer, Ronja mit dem Edelweiss-Halstuch. Reihenfolge von links: Yuki, Ronja, Gaius, Hera, Ivy, Tschiggi, Ava.

| Hund | Wo | Aussehen |
|---|---|---|
| Ava (Mutter) | Haus | fuchsrot, kurzhaarig, grosse Stehohren, weisser Brustfleck, Ringelrute |
| Hera | Garten | hellbraun, eher kurzes Fell, Kippohren, schwarzes Geschirr |
| Gaius | Wald | gross, creme, lange Beine, grosse Stehohren, oranges Geschirr |
| Yuki | Bach | wie Ronja, aber helle Ohren, Geschirr schwarz-pink, im Bach mit Schwimmweste |
| Tschiggi | Dorf | goldbraun, abstehende Kippohren, dunkelblaues Geschirr |
| Ivy | Berge | klein, creme, beige Kippohren, hellblauer Mantel |

- **Motive je Ort:**

| Ort | Aus dem Material |
|---|---|
| Haus | beiges Sofa am Fenster, dunkelblaue Decke, Schaffell, salbeigrüne Wand, Holzboden |
| Garten | das Haus im Hintergrund, Lattenzaun, knorriger Baum, Kiesweg, Feuerschale, gelber Tennisball. **Mintgrüner Liegestuhl als Trampolin** |
| Wald | Herbstlaub, Moos, Wurzeln, Tannenzapfen |
| Bach | bewaldete Hügel, Ufergebüsch. **Pinkes Surfbrett als bewegte Plattform** |
| Dorf | Steinbrunnen, Efeumauer aus Felsblöcken, Ziegeldächer |
| Berge | Raureif an Bäumen und Gräsern, Felskuppe mit Weitblick |

- **Das Haus** (Grobform nach dem 3D-Modell des Auftraggebers): zwei Vollgeschosse auf Steinsockel, cremefarbene Fassade, grüne Fensterläden. Steiles Walmdach mit dunkelroten Ziegeln, in der Mitte eine breite Lukarne mit Giebel und zwei Fenstern, daneben ein Kamin. Darunter mittig ein dreiseitiger Erker mit Balkon obendrauf, links eine Veranda mit Balkon und Aussentreppe.
- **Privates bleibt draussen:** keine Adresse, kein Grundriss, keine Masse, kein Link zum Modell in Repo oder Spiel. Keine Fotos, Nachbarhäuser, Autoschilder oder echten Personen.
- **Animationen (Bilder):** lauf 12, sprung 4, fall 4, pirouette 12, sitz 12, schmusen 12, treffer 4, fenster 8. 256 × 256 px, transparent.
- **Welten:** je 3 Ebenen mit Tiefenwirkung (2048 × 1024, nahtlos wiederholbar) plus Boden- und Dekoteile.
- **Ton:** Musik und Geräusche im Browser erzeugt, keine fremden Dateien. Zwei Schalter, Musik und Geräusche getrennt; ihr Zustand wird gemerkt.
- Fotos gehen an keinen externen Dienst, für Blender ist das nicht nötig.

## 9. Bildschirme
Titel → Levelauswahl → Spiel → Resultat → Bestenliste. Dazu Pause, Spitzname, Dreh-Hinweis. Auf Handy und Tablet steht im Browser zuerst die Anleitung für den Startbildschirm, nach Level 5 führt «Weiter» auf «Das Spiel ist zu Ende!» (beides §13).
```
┌────────────────────────────────────────────┐
│ ♥♥♥   🦴 12   Kissen ●●○            [ II ] │
│                      o o o                 │
│          o o       ▬▬▬▬▬▬▬                 │
│   Ronja →                     [Tumbler]    │
│▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓    ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓│
└────────────────────────────────────────────┘
```
Symbole sind gerenderte Grafiken, keine Emojis. Tippflächen mindestens 48 CSS-Pixel, Notch wird ausgespart, Gefahr nie nur durch Farbe erkennbar, `prefers-reduced-motion` schaltet Bildwackeln ab.

## 10. Technik und Qualität
- Begründung: `docs/adr/0001-techstack.md`.
- Ziel iOS Safari ab 17 und Chrome Android der letzten zwei Jahre. 60 Bilder/s auf einem Mittelklasse-Handy.
- Titelbild ≤ 4 MB, alles zusammen ≤ 15 MB. Zum Homescreen hinzufügbar, danach offline spielbar.
- iPhone-Safari kennt kein echtes Vollbild und keine Drehsperre. Darum Dreh-Hinweis und Anleitung für den Startbildschirm.
- Rein statisch auf GitHub Pages unter `/ronja-jr/`, darum alle Pfade relativ. Nach dem Laden keine Anfragen an Dritte.
- **Schaffbarkeit bewiesen:** Ein Bot beendet jedes Level fehlerfrei, und jedes Kissen ist erreichbar.

## 11. Freigaben (erteilt am 2026-12-22)
1. **npm:** die Pakete in `package.json`, bereits installiert. Keine weiteren.
2. **Grafikwerkzeuge, isoliert über `uv run --with`:** bpy 5.2.5, pillow.
3. **Ohne Bash-Sandbox:** Skripte aus `grafik/`, Playwright-Tests, `sips` und `videobilder.swift`. Sie stürzen in der Sandbox ab. Alles andere läuft in der Sandbox.
4. **Veröffentlichen ohne Rückfrage:** öffentliches Repo `konstantinniedermann/ronja-jr` anlegen, pushen, GitHub Pages einschalten. Voraussetzung: alle Prüfungen aus §12 sind grün.

## 12. Fertig heisst
Kein Prototyp. Alle Punkte müssen belegt sein:
- Alle 6 Orte, Geschichte, Menüs, Ton und Bestenliste sind vollständig. Keine Platzhalter, keine TODOs, keine toten Knöpfe.
- Ronja ist im Vergleich mit den Fotos erkennbar, alle Animationen laufen ohne Sprünge.
- Übergänge, Ladeanzeige, Rückmeldung auf jeden Tipp, Feier am Ziel. Kein Bildschirm wirkt wie ein Standardformular.
- Bot beendet alle Levels im echten Spiel, in Chromium und WebKit. Tests, Lint und Build grün.
- Jeder Bildschirm und jeder Levelabschnitt wurde als Bild angesehen und für gut befunden.
- Die veröffentlichte Seite wurde nach dem Hochladen selbst durchgespielt, nicht nur der lokale Stand.
- Was sich nur auf einem echten Handy zeigt (Bildrate, Ton, Gefühl beim Tippen), steht offen im Schlussbericht.

## 13. Ausbau: Ronja lernt dazu
**Vorgabe:** Mehr Spieltiefe, Komfort und Geschichte. Die Levels werden mit der Zeit schwerer, bleiben aber kindergerecht und machbar. Sie müssen nicht dichter werden, dürfen aber länger werden. Es bleibt bei einer Taste.

### Fähigkeiten
Welche gelten, steht im Level (`LevelDef.kann`). Der Pflichtweg kommt ohne sie aus; sie öffnen hohe Wege mit mehr Knochen und Kissen.
- **Segeln** (ab Level 1, Hera zeigt es): Nach der Pirouette die Taste halten. Die Ohren tragen Ronja, sie fällt höchstens 110 px/s, zusammen 50 Ticks je Flug. Ein vorgemerkter Sprung geht vor.
- **Wandsprung** (ab Level 4, Tschiggi zeigt ihn): In der Luft an einer Wand rutscht Ronja langsam (höchstens 140 px/s). Ein Tipp stösst sie mit −760 px/s ab und dreht ihre Laufrichtung. Nach der Landung läuft sie wieder nach rechts. Endet die Wand höchstens 2 Kacheln über ihren Füssen, hüpft sie stattdessen gerade hinauf und darüber. Das gilt nur im Lauf nach rechts; links stösst sie sich immer ab. Dieselbe Stelle wirft sie höchstens fünfmal nach links, danach wirkt die Wand wie ohne Wandsprung.

### Ideen je Ort
| Element | Ort | Verhalten |
|---|---|---|
| Aufwind | Wald, Berge | Säule 144 × 288 px. Wer darin segelt, steigt mit bis zu 300 px/s, und die Segelzeit füllt sich auf. Sonst wirkungslos |
| Strömung | Bach | Seichter Boden: mit dem Strom × 1.4, dagegen × 0.7. Das Tempo beim Absprung gilt bis zur Landung |
| Schneeball | Berge | rollt mit dem 0.97-fachen Tempo 240 px hinter Ronja her, 28 Kacheln weit. Holt er sie ein, kostet es ein Herz, und er zerplatzt |

### Hilfe
**Rettungsblase:** Wer im selben Abschnitt zum dritten Mal ein Herz verliert, bekommt bis zum nächsten Menschen eine Blase. Stürze federn mit −1250 px/s zurück nach oben, Treffer kosten kein Herz. Der Lauf zählt dann als «geholfen» (kein Herz- und Fehlerfrei-Bonus). Mit Blase geht jeder Sprung auf volle Höhe, und dieselbe Stelle wirft Ronja höchstens dreimal nach links zurück. So kommt jedes Kind durch.

### Komfort
- Gefundene Kissen bleiben je Spieler gemerkt; der Kissen-Stern zählt alle Läufe zusammen. Schon gefundene erscheinen im Level blass, geben aber weiter Punkte.
- Musik und Geräusche getrennt schaltbar.
- Weil sich die Levels ändern, beginnt die Bestenliste neu. Alte Bestwerte bleiben ungenutzt im Spielstand, Sterne und Freischaltungen gelten weiter.

### Geschichte
Ein Kapitelbild vor dem ersten Start jedes Levels je Spieler. Über «Geschichte» im Titel sind alle gesehenen Bilder wieder zu sehen.

| Level | Bild | Text |
|---|---|---|
| 1 | Hera und Ronja am Zaun, die Geräte klettern mit der Decke hinüber | Im Garten wartet Hera: «Halt die Ohren in den Wind, dann segelst du!» |
| 2 | Gaius und Ronja im Herbstwald, Blätter wirbeln aufwärts, hinten die Geräte | Im Wald kennt Gaius den Aufwind: «Er trägt dich hoch hinaus!» |
| 3 | Yuki hält Ronja die Schwimmweste hin, die Geräte treiben auf einem Surfbrett davon | Platsch! Yuki bringt die Schwimmweste: «Lauf mit der Strömung!» |
| 4 | Tschiggi springt zwischen zwei Hauswänden hoch, Ronja schaut zu, die Geräte auf dem Dach | Über die Dächer! Tschiggi zeigt, wie man von Wand zu Wand springt. |
| 5 | Ivy und Ronja am verschneiten Hang, ein grosser Schneeball rollt los, oben die Geräte mit der Decke | Fast eingeholt! Ivy ruft: «Lauf, der Schneeball kommt!» |

### Fair auf jedem Weg
Gilt für alle Levels, Tests wachen darüber:
- Pflichtlücken brauchen höchstens 75 % der vollen Sprungweite, gemessen am Weg der Körpermitte. Jedes Absprungfenster hat mindestens 8 Ticks, im Garten 12.
- Von jedem hohen Weg endet «kein Tipp» und «ein Tipp» auf festem Boden: 60 Ticks kein Treffer, mindestens 30 Ticks bis zur nächsten Lücke.
- Wer eine Kletterwand zu früh anspringt und zurückgeworfen wird, verliert kein Herz.
- Kissen mit Fähigkeit gibt es nur mit ihr, jeder Tipp dorthin verträgt mindestens 5 Ticks.

### Vor und nach dem Spiel
- **Auf den Startbildschirm:** Wer den Link auf Handy oder Tablet im Browser öffnet, sieht zuerst die passende Anleitung für iPhone oder Android. «Ohne Installieren spielen» geht immer; danach öffnet sie ein kleiner Knopf im Titelbild.
- **Spiel zu Ende:** Nach Level 5 zeigt «Weiter» drei Wege: mehr Sterne sammeln, Highscore verbessern, Ronja TD ausprobieren.
- Beides ist ein gemeinsamer Baustein mit ronja-td (`src/gemeinsam/`).

**Fertig heisst** §12, auch für den Ausbau.
