# Ronja J&R: Die geklaute Kuscheldecke

Ein Jump'n'Run fürs Handy: Waschmaschine, Tumbler, Geschirrspüler und Backofen machen sich mit der Kuscheldecke der Hündin Ronja davon. Ronja hinterher! Ein Tutorial und fünf Levels, vom Haus bis in die verschneiten Berge.

**Spielen:** https://konstantinniedermann.github.io/ronja-jr/

## Steuerung
Handy quer halten. Ronja läuft von selbst, der ganze Bildschirm ist die Taste.

| Aktion | Handy | Computer |
|---|---|---|
| Springen | tippen | Leertaste oder Mausklick |
| Höher springen | länger halten | länger halten |
| Pirouette (Zusatzhüpfer) | in der Luft nochmals tippen | ebenso |
| Segeln (ab Level 1) | nach der Pirouette halten | ebenso |
| Wandsprung (ab Level 4) | in der Luft an einer Wand tippen | ebenso |
| Pause | Knopf oben rechts | Knopf oben rechts oder Escape |

Geräte besiegt man von oben oder mit der Pirouette. Den Hauptweg schafft man ohne Segeln und Wandsprung; sie öffnen hohe Wege mit Kissen und Knochen.

## Auf den Startbildschirm
Danach läuft das Spiel im Vollbild und auch ohne Netz. Auf dem Handy zeigt das Spiel beim ersten Öffnen die passende Anleitung.

- **iPhone (Safari):** Seite öffnen, «Teilen» antippen, dann «Zum Home-Bildschirm».
- **Android (Chrome):** Seite öffnen, Menü mit den drei Punkten, dann «App installieren» oder «Zum Startbildschirm hinzufügen».

Nach dem Hinzufügen einmal mit Netz öffnen und kurz warten, erst dann klappt es ohne Netz. Am iPhone führt die Fassung auf dem Startbildschirm einen eigenen Spielstand: am besten gleich zu Beginn hinzufügen.

Spielstand und Bestenliste bleiben auf dem Gerät, übertragen wird nichts.

## Entwicklung
Voraussetzung ist Node ab 22.12.

```sh
npm ci
make help    # zeigt alle Befehle
make dev     # Entwicklungsserver
```

## Grafik
Alle Bilder entstehen aus Skripten in `grafik/` (Blender als Python-Modul), auch Ronja selbst. Die Dateien in `public/assets/` werden nie von Hand geändert; `make grafik` rendert sie neu. Musik und Geräusche erzeugt der Browser beim Spielen.

## Aufbau
| Ordner | Inhalt |
|---|---|
| `src/sim/` | Spielregeln und Physik, ohne Browser; Spiel, Bot und Tests teilen sie |
| `src/levels/` | die sechs Levels |
| `src/game/` | Darstellung mit Phaser |
| `src/ui/` | Menüs, Texte, Bestenliste |
| `src/gemeinsam/` | Startbildschirm-Anleitung und Spielende, gemeinsam mit [Ronja TD](https://github.com/konstantinniedermann/ronja-td) |
| `src/audio/` | Ton |
| `grafik/` | Render-Skripte |
| `tests/` | Tests für Logik, Levels und Browser |

Mehr dazu in [docs/entwicklung.md](docs/entwicklung.md) und [docs/spec.md](docs/spec.md).

Die Lizenzen der verwendeten Software stehen in [public/lizenzen.txt](public/lizenzen.txt).
