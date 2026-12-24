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
- Kurz losgelassene Sprünge werden gekappt, sobald 48 px erreicht sind; der kleinste Sprung ist dadurch rund 73 px hoch. Aus dem Stand vor einer Wand wird nie gekappt: Sonst hinge an Stufen von 2 Kacheln endlos fest, wer nur kurz tippt, denn dort geht kein Herz verloren.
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
- Auch ein neuer Tipp nach der Pirouette segelt, solange er gehalten wird, aber erst nach den 6 Ticks, in denen er als nächster Sprung zählt. Loslassen und neu Ansetzen teilt die Segelzeit auf.
- Im Aufwind gelten die 1800 px/s² als Zuwachs nach oben, ohne Schwerkraft; schnelles Fallen bremst er sofort auf das Segeltempo.
- Mit der Rettungsblase geht jeder Sprung auf volle Höhe. Sonst hinge an Stufen von 2 Kacheln fest, wer nur kurz tippt.
- Strömung zählt nur, wenn Ronja ausschliesslich auf Kacheln derselben Art steht; zwischen Strom und Gegenstrom gilt das normale Tempo. Ein Abprall in der Luft behält das Tempo.
- Das Sofa zählt für die Laufrichtung als Landung: Nach einem Wandsprung dreht es Ronja nach rechts, sonst trüge es sie ohne Tippen nach links in einen Abgrund. Ein Gerät dreht sie nicht.
- An der Wand rutscht Ronja im Fallen; abstossen kann sie sich auch im Steigen, ausser sie steigt schon schneller als 760 px/s. Loslassen kappt den Wandsprung nicht.
- Rutscht sie, verbraucht Halten keine Segelzeit; im Aufwind segelt sie auch an der Wand.
- Die Nachsicht an der Wand gilt nur, wenn sie unten wegrutscht. Kommt sie oben darüber, ist der nächste Tipp eine Pirouette. Ein gemerkter Tipp löst an der Wand den Wandsprung aus.
- «Gerade hinauf und darüber» gilt nur im Lauf nach rechts. An einer linken Wand stösst sie sich immer nach rechts ab, sonst führte der letzte Sprung aus dem Schacht zurück statt weiter.
- Dieselbe Stelle wirft Ronja höchstens fünfmal nach links, mit der Rettungsblase dreimal; nach einem Sturz zählt es neu. Danach verhalten sich alle Wände bis dorthin wie ohne Wandsprung. So pendelt auch blindes Tippen nie endlos, und drei Runden reichen für jeden Schacht.
- Der ruhende Schneeball ist Kulisse. Rollend zerplatzt er bei jeder Berührung, auch an einer unverwundbaren Ronja, damit er nie zweimal trifft. An Stufen steigt und sinkt er 15 px je Tick statt zu springen. Ein verbrauchter kommt nach einem Sturz nicht wieder.
- Kommt die Blase erst nach «Nochmal!», trägt der Zustand aus `continueRun` das Ereignis `blase`.
- Die Rettung beendet die Serie und wird höchstens alle 20 Ticks gemeldet. Ein Treffer mit Blase meldet weiterhin `treffer`.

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
- Finale in Level 5: Geräte in Sicht fliehen hüpfend, die Decke neben dem Ziel fliegt hoch und legt sich über Ronja. Dauert rund zwei Sekunden, ein Tipp kürzt ab. Die Kamera fährt dabei 1,6-fach heran, die Anzeige bleibt fest. Bei reduzierter Bewegung ein Schnitt statt der Fahrt, Geräte und Decke blenden über, kein Konfetti.
- Beim Schmusen am Checkpoint fährt die Kamera nicht heran: Hin und zurück in unter einer Sekunde wirkt unruhig, und gleich danach wird wieder gespielt.
- Gespeichert wird bei der Zielberührung (`onZiel`), gezeigt nach der Feier (`onFinish`).
- «Weiterspielen» zählt eine Sekunde herunter, auch mitten in der Umarmung am Checkpoint; nach «Nochmal!» und beim Levelstart nicht, weil Ronja dort frei steht.
- Hinweise stehen in einer festen Leiste zwischen Anzeige und Pause-Knopf. Rund zwei Sekunden vor einer Stufe hilft in jedem Level eine tippende Hand.
- In der Umarmung bleibt Ronja bis zum Kontakt in Sprung- oder Fallpose, dann harter Wechsel; Herzen erst ab da.
- Mittelbilder, Abgrund und Senke sind nötige Bilder, sobald das Manifest sie nennt. Titelbild, Karte, bewegtes Schlussbild und das scharfe Bild von Ronja haben im Menü einen Rückfall.
- Etwas Wetter je Ort (Laub, Schnee, Glitzer), aus bei `prefers-reduced-motion`.
- `rand_links`/`rand_rechts` an der obersten Bodenkachel, darunter die Bilder mit `_tief`; fehlen sie, ein gezeichneter Schatten mit Kontur.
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
- Die Anleitung für den Startbildschirm kommt vor dem Titelbild: Auf dem iPhone hat die Fassung auf dem Startbildschirm einen eigenen Spielstand.
- Systemschrift, Logo als eigene Zeichnung.
- Ein Kapitelbild gilt als gesehen, sobald das Level beginnt. Wer umkehrt, das Laden abbricht oder einen Ladefehler hat, sieht es beim nächsten Start wieder; «Nochmal versuchen» lädt direkt.
- Wer schon vor dem Ausbau gespielt hat, sieht die Kapitelbilder auch: vor dem nächsten Start des jeweiligen Levels.
- «Geschichte» zeigt die Kapitel des gewählten Profils; den Schluss erst, wenn dieses Profil Level 5 geschafft hat.
- Fehlt ein Kapitelbild oder hängt es acht Sekunden, steht dort das Rundbild des Orts, wie beim Laden.
- Der Kissen-Stern im Resultat und im geteilten Text zählt alle Läufe zusammen, «Fehlerfrei» nur den gezeigten.

