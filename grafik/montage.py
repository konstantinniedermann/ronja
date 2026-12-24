"""Kontrollblatt docs/referenz/welten-blatt.png: je Welt drei verkleinerte Spielszenen aus den fertigen Dateien,
eine Zeile je Welt, links die bisherige mittlere Ebene, daneben ihre beiden weiteren Abschnitte.
Dazu docs/referenz/ausbau-blatt.png mit allem, was der Ausbau «Ronja lernt dazu» gebracht hat (allein: --ausbau).

uv run --no-project --python 3.13 --with pillow python grafik/montage.py [welt ...] [--nach=ordner] [--ausbau]
"""
import json
import sys
from functools import cache
from pathlib import Path

from PIL import Image, ImageDraw

from packen import ASSETS

BLATT = ASSETS.parent.parent / "docs" / "referenz" / "welten-blatt.png"
M = json.loads((ASSETS / "teile" / "welt.json").read_text())
R = json.loads((ASSETS / "teile" / "ronja.json").read_text())
M["sprites"] |= {n: {"atlas": R[a]["atlas"][0], "frames": R[a]["anims"]["lauf"]["frames"]} for n, a in (("ronja", "ronja"), ("ronja_bach", "ronjaWeste"))}
M["sprites"] |= {f"{b}_{a}": {"atlas": R[a]["atlas"][1], "frames": R[a]["anims"][b]["frames"]} for a in ("ronja", "ronjaWeste") for b in ("segeln", "wand")}
B, H, K = 1200, 540, 48
HINTEN, BODEN = 0, 2 * K  # Boden ist zwei Kacheln hoch


@cache
def lade(pfad):
    return Image.open(ASSETS / pfad).convert("RGBA")


@cache
def rahmen(atlas):
    return json.loads((ASSETS / atlas).read_text())


def setze(ziel, name, x, hoehe, bild=0, welt=None):
    """x und Höhe über dem unteren Bildrand in Weltpixeln, Mitte der Unterkante."""
    if welt and f"{name}_{welt}" in M["sprites"]:
        name = f"{name}_{welt}"
    s = M["sprites"][name]
    d = rahmen(s["atlas"])
    f = d["frames"][s["frames"][bild % len(s["frames"])]]
    q, o, g = f["frame"], f["spriteSourceSize"], f["sourceSize"]
    im = lade(str(Path(s["atlas"]).parent / d["meta"]["image"])).crop((q["x"], q["y"], q["x"] + q["w"], q["y"] + q["h"]))
    ziel.alpha_composite(im, (round(2 * x - g["w"] / 2 + o["x"]), round(2 * (H - hoehe) - g["h"] + 16 + o["y"])))


def kachel(ziel, welt, art, spalte, zeile):
    im = lade(M["worlds"][welt]["tiles"][art])
    c = 0 if im.width == 96 else spalte % 4
    ziel.alpha_composite(im.crop((c * 96, 0, c * 96 + 96, 96)), (spalte * 96, 2 * H - (zeile + 1) * 96))


def streifen(pfad, x):
    """Eine Kachelbreite aus einer Füllung, die sich alle 512 Bildpunkte wiederholt."""
    im = lade(pfad)
    aus = Image.new("RGBA", (2 * K, 4 * K))
    for start in (0, im.width):
        aus.paste(im, (start - x % im.width, 0))
    return aus


