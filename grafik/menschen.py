"""Zwei erfundene Menschen: Checkpoint (steht) und Ziel (sitzt auf Sofa oder Bank), je wartend und mit Ronja im Arm.

grafik/blender.sh grafik/menschen.py [checkpoint checkpoint_berge checkpoint_bach ziel_haus ziel ziel_berge ziel_bach]
"""
import math
from functools import partial

import stil
from formen import (
    ARBEIT, TAU, bild, gewaehlt, gruppe, herz_umriss, kiste, klumpen, kugel, platte, polster, ring, rohr, stoff, szene,
    zylinder,
)
from hund_einsatz import hund_einsetzen
from packen import atlas, teil_schreiben

STRICH = "#3a2320"


def gesicht(r, haut, froh=1.0, brille=None, blick=-0.12, zwinkern=False, bart=None):
    """Gesicht auf einer Kopfkugel mit Radius r, Vorderseite -y."""
    y = -r * 0.93
    m = stoff(STRICH, matt=True)
    for s in (-1, 1):
        x = blick * r + s * r * 0.36
        if zwinkern:
            rohr([(x - r * 0.14, y + 0.004, r * 0.02), (x, y - 0.004, r * 0.13), (x + r * 0.14, y + 0.004, r * 0.02)], r * 0.05, m, linie=0)
        else:
            kugel((x, y + r * 0.02, r * 0.05), (r * 0.105, r * 0.06, r * 0.16), m, linie=0)
            kugel((x - r * 0.035, y - r * 0.05, r * 0.11), r * 0.04, stoff("#ffffff", matt=True), linie=0)
        rohr([(x - r * 0.15, y + 0.006, r * 0.31), (x + r * 0.02, y, r * 0.36), (x + r * 0.16, y + 0.006, r * 0.31)], r * 0.035, m, linie=0)
        kugel((x + s * r * 0.17, y + r * 0.12, -r * 0.2), (r * 0.15, r * 0.05, r * 0.095), stoff("#f59a8b", matt=True), linie=0)
        if brille:
            with gruppe((x, y - r * 0.06, r * 0.06), (90, 0, 0)):
                ring((0, 0, 0), r * 0.25, r * 0.035, stoff(brille, matt=True), linie=0)
    kugel((blick * r * 1.3, -r * 1.02, -r * 0.09), (r * 0.09, r * 0.09, r * 0.085), stoff(haut), linie=r * 0.02)
    b = r * 0.3
    x0 = blick * r * 1.1
    mund = [(x0 - b + 2 * b * i / 10, -r * 0.3) for i in range(11)]
    mund += [(x0 + b * math.cos(math.pi * i / 10), -r * 0.3 - b * 0.95 * froh * math.sin(math.pi * i / 10)) for i in range(1, 10)]
    if bart:
        klumpen([(blick * r * 0.6 + r * 0.72 * math.sin(w), -r * 0.62 * math.cos(w) - r * 0.02, -r * 0.55 + 0.25 * r * abs(math.sin(w)), r * 0.31)
                 for w in [(-1.25 + 2.5 * i / 8) for i in range(9)]], stoff(bart, rausch=0.1), koernung=0.012, linie=0.011)
        y -= r * 0.09
    platte(mund, 0.012, stoff("#8c2f36", matt=True), (0, y - 0.004, 0), linie=r * 0.03)
    platte([(x0 + (px - x0) * 0.86, -r * 0.3) for px, _ in mund[:11]] + [(x0 + b * 0.8, -r * 0.4), (x0 - b * 0.8, -r * 0.4)], 0.01,
           stoff("#ffffff", matt=True), (0, y - 0.012, 0), linie=0)


def arm(schulter, ellbogen, hand, aermel, haut, dick=0.043, handschuh=False):
    """Ärmel bis kurz vors Handgelenk, dann Hand mit Daumen."""
    a, b, c = (tuple(map(float, p)) for p in (schulter, ellbogen, hand))
    ende = tuple(b[i] + (c[i] - b[i]) * 0.82 for i in range(3))
    rohr([b, c], [0.027, 0.026], stoff(haut), linie=0.012, je=2)
    rohr([a, b, ende], [dick * 1.12, dick, dick * 0.98], aermel, linie=0.014)
    klumpen([(*c, 0.041), (c[0] + 0.012, c[1] - 0.012, c[2] + 0.036, 0.02), (c[0] - 0.03, c[1], c[2] + 0.02, 0.018)],
            stoff("#e2574c" if handschuh else haut), koernung=0.01, linie=0.012)