## Levels und Bot
- `M` liegt mit der Oberkante bündig zur Zeile, gleich hoch wie `=` in derselben Zeile.
- `fromCheckpoint` und `pillowId` sind `EntityDef.id`. Mit `pillowId` beginnt das Band beim Menschen vor dem Kissen und endet beim nächsten Menschen oder Ziel.
- Ein Sturz macht eine Botlösung immer ungültig, auch mit `noHit: false`.
- Nach einem Wartepunkt gilt der Versatz von `slack` neu ab dem Tipp, sonst wäre er dort wirkungslos.
- Der Bot versucht zuerst Breite 24, dann 120; bei Kissen 120, dann 480.
- Der Bot sucht zuerst ohne Segeln und Wandsprung und lässt sie erst zu, wenn das scheitert: Der Pflichtweg braucht sie nie, und die Suche bleibt schnell.
- Den Versatz von `slack` misst der Bot in Ticks Laufzeit: in der Strömung mit dem Tempo jedes Wegstücks, an derselben Wand an Steigen oder Rutschen statt am Ort. Mit dem Tempo der Strömung rundet er auf die strenge Seite, damit ±`slack` ganz erreicht ist.
- Knochenbögen lassen die obersten drei Zeilen frei, bei sehr hohen Sprüngen fehlt darum der Scheitel.
- Je ein Tumbler, Geschirrspüler und Backofen steht zuerst gefahrlos unter einer Brücke. Oben ist man sicher, darum sind diese Geräte auf dem normalen Weg nicht zu holen.
- Vor der Pirouette wartet das Tutorial zusätzlich beim Absprung («Spring los!»), damit die Lehrstelle immer gelingt.
- In Level 4 liegen zwei Kissen im selben Abschnitt.
- Den Pflichtweg prüfen die Leveltests mit `kann: []`. Dessen Band gilt nur dort, weil gehaltene Tasten mit Fähigkeiten anders wirken; das Band fürs echte Spiel (`vollesBand`) sucht der Bot darum im unveränderten Level, und ein eigener Test spielt es ab.

## Hunde
- `hund_yuki` trägt im Atlas die Schwimmweste, weil sie nur am Bach vorkommt; als Modul standardmässig das schwarz-pinke Geschirr.
- `fenster` enthält nur Ronja, das Sofa gehört zum Titelbild. Sie sitzt darauf und schaut hinaus, statt zu liegen: So ist sie von hinten besser zu erkennen.
- Pfoten stehen in Spielbildern trotz schräger Kamera auf derselben Bildzeile (`flach`); in freien Szenen perspektivisch korrekt.
- Kontur reicht 3 px unter die Standlinie.
- Sprung und Treffer laufen einmal ab, alle anderen Animationen in Schleife. Pirouette 27 Bilder/s = 27 Ticks.
- Sitzende Hunde blinzeln einmal pro Durchlauf.
- Ronja ist im Lauf samt Rute und Ohren rund 108 × 73 Weltpixel gross.

