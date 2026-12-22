"""Symbole der Oberfläche (128 × 128) und App-Icons.

grafik/blender.sh grafik/symbole.py [symbole icons]
"""
import math
from pathlib import Path

import stil
from formen import (
    bild, gewaehlt, gruppe, herz_umriss, kiste, kugel, platte, polster, rohr, stern_umriss, stoff, szene, verlauf,
)
from geraete import knochen, kuschelkissen
from hund_einsatz import hund_einsetzen
from packen import teil_schreiben, webp
from PIL import Image

ICONS = Path(__file__).resolve().parent.parent / "public" / "icons"
LEER = "#8b8794"
LEER_HELL = "#b7b3bf"


def glanz(x, z, b, h, w=-35):
    with gruppe((x, -0.075, z), (0, w, 0)):
        kugel((0, 0, 0), (b, 0.01, h), stoff("#ffffff", matt=True), linie=0)


def herz(farbe="#ee3f52", hell=True):
    platte(herz_umriss(0.5), 0.12, stoff(farbe, schatten=0.75), (0, 0, 0.02), linie=0.036, rund=0.035, spitz=True)
    platte([(x * 0.99, z) for x, z in herz_umriss(0.36)], 0.02, stoff("#ff6a78" if hell else LEER_HELL, matt=True), (-0.02, -0.065, 0.035), linie=0)
    if hell:
        glanz(-0.13, 0.12, 0.052, 0.032)


def stern(farbe="#ffc928", hell=True):
    platte(stern_umriss(0.28, 0.145), 0.12, stoff(farbe, schatten=0.75), (0, 0, -0.02), linie=0.032, rund=0.04)
    platte(stern_umriss(0.185, 0.1), 0.02, stoff("#ffe27a" if hell else LEER_HELL, matt=True), (0, -0.065, -0.02), linie=0)


def kissen_leer():
    polster((0, 0, 0), (0.44, 0.18, 0.36), stoff(LEER, schatten=0.75), ecken=0.5, zipfel=0.1, linie=0.028)
    platte(herz_umriss(0.18), 0.02, stoff(LEER_HELL, matt=True), (0, -0.09, 0.0), linie=0)


def pause():
    for s in (-1, 1):
        kiste((s * 0.12, 0, 0), (0.145, 0.12, 0.42), stoff("#ffffff", schatten=0.82), rund=0.05, linie=0.034)


def lautsprecher():
    platte([(-0.25, -0.085), (-0.15, -0.085), (-0.0, -0.21), (0.03, -0.2), (0.03, 0.2), (0.0, 0.21), (-0.15, 0.085), (-0.25, 0.085)], 0.12,
           stoff("#ffffff", schatten=0.82), linie=0.032, rund=0.02)


def bogen(r, w=0.85):
    rohr([(-0.02 + r * math.cos(a), 0, r * math.sin(a)) for a in [-w + 2 * w * i / 8 for i in range(9)]], 0.026, stoff("#ffffff", matt=True), linie=0.03)


def ton_an():
    lautsprecher()
    bogen(0.15, 0.7)
    bogen(0.26)


def ton_aus():
    lautsprecher()
    for s in (-1, 1):
        rohr([(0.11, -0.02, -s * 0.085), (0.27, -0.02, s * 0.085)], 0.028, stoff("#ff5b5b", matt=True), linie=0.03, je=1)


def knochen_symbol():
    with gruppe((0, 0, 0), (0, -35, 0), 1.72):
        knochen()


def kissen_symbol():
    with gruppe((0, 0, 0), (0, 0, 0), 1.25):
        kuschelkissen()


SYMBOLE = {
    "herz": herz, "herz_leer": lambda: herz(LEER, False), "knochen": knochen_symbol, "kissen": kissen_symbol, "kissen_leer": kissen_leer,
    "stern": stern, "stern_leer": lambda: stern(LEER, False), "pause": pause, "ton_an": ton_an, "ton_aus": ton_aus,
}


def symbole():
    ui = {}
    for name, bau in SYMBOLE.items():
        szene(64)
        with gruppe((-0.025 if name.startswith("ton") else 0, 0, 0), groesse=0.92 if name.startswith("ton") else 1.0):
            bau()
        p = bild(f"symbole/{name}", (128, 128), neigung=0, standlinie=64)
        ui[name] = webp(Image.open(p).convert("RGBA"), f"ui/{name}", 92)
    teil_schreiben("welt", {"ui": ui})


def icon_szene(rand):
    """Ronjas Kopf vor Himmel und Hügel. rand: Verkleinerung für den Schutzrand maskierbarer Icons."""
    szene(64)
    stil.kamera((512, 512), neigung=0, standlinie=256)  # vor dem Bau, Ronjas Kontur richtet sich nach ihr
    kiste((0, 9, 0), (6, 0.1, 6), verlauf([(-1.3, "#ffe9b0"), (0.0, "#8fd3f2"), (1.3, "#3f9fe0")]), rund=0, linie=0)
    kugel((0, 6, -3.35), (3.4, 0.5, 2.75), stoff("#7ccb4a", matt=True), linie=0.03, fein=4)
    kugel((1.2, 5, -2.75), (2.2, 0.5, 1.9), stoff("#5fb33c", matt=True), linie=0.03, fein=4)
    for x, z, r in ((-0.85, 0.72, 0.17), (-0.66, 0.78, 0.2), (-0.45, 0.72, 0.15), (0.72, 0.5, 0.13), (0.88, 0.53, 0.15)):
        kugel((x, 8, z), r, stoff("#ffffff", matt=True), linie=0)
    with gruppe((0, 0, -0.05), groesse=rand):
        # Nur Kopf und Brust sind im Bild.
        hund_einsetzen("ronja", "sitz", (-0.15, 0, -2.16), -62, 3.7, hals=80)


def icons():
    ICONS.mkdir(parents=True, exist_ok=True)
    for name, rand, groessen in (("icon", 1.0, (512, 192)), ("icon-maskable", 0.8, (512,))):
        icon_szene(rand)
        p = bild(f"icons/{name}", (512, 512))
        for g in groessen:
            im = Image.open(p).convert("RGB").resize((g, g), Image.LANCZOS)
            # Neu aufgebaut, damit keine Textblöcke mit Dateipfaden aus Blender mitkommen.
            Image.frombytes("RGB", im.size, im.tobytes()).save(ICONS / f"{name}-{g}.png", optimize=True)


if __name__ == "__main__":
    teile = {"symbole": symbole, "icons": icons}
    for teil in gewaehlt(teile):
        teile[teil]()