def frau(t=0.0, umarmt=False, winter=False, zubehoer=None):
    """Checkpoint: Locken, gelber Pullover, blaue Hose. 0.96 hoch, Blick nach links."""
    haut, haar = "#f2bd96", "#7a3f24"
    pulli = stoff("#2f9a8f" if winter else "#ffc93c", schatten=0.72)
    hose = stoff("#3e5f9e", schatten=0.68)
    w = math.sin(TAU * t)
    for s in (-1, 1):
        rohr([(s * 0.05, 0, 0.32), (s * 0.068, -0.005, 0.2), (s * 0.075, 0, 0.09)], [0.066, 0.052, 0.047], hose, linie=0.014)
        klumpen([(s * 0.082 - 0.012, -0.03, 0.038, (0.06, 0.085, 0.036)), (s * 0.08, 0.01, 0.062, 0.043)],
                stoff("#8a5230" if winter else "#ef5b4c"), koernung=0.011, linie=0.013)
        kiste((s * 0.082 - 0.012, -0.03, 0.014), (0.115, 0.165, 0.022), stoff("#fff7ea"), rund=0.01, linie=0.009)
    with gruppe((0, 0, 0.008 * w), (0, 1.5 * w, -14)):
        klumpen([(0, 0, 0.375, (0.122, 0.092, 0.075)), (0, 0, 0.47, (0.108, 0.082, 0.1)), (0, 0, 0.56, (0.105, 0.075, 0.06))],
                pulli, koernung=0.014, linie=0.015)
        rohr([(0.104 * math.cos(a), 0.08 * math.sin(a), 0.325) for a in [TAU * i / 12 for i in range(13)]], 0.018, stoff("#e2a520" if not winter else "#23776f"), linie=0.01)
        if not winter:
            platte(herz_umriss(0.08), 0.01, stoff("#ffffff", matt=True), (-0.012, -0.082, 0.48), linie=0)
        # Haar hinten, Kopf, Ponyfransen
        with gruppe((0, 0, 0.755), (0, -4 + 3 * w, 0)):
            locken = [(0.16 * math.cos(a), 0.05 + 0.05 * math.sin(a * 2), 0.0 + 0.16 * math.sin(a), 0.072) for a in [math.radians(g) for g in range(-55, 236, 24)]]
            klumpen([(0, 0.06, 0.02, 0.165), *locken, (-0.13, 0.05, -0.15, 0.06), (0.13, 0.05, -0.15, 0.06)], stoff(haar, licht=0.18), koernung=0.013, linie=0.015)
            kugel((0, -0.01, 0), (0.148, 0.14, 0.15), stoff(haut), linie=0.013)
            if winter:
                klumpen([(0, 0.01, 0.08, (0.163, 0.155, 0.11))], stoff("#e2574c"), koernung=0.013, linie=0.014)
                ring((0, 0.0, 0.055), 0.146, 0.03, stoff("#fff3e2"), linie=0.012)
                kugel((0, 0.01, 0.205), 0.045, stoff("#fff3e2", rausch=0.2, skala=40), linie=0.012)
            else:
                klumpen([(-0.085, -0.085, 0.105, 0.05), (-0.02, -0.1, 0.12, 0.052), (0.05, -0.09, 0.115, 0.05), (0.1, -0.06, 0.08, 0.045), (0, 0, 0.12, (0.13, 0.12, 0.05))],
                        stoff(haar, licht=0.18), koernung=0.012, linie=0.011)
            with gruppe((0, -0.014, 0)):
                gesicht(0.145, haut, zwinkern=umarmt)
        if winter:
            ring((0, 0, 0.6), 0.075, 0.034, stoff("#ffb93c"), linie=0.012)
        if umarmt:
            arm((0.1, 0, 0.55), (0.17, -0.11, 0.43), (0.03, -0.225, 0.40), pulli, haut, handschuh=winter)
        else:
            hoch = 0.02 * w
            arm((-0.09, -0.01, 0.55), (-0.19, -0.06, 0.52), (-0.27, -0.09, 0.64 + hoch), pulli, haut, handschuh=winter)
            arm((0.09, -0.01, 0.55), (0.19, -0.04, 0.53), (0.27, -0.06, 0.66 - hoch), pulli, haut, handschuh=winter)
    if umarmt:
        with gruppe((-0.03, -0.17, 0.39), (0, -5 + 2 * w, 0)):
            hund_einsetzen("ronja", "arm", (0.0, 0, 0), 196, 0.72, phase=t, zubehoer=zubehoer)
        with gruppe((0, 0, 0.008 * w), (0, 1.5 * w, -14)):
            arm((-0.1, -0.02, 0.55), (-0.19, -0.17, 0.44), (-0.02, -0.26, 0.42), pulli, haut, handschuh=winter)