## Welt
- Fliegendes Bügelbrett als normale Plattform, Holzschlitten in den Bergen, Surfbrett am Bach.
- Ziel im Haus ist ein Sofa, sonst eine Bank. In den Bergen tragen die Menschen Mütze und Schal.
- Wasser und Eis sehen in allen Orten gleich aus und liegen nur einmal vor.
- Deko ist leicht aufgehellt und weicher konturiert als Geräte, damit sie nie wie eine Gefahr wirkt.
- Geschichtsbild 1 zeigt die Geräte schon in der Tür, damit die Flucht in Bild 2 verständlich ist.
- Einweg-Plattformen bestehen aus einzelnen Kacheln mit eigener Kontur, darum braucht es keine Endstücke.
- Das Haus im Garten steht erhöht hinter niedrigem Zaun, damit die Aussentreppe sichtbar ist; der Kiesweg führt durch ein Gartentor.

## Offline-Betrieb
- Eine neue Version lädt im Hintergrund und gilt ab dem nächsten Öffnen. Offene Seiten behalten ihre Fassung, damit sich Alt und Neu nie mischen; von selbst neu geladen wird nie.
- Jede Datei wird am Inhalts-Hash geprüft. Passt sie nach drei Versuchen nicht, bleibt die bisherige Version.
- Kein Speicherfehler darf eine Antwort verhindern: Eine Antwort geht vor Versionstreue.
- Das Webmanifest hat keine `id`, damit die Kennung unter `/ronja-jr/` liegt und sich nicht mit anderen Projekten derselben Domain überschneidet.

## Zusammenbau
- Spalten im Boden sind dunkle Abgründe, über Wasser bleibt das Wasser sichtbar: So ist die Gefahr sofort erkennbar.
- Haus und Kirche kommen in der Ferne je Level genau einmal vor. Das Tempo der Ferne ergibt sich darum aus der Levelbreite (`src/game/ferne.ts`).
- Eine neue Punktmeldung löst alte ab, die sie überdecken würde.
- Fehlt ein Menübild, wird es zweimal neu versucht; danach bleibt die Fläche leer und alles bedienbar.
- Die Leistung wird getrennt von den übrigen Browsertests gemessen, die Grenze bleibt bei 8 ms.
- Gegen eine fremde Adresse (`RONJA_URL`) laufen nur die Tests, die etwas über diese Adresse aussagen: Menüs, Levels, Weggehen nach dem Ziel, CSP, Aussetzer beim Laden, Ladegrösse, Leistung. Die übrigen nennt `npm run e2e` am Schluss als übersprungen.

## Ausbau: Grafik
- Neue Bewegungen von Ronja liegen auf einer eigenen Atlasseite (`ronja_1`, `ronjaWeste_1`), damit die früheren Bilder Byte für Byte gleich bleiben. Der Schneeball hat einen eigenen Atlas, weil ihn nur die Berge brauchen.
- Beim Segeln sind die Ohren leicht gestreckt und der Kopf stärker zur Kamera gedreht, damit beide Ohren als Flügel zu sehen sind.
- In `wand` liegen die Pfoten 30 px rechts der Mitte an, dort endet Ronjas Trefferfläche.
- Der Schneeball dreht sich, sein Gesicht bleibt aufrecht: So ist es im Rollen lesbar.
- Im Kapitelbild am Bach trägt Yuki ihre eigene Schwimmweste und bringt Ronja eine zweite, wie im Level.

## Ausbau: Darstellung
- Läuft Ronja nach links, wartet das Bild 140 Weltpixel lang und zieht dann weich nach. Im Schacht steht es so still.
- Aufwinde nebeneinander auf gleicher Höhe werden als eine Säule gezeichnet. Pfeile zeigen nach oben, damit sie auch im Stillstand zu verstehen ist.
- Mit reduzierter Bewegung stehen Blätter, Pfeile und Schaumkeile still, bleiben aber sichtbar.
- Das Kiesufer neben der Strömung und die Gischt zwischen zwei Strömen zeichnet das Spiel selbst, die Bodenkacheln bleiben unverändert. Vor einer Wand und am Abgrund gibt es kein Ufer.
- Strömung wird nur mit eigener Kachel gezeichnet, die gibt es nur am Bach; `tests/levels/stroemung-ort.test.ts` wacht darüber.
- Die Richtung der Strömung zeigen grosse Schaumkeile (rund 20 CSS-Pixel), die über den kleinen Pfeilen der Kachel liegen. Mit dem Strom zieht Ronja lange Streifen nach, dagegen schiebt sie eine runde Bugwelle. Keine Tinte am Rand, damit nichts wie ein Hindernis aussieht.
- Kommt die Rettungsblase mit einem Sturz, erscheint und klingt sie erst, wenn Ronja am Checkpoint auftaucht.
- Der Segelbogen erscheint mit dem ersten Segeln und bleibt bis zur Landung, auch wenn man kurz loslässt.
- Das Warnzeichen steht über dem Schneeball, aber nie links ausserhalb des Bildes. Trifft er oder prallt er auf, zerfällt er gleich.
- Die Rettungsblase wird einmal je Levelstart erklärt. In der Blase blinkt Ronja nicht, und ein Treffer oder Sturz zeigt weder Schreck noch Blende.
- Schon gefundene Kissen sind blass, zählen im Lauf aber wie sonst.
- Der Lehrerhund sitzt neben der Lehrstelle und schaut Ronja nach; dort steht keine Zierde.