def szene(welt, abschnitt=0, versatz=230, strom=False):
    """strom: Strömung in beide Richtungen, wo sonst trockener Boden ist, darüber segelt Ronja. abschnitt: welches Bild der mittleren Ebene vorne steht, danach folgen die übrigen wie im Spiel."""
    w = M["worlds"][welt]
    mitte = [w["layers"][1], *w.get("mitte", [])]
    mitte = mitte[abschnitt:] + mitte[:abschnitt]
    ziel = Image.new("RGBA", (2 * B, 2 * H))
    for pfade, tempo in (([w["layers"][0]], 0.2), (mitte, 0.15), ([w["layers"][2]], 0.8)):
        x, i = -round(versatz * 2 * tempo), 0
        while x < 2 * B:
            ebene = lade(pfade[i % len(pfade)])
            ebene = ebene.resize((round(ebene.width * 2 * H / ebene.height), 2 * H), Image.LANCZOS)
            ziel.alpha_composite(ebene, (max(0, x), 0), (max(0, -x), 0))
            x, i = x + ebene.width, i + 1
    luecke = {11, 12}
    fluessig = {"bach": "wasser"}.get(welt)
    if "abgrund" in w:
        for x in range(0, 2 * B, 512):
            ziel.alpha_composite(lade(w["abgrund"]).crop((0, 0, min(512, 2 * B - x), 4 * K)), (x, 2 * (H - BODEN)))
    # Senke: Boden eine Kachel tiefer, dahinter die helle Rückwand. Am Bach steht sie auch über dem Wasser.
    senke = {3, 4}
    for c in sorted(senke | (luecke if fluessig else set())):
        x = c * 2 * K
        ziel.alpha_composite(streifen(w["senke"], x), (x, 2 * (H - BODEN)))
    for c in range(B // K):
        if c in senke:
            kachel(ziel, welt, "boden_oben", c, 0)
            continue
        if c in luecke:
            if fluessig:
                kachel(ziel, welt, fluessig, c, 0)
            continue
        if strom and 14 <= c < 24:
            oben = "strom_vor" if c < 19 else "strom_zurueck"
        else:
            oben = "boden_oben"
        oben = "eis" if welt == "berge" and c in (15, 16, 17, 18) else oben
        kachel(ziel, welt, "boden", c, 0)
        kachel(ziel, welt, oben, c, 1)
        if c == 10:
            kachel(ziel, welt, "rand_rechts", c, 1)
            kachel(ziel, welt, "rand_rechts_tief", c, 0)
        if c == 13:
            kachel(ziel, welt, "rand_links", c, 1)
            kachel(ziel, welt, "rand_links_tief", c, 0)
    for c in (6, 7, 8):
        kachel(ziel, welt, "einweg", c, 4)
    deko = w["deko"]
    for i, x in enumerate((50, 95, 330, 455, 700, 830, 1010, 1150)):
        setze(ziel, deko[i % len(deko)], x, BODEN)
    setze(ziel, "checkpoint", 40, BODEN, 1, welt)
    setze(ziel, "waschmaschine", 285, BODEN, 1)
    setze(ziel, "backofen_aktiv", 445, BODEN, 2)
    setze(ziel, "ronja", 112, BODEN, 1, welt)
    setze(ziel, "tumbler", 660, BODEN, 1)
    setze(ziel, "geschirrspueler_aktiv", 770, BODEN, 2)
    setze(ziel, "sofa", 910, BODEN, 0, welt)
    setze(ziel, "ziel", 1085, BODEN, 2, welt)
    setze(ziel, "plattform", 560, BODEN + 40, 1, welt)
    for i in range(3):
        setze(ziel, "knochen", 312 + i * 48, 5 * K + 10, i)
    setze(ziel, "kissen", 740, 5 * K, 1)
    if strom:
        setze(ziel, "segeln_ronjaWeste", 560, 6 * K, 1)
    return ziel.convert("RGB").resize((B, H), Image.LANCZOS)


def ausbau():
    """Kapitelbilder, eine Spielszene mit Strömung, die neuen Bewegungen, der Schneeball und die Kacheln."""
    b, h, r = 640, 360, 12
    blatt = Image.new("RGB", (3 * b + 2 * r, 2 * (h + r) + 3 * 264 + 120), "#9cc3ae")
    stift = ImageDraw.Draw(blatt)
    bilder = [lade(M["kapitel"][n]) for n in "12345"] + [szene("bach", strom=True)]
    for i, im in enumerate(bilder):
        x, y = i % 3 * (b + r), i // 3 * (h + r)
        im = im.convert("RGB")
        blatt.paste(im.resize((b, round(b * im.height / im.width)), Image.LANCZOS), (x, y))
        if i < 5:  # was breite Handys zeigen: die mittleren 60 Prozent
            for q in (0.2, 0.8):
                stift.line((x, y + q * h, x + 14, y + q * h), fill="#d8322a", width=3)
                stift.line((x + b - 14, y + q * h, x + b, y + q * h), fill="#d8322a", width=3)
    y = 2 * (h + r)
    for zeile, hund in enumerate(("ronja", "ronjaWeste")):
        folge = [("segeln", i) for i in range(8)] + [("wand", i) for i in range(4)]
        x = 0
        for art, i in folge:
            feld = Image.new("RGBA", (256, 256))
            setze_feld(feld, f"{art}_{hund}", i)
            if art == "wand":  # die Wand, an der die Pfoten liegen müssen
                ImageDraw.Draw(feld).rectangle((128 + 60, 0, 128 + 72, 256), fill="#7a6a5c")
            klein = feld.resize((160, 160), Image.LANCZOS)
            blatt.paste(klein, (x, y + zeile * 172), klein)
            x += 161
    y += 2 * 172
    for i in range(8 + 6):
        feld = Image.new("RGBA", (256, 256))
        setze_feld(feld, "schneeball" if i < 8 else "schneeball_ko", i if i < 8 else i - 8)
        klein = feld.resize((138, 138), Image.LANCZOS)
        blatt.paste(klein, (i * 138, y), klein)
    y += 150
    for i, art in enumerate(("strom_vor", "strom_zurueck")):
        im = lade(M["worlds"]["bach"]["tiles"][art])
        for k in range(2):
            blatt.paste(im, (i * 980 + k * 384, y))
            blatt.paste(lade(M["worlds"]["bach"]["tiles"]["boden"]), (i * 980 + k * 384, y + 96))
    blatt = blatt.crop((0, 0, blatt.width, y + 192))
    blatt.quantize(256, Image.Quantize.MAXCOVERAGE, kmeans=3, dither=Image.Dither.NONE).save(BLATT.with_name("ausbau-blatt.png"), optimize=True)


def setze_feld(feld, name, bild):
    """Ein Bild ohne Beschnitt in ein Feld von 256 × 256."""
    s = M["sprites"][name]
    d = rahmen(s["atlas"])
    f = d["frames"][s["frames"][bild]]
    q, o = f["frame"], f["spriteSourceSize"]
    im = lade(str(Path(s["atlas"]).parent / d["meta"]["image"])).crop((q["x"], q["y"], q["x"] + q["w"], q["y"] + q["h"]))
    feld.alpha_composite(im, (o["x"], o["y"]))


if __name__ == "__main__":
    wahl = [a for a in sys.argv[1:] if not a.startswith("-")]
    nach = next((Path(a.split("=")[1]) for a in sys.argv if a.startswith("--nach=")), None)
    if "--ausbau" in sys.argv:
        ausbau()
    elif nach:
        for welt in wahl or M["worlds"]:
            for i in range(1 + len(M["worlds"][welt].get("mitte", []))):
                szene(welt, i).save(nach / f"montage_{welt}_{i}.png")
    else:
        welten = ["haus", "garten", "wald", "bach", "dorf", "berge"]
        b, h = B * 2 // 3, H * 2 // 3
        blatt = Image.new("RGB", (3 * b + 24, 6 * h + 60), "white")
        for z, welt in enumerate(welten):
            for s in range(3):
                blatt.paste(szene(welt, s).resize((b, h), Image.LANCZOS), (s * (b + 12), z * (h + 12)))
        # Neu aufgebautes Bild, darum ohne Metadaten.
        blatt.save(BLATT, optimize=True)
        ausbau()