def bank(b=1.40):
    holz = stoff("#c98548", schatten=0.7, muster=("holz", "#b87339", 5, 2, 0.4))
    eisen = stoff("#46505c")
    for s in (-1, 1):
        x = s * (b / 2 - 0.16)
        rohr([(x, -0.16, 0.02), (x, -0.15, 0.24), (x, 0.1, 0.25), (x, 0.16, 0.55)], 0.023, eisen, linie=0.013)
        rohr([(x, 0.1, 0.25), (x, 0.17, 0.02)], 0.023, eisen, linie=0.013)
        rohr([(x, 0.13, 0.4), (x, -0.1, 0.41), (x, -0.16, 0.36), (x, -0.15, 0.25)], 0.02, eisen, linie=0.012)
    for y in (-0.15, -0.06, 0.03):
        kiste((0, y, 0.27), (b, 0.078, 0.036), holz, rund=0.014, linie=0.012)
    for i in range(3):
        kiste((0, 0.115 + i * 0.018, 0.36 + i * 0.09), (b, 0.03, 0.068), holz, rund=0.013, linie=0.012)


def zielsofa(b=1.42):
    farbe, dunkel = "#dccbab", "#bda784"
    for s in (-1, 1):
        zylinder((s * (b / 2 - 0.12), -0.1, 0), 0.02, 0.06, stoff("#7a4a2c"), radius2=0.028, linie=0.011)
    kiste((0, 0.02, 0.05), (b - 0.1, 0.38, 0.14), stoff(farbe), rund=0.05, unten=True)
    for i in (-1, 1):
        kiste((i * (b - 0.27) / 4, 0.17, 0.12), ((b - 0.27) / 2 - 0.006, 0.13, 0.42), stoff(dunkel), rund=0.06, unten=True, linie=0.013)
        kiste((i * (b - 0.27) / 4, -0.04, 0.17), ((b - 0.27) / 2 - 0.006, 0.36, 0.13), stoff(farbe, licht=0.4), rund=0.055, unten=True, linie=0.012)
        kiste((i * (b / 2 - 0.075), -0.01, 0.05), (0.14, 0.42, 0.36), stoff(farbe), rund=0.065, unten=True)
    with gruppe((0.44, 0.0, 0.43), (-12, 12, 0)):
        polster((0, 0, 0), (0.26, 0.13, 0.25), stoff("#2f4a8a"), ecken=0.5, zipfel=0.1, linie=0.014)
    with gruppe((-0.46, 0.02, 0.42), (-12, -9, 0)):
        polster((0, 0, 0), (0.24, 0.12, 0.23), stoff("#8fb09a"), ecken=0.5, zipfel=0.1, linie=0.014)


def mann(t=0.0, umarmt=False, winter=False, sitz=0.29, vor=0.1, zubehoer=None):
    """Ziel: sitzt, Bart, Brille, kariertes Hemd. Schoss ist frei."""
    haut, haar = "#d99a6c", "#4b4a52"
    hemd = stoff("#c8453f", schatten=0.7, muster=("karo", "#8f2f3a", 16, 0, 0.42)) if not winter else stoff("#3f6fb5", schatten=0.7)
    hose = stoff("#5b6b52" if not winter else "#4a4f63", schatten=0.68)
    w = math.sin(TAU * t)
    # schräg zur Kamera, damit man das Sitzen sieht
    with gruppe((0.05, -vor, 0), (0, 0, -32)):
        for s in (-1, 1):
            rohr([(s * 0.075, 0.0, sitz + 0.065), (s * 0.095, -0.17, sitz + 0.06), (s * 0.1, -0.2, sitz - 0.03), (s * 0.105, -0.19, 0.08)],
                 [0.072, 0.066, 0.056, 0.047], hose, linie=0.014)
            klumpen([(s * 0.115, -0.23, 0.038, (0.058, 0.09, 0.036)), (s * 0.11, -0.19, 0.06, 0.044)], stoff("#7b4a2c"), koernung=0.011, linie=0.013)
        with gruppe((0, 0.02, sitz + 0.02), (0, 1.5 * w, 6)):
            klumpen([(0, 0, 0.07, (0.125, 0.095, 0.08)), (0, 0, 0.18, (0.12, 0.09, 0.11)), (0, 0, 0.27, (0.13, 0.082, 0.06))], hemd, koernung=0.015, linie=0.015)
            if not winter:
                for z in (0.10, 0.17, 0.24):
                    kugel((-0.01, -0.095, z), 0.009, stoff("#fff3e2", matt=True), linie=0)
            with gruppe((0, -0.01, 0.46), (0, -5 + 3 * w, 0)):
                for s in (-1, 1):
                    kugel((s * 0.143, 0.005, -0.005), (0.03, 0.025, 0.038), stoff(haut), linie=0.012)
                kugel((0, 0, 0), (0.142, 0.138, 0.15), stoff(haut), linie=0.013)
                if winter:
                    klumpen([(0, 0.01, 0.075, (0.156, 0.15, 0.105))], stoff("#4fae7d"), koernung=0.013, linie=0.014)
                    ring((0, 0, 0.055), 0.14, 0.028, stoff("#fff3e2"), linie=0.012)
                    kugel((0, 0.01, 0.19), 0.042, stoff("#fff3e2", rausch=0.2, skala=40), linie=0.012)
                else:
                    klumpen([(0, 0.025, 0.09, (0.145, 0.135, 0.085)), (-0.08, -0.06, 0.135, 0.05), (-0.02, -0.07, 0.15, 0.055), (0.05, -0.06, 0.14, 0.05), (0.1, -0.02, 0.1, 0.05)],
                            stoff(haar, licht=0.15), koernung=0.012, linie=0.013)
                gesicht(0.142, haut, brille="#2f3f66", zwinkern=umarmt, bart=haar)
            if winter:
                ring((0, 0, 0.31), 0.078, 0.034, stoff("#ff8a3c"), linie=0.012)
            kw = {"handschuh": winter, "dick": 0.046}
            if umarmt:
                arm((0.12, 0, 0.26), (0.2, -0.12, 0.13), (0.05, -0.27, 0.09), hemd, haut, **kw)
            else:
                arm((-0.12, -0.01, 0.26), (-0.23, -0.07, 0.22), (-0.32, -0.1, 0.34 + 0.02 * w), hemd, haut, **kw)
                arm((0.12, -0.01, 0.26), (0.23, -0.05, 0.23), (0.32, -0.08, 0.36 - 0.02 * w), hemd, haut, **kw)
        if umarmt:
            with gruppe((-0.09, -0.17, sitz + 0.105), (0, 2 * w, 0)):
                hund_einsetzen("ronja", "schoss", (0, 0, 0), 240, 0.74, phase=t, zubehoer=zubehoer)
            with gruppe((0, 0.02, sitz + 0.02), (0, 1.5 * w, 6)):
                arm((-0.125, -0.02, 0.26), (-0.23, -0.18, 0.15), (-0.05, -0.31, 0.12), hemd, haut, **kw)