## Letzte Bildrunde
- Senken und Wasser haben eine helle Rückwand, Abgründe bleiben dunkel.
- Steht Ronja oder ein nahes Kissen vor der Anzeige oben, scheint diese durch und liegt dahinter. Der Pause-Knopf bleibt immer deutlich. Punktetexte bleiben unter der Anzeige, auch wenn sie dann kurz vor Ronja stehen.
- «Überspringen» steht rund fünf Sekunden im Tutorial und verschwindet bei einem Sturz sofort; danach geht es über die Pause.
- Die Orte der Levelauswahl liegen relativ zum Kartenbild. Neben einer Notch rücken die äussersten auf dem Weg nach innen. Auf Bildschirmen schmaler als 16:9 dehnt sich die Karte, damit alle Orte sichtbar bleiben.
- Das Schlussbild ist ganz zu sehen, darum steht der Text daneben statt darunter.
- Der Bildbogen des Schlussbilds darf grösser als 2048 × 2048 sein (höchstens 4096): Er wird nur im Menü auf ein Canvas gezeichnet und kommt nie als Textur auf die Grafikkarte.
- Eine Pause, während sich die Blende nach einem Sturz schliesst, geht ohne Countdown weiter, wie nach jedem Sturz.
- Eine Unterbrechung vor dem Levelstart gilt als Pause, ausser man ist vor der Levelwahl zurück.

## Laden und Speichern
- Titelbild, Karte und Schlussbild warten höchstens acht Sekunden, dann kommt der Ersatz.
- Scheitert ein nötiges Bild nach drei Versuchen, startet das Level nicht, sondern bietet «Nochmal versuchen» an. Ersatzgrafik gibt es nur im Entwicklungsserver.
- Der Spielstand wird vor jedem Ändern frisch gelesen, damit sich zwei offene Tabs nicht überschreiben. Wer spielt, merkt sich jeder Tab selbst, bis er neu geladen wird; danach gilt die zuletzt gespeicherte Wahl.
- Nach dem ersten Resultat bittet das Spiel den Browser einmal, den Spielstand dauerhaft zu behalten.
- Bestwerte ohne Feld `wertung` stammen aus der ersten Fassung und wandern beim Lesen nach `bestAlt`. Gespeichert wird das erst mit der nächsten Änderung.
- Ein noch offener Tab der ersten Fassung streicht beim Speichern die neuen Felder. Ein offener neuer Tab stellt Kissen, Kapitel und Bestwerte aus dem Gedächtnis wieder her; Sterne und Freischaltungen bleiben in jedem Fall. Für ihn schreibt das Spiel `sound` mit (an, wenn Musik oder Geräusche an sind): Ganz stumm bleibt stumm. War nur eines aus, ist danach beides an. Beim Lesen gehen `musik` und `geraeusche` vor.

