"""Kontrollblatt docs/referenz/welten-blatt.png: je Welt eine Spielszene 1200 × 540 aus den fertigen Dateien.

uv run --no-project --python 3.13 --with pillow python grafik/montage.py [welt ...] [--nach=ordner]
"""
import json
import sys
from functools import cache
from pathlib import Path

from PIL import Image

from packen import ASSETS

BLATT = ASSETS.parent.parent / "docs" / "referenz" / "welten-blatt.png"
M = json.loads((ASSETS / "teile" / "welt.json").read_text())
R = json.loads((ASSETS / "teile" / "ronja.json").read_text())
M["sprites"] |= {n: {"atlas": R[a]["atlas"][0], "frames": R[a]["anims"]["lauf"]["frames"]} for n, a in (("ronja", "ronja"), ("ronja_bach", "ronjaWeste"))}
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


def szene(welt, versatz=230):
    w = M["worlds"][welt]
    ziel = Image.new("RGBA", (2 * B, 2 * H))
    for pfad, tempo in zip(w["layers"], (0.2, 0.5, 0.8)):
        ebene = lade(pfad)
        ebene = ebene.resize((round(ebene.width * 2 * H / ebene.height), 2 * H), Image.LANCZOS)
        x = -round(versatz * 2 * tempo) % ebene.width - ebene.width
        while x < 2 * B:
            links = max(0, -x)
            if links < ebene.width:
                ziel.alpha_composite(ebene.crop((links, 0, ebene.width, 2 * H)), (max(0, x), 0))
            x += ebene.width
    luecke = {11, 12}
    fluessig = {"bach": "wasser"}.get(welt)
    for c in range(B // K):
        if c in luecke:
            if fluessig:
                kachel(ziel, welt, fluessig, c, 0)
            continue
        oben = "eis" if welt == "berge" and c in (15, 16, 17, 18) else "boden_oben"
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
    for i, x in enumerate((70, 215, 330, 455, 700, 830, 1010, 1150)):
        setze(ziel, deko[i % len(deko)], x, BODEN)
    setze(ziel, "checkpoint", 60, BODEN, 1, welt)
    setze(ziel, "waschmaschine", 235, BODEN, 1)
    setze(ziel, "backofen_aktiv", 445, BODEN, 2)
    setze(ziel, "ronja", 150, BODEN, 1, welt)
    setze(ziel, "tumbler", 660, BODEN, 1)
    setze(ziel, "geschirrspueler_aktiv", 770, BODEN, 2)
    setze(ziel, "sofa", 910, BODEN, 0, welt)
    setze(ziel, "ziel", 1085, BODEN, 2, welt)
    setze(ziel, "plattform", 560, BODEN + 40, 1, welt)
    for i in range(3):
        setze(ziel, "knochen", 312 + i * 48, 5 * K + 10, i)
    setze(ziel, "kissen", 740, 5 * K, 1)
    return ziel.convert("RGB").resize((B, H), Image.LANCZOS)


if __name__ == "__main__":
    wahl = [a for a in sys.argv[1:] if not a.startswith("-")]
    nach = next((Path(a.split("=")[1]) for a in sys.argv if a.startswith("--nach=")), None)
    if nach:
        for welt in wahl or M["worlds"]:
            szene(welt).save(nach / f"montage_{welt}.png")
    else:
        welten = ["haus", "garten", "wald", "bach", "dorf", "berge"]
        blatt = Image.new("RGB", (2 * B + 12, 3 * H + 24), "white")
        for i, welt in enumerate(welten):
            blatt.paste(szene(welt), ((i % 2) * (B + 12), (i // 2) * (H + 12)))
        # Frisch aufgebautes Bild ohne Metadaten, kleine Palette hält das Repo schlank.
        blatt.quantize(256, dither=Image.Dither.NONE).save(BLATT, optimize=True)