def ziel(t, umarmt, moebel, winter=False, vor=0.1, zubehoer=None):
    moebel()
    if winter:
        klumpen([(x, 0.15, 0.585, (0.09, 0.03, 0.026)) for x in (-0.6, -0.46, -0.32, 0.3, 0.44, 0.58)], stoff("#ffffff", schatten=0.82), koernung=0.014, linie=0.01)
    mann(t, umarmt, winter, vor=vor, zubehoer=zubehoer)


FIGUREN = {
    "checkpoint": (partial(frau, winter=False), (256, 256)),
    "checkpoint_berge": (partial(frau, winter=True), (256, 256)),
    "checkpoint_bach": (partial(frau, zubehoer=("weste",)), (256, 256)),
    "ziel": (lambda t, u: ziel(t, u, bank), (384, 256)),
    "ziel_haus": (lambda t, u: ziel(t, u, zielsofa, vor=0.22), (384, 256)),
    "ziel_berge": (lambda t, u: ziel(t, u, bank, True), (384, 256)),
    "ziel_bach": (lambda t, u: ziel(t, u, bank, zubehoer=("weste",)), (384, 256)),
}
# Am Bach ändert sich nur Ronja (Schwimmweste), wartend sehen die Menschen aus wie überall.
NUR_UMARMT = ("checkpoint_bach", "ziel_bach")
BILDER = 6


def sprite_name(figur, umarmt):
    """`<name>_<welt>` gilt auch für die Umarmung: ziel_umarmt_haus."""
    if not umarmt:
        return figur
    basis, _, welt = figur.partition("_")
    return f"{basis}_umarmt" + (f"_{welt}" if welt else "")


def zustaende(figur):
    return (True,) if figur in NUR_UMARMT else (False, True)


if __name__ == "__main__":
    for figur in gewaehlt(FIGUREN):
        bau, groesse = FIGUREN[figur]
        for umarmt in zustaende(figur):
            for i in range(BILDER):
                szene()
                stil.kamera(groesse, neigung=7)  # vor dem Bau, Ronjas Kontur richtet sich nach ihr
                bau(i / BILDER, umarmt)
                bild(f"menschen/{sprite_name(figur, umarmt)}_{i}", groesse)
    namen = [sprite_name(f, u) for f in FIGUREN for u in zustaende(f)]
    seiten = atlas("menschen", {f"{n}_{i}": ARBEIT / "menschen" / f"{n}_{i}.png" for n in namen for i in range(BILDER)})
    if len(seiten) != 1:
        raise SystemExit("Menschen brauchen mehr als eine Atlasseite")
    teil_schreiben("welt", {"sprites": {n: {"atlas": seiten[0], "frames": [f"{n}_{i}" for i in range(BILDER)], "fps": 8} for n in namen}})