## Name
- Das Spiel heisst sichtbar «Ronja J&R», damit es sich vom Nachfolger «Ronja TD» unterscheidet. Technische Kennung für Repo, Adresse und Paket ist `ronja-jr`, weil GitHub kein & erlaubt. Die Hündin heisst weiter Ronja.
- Der Schlüssel `ronja` im `localStorage` bleibt: Die Domain ist dieselbe, der Spielstand der alten Adresse `/ronja/` gilt darum unter der neuen weiter. Ausnahme: Am iPhone hat jede Fassung auf dem Startbildschirm einen eigenen Speicher, wer sie neu hinzufügt, beginnt dort von vorn.
- Der Offline-Cache heisst `ronja-jr-offline-…`. Keines der Präfixe `ronja-offline-`, `ronja-jr-offline-` und `ronja-td-offline-` ist der Anfang eines anderen, darum löscht keine heutige Fassung die Caches eines anderen Spiels.
- `ronja-offline-…` benutzten die alte Adresse `/ronja/` und die erste Fassung unter `/ronja-jr/`. Der Service Worker übernimmt daraus nur, was unter seiner eigenen Adresse liegt: Offene Seiten behalten ihre Fassung, Unverändertes wird nicht neu geladen, danach löscht er die eigenen Einträge. Was zu `/ronja/` gehört, bleibt. Umgekehrt kennt der alte Service Worker von `/ronja/` diese Trennung nicht: Öffnet jemand die alte Installation, kann er noch liegende `ronja-offline-`-Caches von `/ronja-jr/` löschen. Die neuen Caches trifft das nicht.
- Das App-Symbol bleibt ohne Schriftzug: Tag mit Himmel und Wiese hier, Abendrot mit Fabrik beim Nachfolger, auch klein und in Graustufen klar verschieden.

## Gemeinsamer Baustein mit ronja-td
- `src/gemeinsam/` ist in beiden Spielen Byte für Byte gleich, Quelle ist ronja-jr. Kopiert statt als Paket: Zwei kleine Repos ohne gemeinsamen Bau brauchen keine Abhängigkeit. Eine Prüfsumme im schnellen Test meldet, wenn jemand die Kopie ändert; `make gemeinsam VERGLEICHE=…` meldet, wenn eine Seite hinterherhinkt.
- Er bringt seine Texte selbst mit, sonst gäbe es sie zweimal. Was nur ein Spiel betrifft (Name, Dank, Nachbarspiel), kommt als Parameter aus `src/ui/texte.ts`.
- Die Anleitung gilt erst als gesehen (`ronja-anleitung`), wenn jemand sie schliesst oder installiert hat. Wer zwischendurch weggeht, sieht sie wieder. Der alte Schlüssel `ronja-tipp` zählt nicht mehr.
- Safari hat «Teilen» je nach Fassung woanders: bis 18 direkt in der Leiste, ab 26 hinter drei Punkten, ab 27 hinter drei Strichen. Erkannt wird das an `Version/`, denn die Systemnummer im User-Agent bleibt stehen.
- iPads und grosse Android-Tablets melden sich als Computer; Touch verrät sie. Ein iPhone mit «Desktop-Website» meldet sich gleich wie ein iPad, darum entscheidet die kurze Bildschirmseite.
- Die von selbst gezeigte Anleitung legt erst nach dem ersten Tipp einen Eintrag im Verlauf an, weil Browser Einträge ohne Tipp überspringen. Bis dahin verlässt Zurück die Seite, wie auf dem Titelbild.
- Das App-Symbol des Nachbarspiels liegt als Kopie in `public/icons/`, damit es ohne Netz und mit der CSP geht. `make gemeinsam NACH=…` erneuert es auf beiden Seiten.
- Nach Level 5 führt «Weiter» immer auf «Das Spiel ist zu Ende!», auch beim zweiten Mal: Die drei Wege gelten dann genauso.

## Levels im Ausbau
- Es bleibt bei drei Kissen je Level. Neue Kissen auf hohen Wegen ersetzen darum bisherige, dort liegen jetzt Knochen.
- Segeln kommt in Level 1 ohne Risiko vor: Dort wird es gelernt.
- Die 75 % der Sprungweite gelten für den Weg der Körpermitte (Lücke minus 1.25 Kacheln), weil Ronja beidseits überstehen darf.
- Der Bot findet Wege mit Aufwind und manche Segelflüge nicht. Dass er nichts findet, beweist dort nichts; solche Kissen prüfen durchprobierte Tippfolgen.
- Die Sofatreppe im Wald hatte zuerst Geräte. Ein Sprung hinauf kostete in 60 % der Fälle ein Herz, zu viel für Level 2.
- Übungsstellen für die Strömung enden in einer trockenen Mulde: Wer zu kurz springt, verliert nichts.
- Die Insel in «Kurz oder weit» (Bach) ist ganz Gegenstrom: Eine Grenze mitten im Landebereich liess denselben Sprung je nach Tick verschieden weit gehen.
- Unter allen hängenden Wänden liegt durchgehend Boden, davor steht kein Gerät: Dort landet, wer zurückgeworfen wird.
- Grosse Levels prüft Vitest in drei Dateien gleichzeitig (Start, Abschnitte, Kissen). Die Zeitgrenze von 120 s findet nur Hänger.
