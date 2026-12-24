"""Geräte mit Comic-Gesicht und die übrigen Spielobjekte.

grafik/blender.sh grafik/geraete.py [waschmaschine tumbler geschirrspueler backofen sammeln sofas plattformen decke schneeball]
Ohne Namen entstehen alle Teile. Einzelne Teile aktualisieren nur ihre Bilder, der Atlas entsteht immer ganz.
Der Schneeball hat einen eigenen Atlas: Er kommt nur in den Bergen vor, die übrigen Levels laden ihn nicht mit.
"""
import math
import random

from formen import (
    ARBEIT, TAU, bild, durchsichtig, gewaehlt, gruppe, herz_umriss, kiste, klumpen, kugel, misch, platte, polster, ring, rohr,
    stern_umriss, stoff, szene, tuch, zylinder,
)
from packen import atlas, teil_schreiben

TINTE = "#2a1d1c"
DREHUNG = -26  # Geräte schauen zur ankommenden Ronja nach links

# --- Gesichter --------------------------------------------------------------------------------


def auge(ort, r, blick=(-0.3, 0.0), braue=0.0, zu=0.0, iris="#3a2620", farbe="#ffffff", braue_farbe=TINTE, dick=None):
    """Auge auf einer Fläche mit Normale -y. blick: Richtung der Pupille, braue: Neigung in Grad (positiv = frech)."""
    x, y, z = ort
    kugel(ort, (r, r * 0.45, r * 1.12), stoff(farbe, schatten=0.85), linie=dick or r * 0.17)
    px, pz = x + blick[0] * r, z + blick[1] * r
    kugel((px, y - r * 0.36, pz), (r * 0.52, r * 0.2, r * 0.6), stoff(iris, matt=True), linie=0)
    kugel((px - r * 0.18, y - r * 0.56, pz + r * 0.24), r * 0.17, stoff("#ffffff", matt=True), linie=0)
    if braue is not None:
        w = math.radians(braue)
        c, s = math.cos(w) * r * 1.0, math.sin(w) * r * 1.0
        h = z + r * (1.25 - zu)
        rohr([(x - c, y - r * 0.55, h - s * 0.9), (x, y - r * 0.6, h + r * 0.14), (x + c, y - r * 0.55, h + s * 0.9)],
             [r * 0.2, r * 0.26, r * 0.2], stoff(braue_farbe, matt=True), linie=0)


def auge_ko(ort, r, art="spirale"):
    """Verdrehtes Auge: Spirale oder Kreuz."""
    x, y, z = ort
    kugel(ort, (r, r * 0.45, r * 1.05), stoff("#ffffff", schatten=0.9), linie=r * 0.17)
    m = stoff(TINTE, matt=True)
    if art == "spirale":
        p = []
        for i in range(15):
            w, q = i / 14 * TAU * 1.9, r * (0.08 + 0.72 * i / 14)
            p.append((x + q * math.cos(w), y - r * 0.6, z + q * math.sin(w)))
        rohr(p, r * 0.11, m, linie=0, je=4, n=8)
    else:
        for s in (-1, 1):
            rohr([(x - r * 0.5, y - r * 0.6, z - s * r * 0.5), (x + r * 0.5, y - r * 0.6, z + s * r * 0.5)], r * 0.15, m, linie=0)


def augenpaar(mitte, abstand, r, y, zustand, **kw):
    x, z = mitte
    if zustand == "ko":
        auge_ko((x - abstand / 2, y, z), r)
        auge_ko((x + abstand / 2, y, z), r, "kreuz")
        return
    braue = kw.pop("braue", 22)
    auge((x - abstand / 2, y, z), r, braue=-braue, **kw)
    auge((x + abstand / 2, y, z), r * 1.0, braue=braue, **kw)


def mund(ort, b, h, art="grinsen", farbe="#7a1f2b", strich=TINTE):
    """Mund in der Bildebene. grinsen: schief mit Zähnen, offen, welle (k.o.)."""
    x, y, z = ort
    if art == "welle":
        p = [(x + b * (i / 6 - 0.5), y, z + h * 0.25 * (-1) ** i) for i in range(7)]
        rohr(p, h * 0.13, stoff(strich, matt=True), linie=0)
        return
    n = 14
    oben = [(x + b * (i / n - 0.5), z + h * (0.55 * (2 * i / n - 1) ** 2 - 0.05)) for i in range(n + 1)]
    unten = [(x + b * (i / n - 0.5), z + h * (0.5 - 1.05 * math.sin(math.pi * i / n) ** 0.7)) for i in range(n - 1, 0, -1)]
    platte(oben + unten, 0.02, stoff(farbe, matt=True), (0, y, 0), linie=h * 0.14)
    zahn = [(px, pz - h * 0.03) for px, pz in oben[1:-1]]
    zahn += [(px, pz - h * 0.3) for px, pz in oben[1:-1]][::-1]
    platte(zahn, 0.02, stoff("#ffffff", matt=True), (0, y - 0.012, 0), linie=0)


def schuhe(b, farbe, r=0.075):
    """Kleine Turnschuhe unter dem Gerät."""
    for s in (-1, 1):
        klumpen([(s * b, -0.04, 0.05, (r, r * 1.35, 0.05)), (s * b, 0.01, 0.075, (r * 0.8, r * 0.8, 0.055))],
                stoff(farbe), koernung=0.014, linie=0.014)


def glieder(b, tiefe, huefte, t, farbe_schuh, farbe="#4a3a3c"):
    """Laufende Beine mit Turnschuhen für die Geschichtsbilder. t: Phase des Laufs."""
    for s in (-1, 1):
        w = math.sin(TAU * t) * s
        knie = (s * b + 0.05 * w - 0.03, -tiefe * 0.3 - 0.09 * w, huefte * 0.55 + 0.04)
        fuss = (s * b + 0.10 * w, -tiefe * 0.3 + 0.17 * w, 0.07 + max(0, w) * 0.1)
        rohr([(s * b, 0, huefte + 0.05), knie, fuss], 0.03, farbe, linie=0.014)
        klumpen([(fuss[0], fuss[1] - 0.05, fuss[2], (0.07, 0.11, 0.05)), (*fuss[:2], fuss[2] + 0.02, 0.055)],
                stoff(farbe_schuh), koernung=0.016, linie=0.015)


# --- Geräte -----------------------------------------------------------------------------------


def waschmaschine(zustand="ruhe", t=0.0, beine=None):
    """0.56 × 0.64. Weiss und blau, Bullauge als grosser Mund, schäumt."""
    ko = zustand == "ko"
    w = math.sin(TAU * t)
    b, d, h = 0.47, 0.24, 0.55
    if beine is None:
        schuhe(0.13, "#e2473f")
    else:
        glieder(0.13, d, 0.24, beine, "#e2473f")
    with gruppe((0, 0, 0.065 if beine is None else 0.26), (0, 1.6 * w, 0)):
        kiste((0, 0, 0), (b, d, h), stoff("#f4f7fb", schatten=0.74), rund=0.055, unten=True)
        kiste((0, -d / 2 + 0.01, h - 0.085), (b - 0.05, 0.04, 0.12), stoff("#8fc3ea"), rund=0.02, linie=0.011)
        kugel((0.165, -d / 2 - 0.02, h - 0.085), (0.032, 0.02, 0.032), "#ffd23f", linie=0.01)
        augenpaar((-0.02, h - 0.105), 0.145, 0.061, -d / 2 - 0.025, zustand, braue=24, blick=(-0.35, -0.12))
        with gruppe((0, -d / 2 - 0.005, 0.2), (90, 0, 0)):
            ring((0, 0, 0), 0.148, 0.028, stoff("#5b8fd0", licht=0.5), linie=0.014)
            zylinder((0, 0, -0.03), 0.145, 0.03, stoff("#214a86", matt=True), linie=0)
        # Wasser schwappt im Bullauge, darüber zwei Zähne: der freche Mund.
        pegel = [(0.132 * math.cos(a), 0.132 * math.sin(a)) for a in [math.pi + 0.15 + i / 14 * (math.pi - 0.3) for i in range(15)]]
        welle = [(0.13 * (1 - 2 * i / 8), 0.01 + 0.018 * math.sin(i * 1.6 + TAU * t)) for i in range(9)]
        platte(pegel + welle, 0.01, stoff("#57b6ee", matt=True), (0, -d / 2 - 0.012, 0.2), linie=0)
        for i, (sx, sz, sr) in enumerate(((-0.07, 0.0, 0.026), (-0.025, 0.014, 0.034), (0.035, 0.006, 0.027), (0.078, -0.002, 0.02))):
            kugel((sx, -d / 2 - 0.02, 0.2 + sz + 0.008 * math.sin(TAU * t + i * 1.7)), sr, stoff("#ffffff", schatten=0.86), linie=0.006)
        if not ko:
            for sx in (-0.045, 0.03):
                kiste((sx, -d / 2 - 0.02, 0.2 + 0.105), (0.055, 0.02, 0.055), stoff("#ffffff", matt=True), rund=0.012, linie=0.007)
        else:
            klumpen([(0.02, -d / 2 - 0.05, 0.09, (0.05, 0.025, 0.05)), (0.022, -d / 2 - 0.055, 0.05, (0.045, 0.025, 0.045))],
                    stoff("#f58ca0"), koernung=0.012, linie=0.01)


def tumbler(zustand="ruhe", t=0.0, beine=None):
    """0.56 × 0.56. Rund und gelb auf zwei Rollen, grinst breit."""
    d = 0.24
    r = 0.225
    if beine is None:
        for s in (-1, 1):
            with gruppe((s * 0.15, -0.06, 0.07), (90, 0, 0)):
                zylinder((0, 0, -0.05), 0.068, 0.12, stoff("#4d4a59"), linie=0.013)
                for k in range(3):
                    w = -TAU * t / 3 + k * TAU / 3
                    rohr([(0, 0, 0.073), (0.045 * math.cos(w), 0.045 * math.sin(w), 0.073)], 0.011, stoff("#cfd3dc", matt=True), linie=0)
    else:
        glieder(0.12, d, 0.24, beine, "#3f7fd6")
    with gruppe((0, 0, 0.315 if beine is None else 0.46), (0, -3 * math.sin(TAU * t), 0)):
        with gruppe((0, 0, 0), (90, 0, 0)):
            zylinder((0, 0, -d / 2), r + 0.008, d, stoff("#ffc02e", schatten=0.72), rund=0.05)
            ring((0, 0, d / 2 - 0.005), r - 0.055, 0.017, stoff("#e8842a"), linie=0.01)
            zylinder((0, 0, d / 2 - 0.02), r - 0.05, 0.028, stoff("#ffe3a0", schatten=0.85), linie=0)
        # Lüftungsschlitz mit Flusen obendrauf
        kiste((0.0, 0, r + 0.0), (0.2, 0.16, 0.05), stoff("#e8842a"), rund=0.02, linie=0.013)
        augenpaar((-0.03, 0.055), 0.155, 0.066, -d / 2 - 0.015, zustand, braue=26, blick=(-0.4, 0.0))
        if zustand == "ko":
            mund((-0.03, -d / 2 - 0.03, -0.075), 0.17, 0.09, "welle")
        else:
            mund((-0.03, -d / 2 - 0.02, -0.075), 0.2, 0.1, farbe="#8a2f1d")
        for s in (-1, 1):
            kugel((-0.03 + s * 0.135, -d / 2 - 0.012, -0.025), (0.028, 0.01, 0.02), stoff("#ff8f5a", matt=True), linie=0)


def geschirrspueler(zustand="ruhe", t=0.0, beine=None, klappe=None):
    """0.56 × 0.60. Silbergrün. Aktiv: Klappe liegt 0.48 nach links offen, Teller als Zähne."""
    b, d, h = 0.47, 0.24, 0.51
    offen = klappe if klappe is not None else (1.0 if zustand == "aktiv" else 0.0)
    if beine is None:
        schuhe(0.13, "#7b4bb0")
    else:
        glieder(0.13, d, 0.24, beine, "#7b4bb0")
    with gruppe((0, 0, 0.065 if beine is None else 0.26), (0, 1.2 * math.sin(TAU * t), 0)):
        kiste((0, 0.0, 0), (b, d, h), stoff("#3fb8a6", schatten=0.7), rund=0.045, unten=True)
        kiste((0, -d / 2 + 0.005, h - 0.1), (b - 0.045, 0.05, 0.15), stoff("#d9f2ec", schatten=0.8), rund=0.025, linie=0.011)
        for i, f in enumerate(("#ff6b5e", "#ffd23f")):
            kugel((0.15 + i * 0.038, -d / 2 - 0.025, h - 0.055), 0.013, stoff(f, matt=True), linie=0.005)
        augenpaar((-0.025, h - 0.1), 0.145, 0.061, -d / 2 - 0.03, zustand, braue=20, blick=(-0.4, -0.05))
        if offen < 0.5:
            kiste((0, -d / 2 - 0.004, 0.165), (b - 0.045, 0.035, 0.27), stoff("#58cdbb", schatten=0.75), rund=0.02, linie=0.011)
            if zustand == "ko":
                mund((0, -d / 2 - 0.035, 0.17), 0.22, 0.1, "welle")
            else:
                rohr([(-0.13, -d / 2 - 0.035, 0.235), (0, -d / 2 - 0.05, 0.215), (0.13, -d / 2 - 0.035, 0.255)], 0.014, stoff(TINTE, matt=True), linie=0)
                for sx in (-0.04, 0.03):
                    kiste((sx, -d / 2 - 0.035, 0.198), (0.045, 0.012, 0.04), stoff("#ffffff", matt=True), rund=0.008, linie=0.007)
        else:
            kiste((0, -d / 2 - 0.004, 0.165), (b - 0.06, 0.03, 0.265), stoff("#123f45", matt=True), rund=0.03, linie=0.011)
            # Teller stehen wie Zähne im Korb
            for i in range(5):
                x = -0.15 + i * 0.075
                with gruppe((x, -d / 2 - 0.03, 0.19 + 0.006 * math.sin(TAU * t + i)), (90, 0, 0)):
                    zylinder((0, 0, 0), 0.052, 0.012, stoff("#ffffff", schatten=0.9), linie=0.007)
                    zylinder((0, 0, 0.012), 0.03, 0.004, stoff("#9fd0f0", matt=True), linie=0)
            rohr([(-0.19, -d / 2 - 0.05, 0.12), (0.19, -d / 2 - 0.05, 0.12)], 0.009, stoff("#dfe6ea"), linie=0.005)


def klappe_links(t):
    """Offene Klappe, 48 px nach links vor dem Gerät, als Zunge mit Besteck und Dampf. Ungedreht im Bild."""
    y = -0.2
    with gruppe((-0.26, y, 0.075), (0, 0, 0)):
        with gruppe((0, 0, 0), (0, 2.5 * math.sin(TAU * t), 0)):
            kiste((-0.24, 0, 0), (0.48, 0.24, 0.05), stoff("#58cdbb", schatten=0.72), rund=0.02)
            kiste((-0.24, -0.01, 0.027), (0.42, 0.18, 0.02), stoff("#e9604f", schatten=0.8), rund=0.008, linie=0.007)
            for i, x in enumerate((-0.4, -0.29, -0.18)):
                rohr([(x, 0, 0.03), (x - 0.01, 0, 0.12)], 0.011, stoff("#eef3f6", schatten=0.7), linie=0.007)
                if i == 1:
                    kugel((x - 0.012, 0, 0.155), (0.028, 0.012, 0.04), stoff("#eef3f6", schatten=0.7), linie=0.007)
                else:
                    for s in (-1, 0, 1):
                        rohr([(x - 0.01 + s * 0.018, 0, 0.12), (x - 0.01 + s * 0.018, 0, 0.175)], 0.007, stoff("#eef3f6"), linie=0.006)
    for i in range(3):
        p = (t + i / 3) % 1
        kugel((-0.36 + i * 0.13 + 0.02 * math.sin(TAU * p), y - 0.1, 0.22 + 0.2 * p), 0.045 * math.sin(math.pi * (0.15 + 0.8 * p)),
              durchsichtig("#ffffff", 0.75), linie=0)


def backofen(zustand="ruhe", t=0.0, beine=None):
    """0.60 × 0.64. Dunkelrot mit Kochfeld, Glut im Fenster als Maul."""
    b, d, h = 0.51, 0.24, 0.53
    glut = {"ruhe": 0.0, "warnung": 0.65 + 0.35 * math.sin(TAU * t), "aktiv": 1.0, "ko": 0.0}[zustand]
    if beine is None:
        schuhe(0.14, "#f2b134")
    else:
        glieder(0.14, d, 0.24, beine, "#f2b134")
    with gruppe((0, 0, 0.065 if beine is None else 0.26), (0, (1.5 if zustand != "ruhe" else 0.8) * math.sin(TAU * t), 0)):
        rumpf = misch("#c5303a", "#ff5a2c", glut * 0.6)
        kiste((0, 0, 0), (b, d, h), stoff(rumpf, schatten=0.62), rund=0.04, unten=True)
        kiste((0, 0, h - 0.005), (b + 0.015, d + 0.02, 0.035), stoff("#4a3b46"), rund=0.014, linie=0.013)
        kiste((0, -d / 2 + 0.005, h - 0.1), (b - 0.05, 0.05, 0.135), stoff("#5a4854"), rund=0.02, linie=0.011)
        augenpaar((-0.015, h - 0.105), 0.155, 0.064, -d / 2 - 0.03, zustand, braue=30, blick=(-0.4, -0.05),
                  farbe="#fff6d8" if glut < 0.4 else "#ffe27a", braue_farbe="#ffb02e" if glut > 0.4 else "#ffe9c9")
        for s in (-1, 1):
            kugel((s * 0.205 + 0.0, -d / 2 - 0.022, h - 0.12), 0.021, stoff("#f7efe4"), linie=0.008)
        rohr([(-0.2, -d / 2 - 0.045, 0.335), (0.2, -d / 2 - 0.045, 0.335)], 0.015, stoff("#e8e3dc", licht=0.6), linie=0.01)
        fenster = {0: "#3b1e22"}.get(glut, misch("#7a2413", "#ffb325", glut))
        kiste((0, -d / 2 - 0.002, 0.175), (0.41, 0.03, 0.245), stoff(misch("#8f1f2b", "#e23a1e", glut), schatten=0.8), rund=0.03, linie=0.011)
        kiste((0, -d / 2 - 0.012, 0.175), (0.35, 0.03, 0.185), stoff(fenster, matt=True), rund=0.03, linie=0.009)
        if zustand == "ko":
            mund((0, -d / 2 - 0.04, 0.175), 0.22, 0.09, "welle", strich="#ffe9c9")
        else:
            # gezackte Zahnreihe, dahinter Glut
            for i in range(5):
                x = -0.13 + i * 0.065
                platte([(x - 0.03, 0.262), (x + 0.03, 0.262), (x, 0.205)], 0.01, stoff("#fff6e6", matt=True), (0, -d / 2 - 0.035, 0), linie=0)
            for i in range(4):
                x = -0.105 + i * 0.07
                hoch = 0.05 + 0.07 * glut + 0.02 * math.sin(TAU * t + i * 2.1)
                platte([(x - 0.036, 0.09), (x + 0.036, 0.09), (x + 0.012 * math.sin(TAU * t + i), 0.09 + hoch)], 0.01,
                       stoff(misch("#d8501f", "#fff0a0", glut), matt=True), (0, -d / 2 - 0.032, 0), linie=0)


def hitze(t):
    """Hitzestoss 96 px nach links, flackernde Flammenzunge auf Trefferhöhe des Ofens."""
    y = -0.22
    for (laenge, hoehe, farbe, dy, linie) in ((0.93, 0.46, "#ff6a1f", 0.0, 0.02), (0.8, 0.31, "#ffb02e", -0.03, 0), (0.56, 0.17, "#fff2a8", -0.06, 0)):
        n = 26
        oben, unten = [], []
        for i in range(n + 1):
            u = i / n
            form = (math.sin(math.pi * min(1, u * 0.62 + 0.38)) ** 0.8) * (1 - u**5)
            zack = 0.17 * math.sin(u * 17 - TAU * t) * u
            oben.append((-0.27 - laenge * u, 0.29 + hoehe / 2 * form * (1 + zack)))
            unten.append((-0.27 - laenge * u, 0.29 - hoehe / 2 * form * (1 - zack)))
        platte(oben + unten[-2::-1], 0.01, stoff(farbe, matt=True), (0, y + dy, 0), linie=linie, spitz=True)
    for i in range(4):
        p = (t + i / 4) % 1
        kugel((-0.45 - 0.72 * p, y - 0.08, 0.36 + 0.14 * math.sin(i * 2.4) + 0.08 * p), 0.026 * (1 - p) + 0.006, stoff("#fff2a8", matt=True), linie=0.007)


def sternchen(t, z, r=0.25, farbe="#ffd93d"):
    """Drei Sterne kreisen über dem Kopf."""
    for i in range(3):
        w = TAU * (t / 3 + i / 3)
        x, y = r * math.cos(w), 0.12 * math.sin(w)
        g = 0.85 - 0.25 * math.sin(w)
        platte(stern_umriss(0.066 * g, 0.03 * g), 0.02, stoff(farbe, schatten=0.85), (x, y - 0.1, z + 0.03 * math.sin(w)), (0, 40 * math.sin(w), 0), linie=0.012, rund=0.006)


BAU = {"waschmaschine": waschmaschine, "tumbler": tumbler, "geschirrspueler": geschirrspueler, "backofen": backofen}


def geraet_stellen(name, ort, drehung=DREHUNG, groesse=1.0, zustand="ruhe", t=0.0, beine=None, neigen=0.0):
    """Für die Geschichte: ganzes Gerät mit Beinen an einen Ort stellen."""
    with gruppe(ort, (0, neigen, drehung), groesse):
        BAU[name](zustand, t, beine=beine)


BILD = (256, 256)
BREIT = (512, 256)


def geraet_bilder(name):
    phasen = {"ruhe": 6, "ko": 6}
    if name == "backofen":
        phasen.update(warnung=4, aktiv=6)
    if name == "geschirrspueler":
        phasen["aktiv"] = 6
    aus = {}
    for zustand, n in phasen.items():
        sprite = name if zustand == "ruhe" else f"{name}_{zustand}"
        for i in range(n):
            t = i / n
            szene()
            if zustand == "ko":
                # umgekippt, leicht gestaucht
                with gruppe((0.0, 0, 0), (0, 0, 0), (1.06, 1, 0.8)):
                    with gruppe((0.0, 0, 0.012), (0, 7 + 1.5 * math.sin(TAU * t), DREHUNG)):
                        BAU[name]("ko", 0.0)
                sternchen(t, 0.62)
            else:
                with gruppe((0, 0, 0), (0, 0, DREHUNG)):
                    BAU[name](zustand, t)
                if zustand == "aktiv":
                    (hitze if name == "backofen" else klappe_links)(t)
            bild(f"objekte/{sprite}_{i}", BREIT if zustand == "aktiv" else BILD, neigung=6)
        aus[sprite] = (n, {"ruhe": 10, "ko": 10, "warnung": 12, "aktiv": 14}[zustand])
    return aus


# --- Sammelbares ------------------------------------------------------------------------------


def knochen(material=None):
    m = material or stoff("#f7dda4", schatten=0.74, licht=0.5)
    a = 0.085
    klumpen([(s * a, 0, q * 0.034, 0.045) for s in (-1, 1) for q in (-1, 1)]
            + [(-a + 2 * a * i / 8, 0, 0, 0.034) for i in range(9)], m, koernung=0.009, linie=0.026)


def kuschelkissen(farbe="#f26d8f", hell="#ffd0da"):
    """0.40 × 0.32, rosa mit aufgesticktem Herz."""
    polster((0, 0, 0), (0.37, 0.18, 0.29), stoff(farbe, schatten=0.72, licht=0.35), ecken=0.5, zipfel=0.1, linie=0.017)
    platte(herz_umriss(0.15), 0.02, stoff(hell, matt=True), (0, -0.09, 0.0), linie=0)


def sammeln():
    for i in range(8):
        szene()
        t = i / 8
        with gruppe((0, 0, 0.14), (0, -35 + 6 * math.sin(TAU * t), 28 * math.sin(TAU * t))):
            knochen()
        bild(f"objekte/knochen_{i}", (128, 128), neigung=4)
        szene()
        with gruppe((0, 0, 0.165), (0, 5 * math.sin(TAU * t), 14 * math.cos(TAU * t))):
            kuschelkissen()
        bild(f"objekte/kissen_{i}", (128, 128), neigung=4)
    return {"knochen": (8, 10), "kissen": (8, 10)}


# --- Trampoline und Plattformen ---------------------------------------------------------------


def sofa(b=1.18, h=0.46, farbe="#d9c7a6", decke=True):
    """Beiges Polstersofa, flach genug, dass die Sitzfläche die Sprungfläche ist."""
    dunkel = "#b59f7b"
    for s in (-1, 1):
        for y in (-0.12, 0.12):
            zylinder((s * (b / 2 - 0.1), y, 0), 0.02, 0.06, stoff("#7a4a2c"), radius2=0.028, linie=0.011)
    kiste((0, 0.02, 0.05), (b - 0.1, 0.36, 0.17), stoff(farbe), rund=0.05, unten=True)
    kiste((0, 0.17, 0.1), (b - 0.16, 0.12, h - 0.11), stoff(dunkel), rund=0.055, unten=True)
    for i in range(3):
        w = (b - 0.26) / 3
        kiste((-w + i * w, -0.03, 0.2), (w - 0.006, 0.34, 0.17), stoff(farbe, licht=0.4), rund=0.075, unten=True, linie=0.012)
    for s in (-1, 1):
        kiste((s * (b / 2 - 0.075), -0.01, 0.05), (0.13, 0.38, h - 0.09), stoff(farbe), rund=0.06, unten=True)
    if decke:
        fall = tuch(lambda u, v: (0.02 + 0.32 * u + 0.012 * math.sin(v * 9), -0.225 + 0.022 * math.sin(u * 22) + 0.3 * max(0, v - 0.7) / 0.3,
                                  0.07 + 0.325 * min(1, v / 0.7) + 0.008 * math.sin(u * 13)), stoff("#2f4a8a"), 0.018, linie=0.012)
        return fall


def liegestuhl(b=1.16):
    """Mintgrüner Liegestuhl: Stahlrohr mit gespanntem Stoff."""
    holz = stoff("#e9e4da", schatten=0.7)
    y0, y1 = -0.16, 0.16
    for y in (y0, y1):
        rohr([(-b / 2 + 0.06, y, 0.435), (0, y, 0.41), (b / 2 - 0.2, y, 0.43), (b / 2 - 0.03, y, 0.53)], 0.018, holz, linie=0.012)
        for x0, x1 in ((-0.46, -0.36), (0.33, 0.2)):
            rohr([(x0, y, 0.02), (x1, y, 0.42)], 0.017, holz, linie=0.012)
    m = stoff("#6fd8b4", schatten=0.76, licht=0.0, muster=("streifen", "#a5efd3", 11, 0, 0.45))

    def fn(u, v):
        x = -b / 2 + 0.05 + u * (b - 0.08)
        hang = 0.035 * math.sin(math.pi * min(1, u / 0.8)) if u < 0.8 else 0
        kopf = 0.11 * max(0, (u - 0.74) / 0.26) ** 1.1
        return (x, y0 - 0.02 + v * (y1 - y0 + 0.04), 0.475 - hang + kopf)

    tuch(fn, m, 0.045, nu=50, nv=6)
    rohr([(b / 2 - 0.09, y0, 0.55), (b / 2 - 0.09, y1, 0.55)], 0.04, stoff("#ffffff"), linie=0.012)


FLUEGEL = (  # Umriss des rechten Flügels, Wurzel bei 0/0: Bug, Spitze, dann vier Schwungfedern zurück
    ((0.0, 0.035), (0.07, 0.095), (0.15, 0.125), (0.24, 0.13), (0.33, 0.115), (0.385, 0.08), (0.37, 0.045), (0.325, 0.028), (0.32, 0.002), (0.26, -0.002),
     (0.255, -0.02), (0.235, -0.038), (0.17, -0.025), (0.165, -0.05), (0.14, -0.062), (0.07, -0.04), (0.0, -0.035)),
    ((0.0, 0.03), (0.07, 0.08), (0.15, 0.105), (0.215, 0.095), (0.205, 0.07), (0.16, 0.06), (0.165, 0.035), (0.145, 0.02), (0.095, 0.025), (0.09, 0.0), (0.06, -0.012), (0.0, -0.02)),
)


def fluegel(t, x=0.52, z=0.11):
    """Zwei weisse Flügelchen aussen am Brett. Sie halten in der Luft, was sonst grundlos schweben würde."""
    schlag = 18 * math.sin(TAU * t)
    for s in (-1, 1):
        for lage, umriss in enumerate(FLUEGEL):
            # Beim Abschlag biegt sich die Spitze nach oben, beim Aufschlag nach unten
            bug = 0.35 * math.cos(TAU * t)
            punkte = [(s * px, pz - bug * px * px) for px, pz in umriss]
            platte(punkte if s > 0 else punkte[::-1], 0.03, stoff("#ffffff" if lage else "#eef4fb", schatten=0.88), (s * x, -0.19 - 0.03 * lage, z), (0, -s * schlag, 0), rund=0.006, linie=0.012)


def buegelbrett(t=0.0):
    """Fliegendes Bügelbrett, 1.44 × 0.24: Oberkante ist die Lauffläche."""
    umriss = []
    for i in range(25):
        a = -math.pi / 2 + math.pi * i / 24
        umriss.append((0.42 + 0.29 * math.cos(a), 0.16 * math.sin(a)))
    umriss += [(-0.62, 0.16), (-0.70, 0.1), (-0.70, -0.1), (-0.62, -0.16)]
    # Umriss liegt in der Bodenebene
    platte(umriss, 0.075, stoff("#4f8fe0", schatten=0.7, muster=("punkte", "#dcecff", 9, 0.0)), (0, 0, 0.19), (90, 0, 0), rund=0.03)
    for s in (-1, 1):
        rohr([(-0.42 * s, 0, 0.13), (0.1 * s, 0, 0.055), (0.34 * s, 0, 0.05)], 0.016, stoff("#dfe4ea"), linie=0.011)
    for i in range(3):
        p = (t + i / 3) % 1
        for s in (-1, 1):
            kugel((s * (0.42 - 0.03 * i), -0.05, 0.05 - 0.07 * p), 0.05 * (1 - p * 0.8), stoff("#ffffff", schatten=0.88), linie=0.008)


def surfbrett(_t=0.0):
    """Pinkes Surfbrett."""
    n = 40
    u = []
    for i in range(n):
        a = TAU * i / n
        c, s = math.cos(a), math.sin(a)
        u.append((0.71 * c, 0.17 * math.copysign(abs(s) ** 0.75, s) * (1 - 0.12 * c)))
    platte(u, 0.085, stoff("#f0459b", schatten=0.7), (0, 0, 0.19), (90, 0, 0), rund=0.038)
    platte([(x * 0.86, y * 0.72) for x, y in u], 0.01, stoff("#ff8cc4", matt=True), (0, 0, 0.234), (90, 0, 0), linie=0)
    kiste((0, 0, 0.238), (1.16, 0.022, 0.008), stoff("#ffffff", matt=True), rund=0, linie=0)
    platte([(-0.6, 0.0), (-0.47, 0.0), (-0.52, -0.13), (-0.6, -0.13)], 0.03, stoff("#8a2ec0"), (0, 0, 0.16), linie=0.012)


def schlitten(_t=0.0):
    """Holzschlitten mit roten Kufen."""
    for y in (-0.12, 0.12):
        rohr([(-0.64, y, 0.035), (0.45, y, 0.03), (0.62, y, 0.07), (0.69, y, 0.16), (0.62, y, 0.2)], 0.02, stoff("#d23c3c"), linie=0.013)
        for x in (-0.42, 0.0, 0.38):
            kiste((x, y, 0.105), (0.04, 0.03, 0.13), stoff("#9a6236"), rund=0.01, linie=0.01)
    for y in (-0.13, -0.045, 0.045, 0.13):
        kiste((-0.02, y, 0.2), (1.3, 0.075, 0.045), stoff("#d79a55", muster=("holz", "#c78743", 6, 1)), rund=0.018, linie=0.012)


def sofas():
    for name, fn in (("sofa", sofa), ("sofa_garten", liegestuhl)):
        szene()
        fn()
        bild(f"objekte/{name}_0", (320, 192), neigung=12)
    return {"sofa": (1, 1), "sofa_garten": (1, 1)}


def plattformen():
    aus = {}
    for name, fn in (("plattform", buegelbrett), ("plattform_bach", surfbrett), ("plattform_berge", schlitten)):
        for i in range(6):
            szene()
            fn(i / 6)
            fluegel(i / 6)
            bild(f"objekte/{name}_{i}", (416, 160), neigung=10)
        aus[name] = (6, 10)
    return aus


def gefaltete_decke():
    """Weiche Kuscheldecke: zwei bauschige Lagen, darüber fällt die oberste vorne in Falten herab."""
    m = stoff("#9cc4e8", schatten=0.74, rausch=0.12, skala=30)
    hell = stoff("#e8f5ff", schatten=0.84)
    polster((0.0, 0.02, 0.075), (0.78, 0.36, 0.17), stoff("#86b1da", schatten=0.76), ecken=0.45, zipfel=0.02)
    polster((0.01, 0.02, 0.175), (0.74, 0.34, 0.16), hell, ecken=0.45, zipfel=0.02)
    halb, b, r, hoch = 0.33, 0.13, 0.07, 0.29

    def fn(x, t, vor=0.0):
        """x: quer, t: Weg über die Decke von hinten (negativ) nach vorne. vor: Abstand vor dem Stoff für Aufnäher."""
        weg = max(0, abs(t) - b)
        w = min(weg / r, math.pi / 2)
        rest = max(0, weg - r * math.pi / 2)
        aus, ab = r * math.sin(w) + 0.1 * rest, r * (1 - math.cos(w)) + rest
        tief = min(1, ab / 0.22)
        falte = tief * (0.026 * math.sin(x * 33 + 0.5) + 0.011 * math.sin(x * 71 + 2))
        kuppe = 0.028 * math.cos(x / halb * 1.4) * (1 - tief) - 0.05 * abs(x / halb) ** 5
        kuppe += (1 - tief) * 0.006 * math.sin(x * 19 + t * 14)
        ab *= 1 + 0.07 * math.sin(x * 15 + 1)
        s = 1 if t > 0 else -1
        return (x * (1 + 0.09 * tief), -s * (max(-b, min(b, t)) * s + aus + falte) - vor, hoch - ab + kuppe + vor * 1.1)
    lang = b + r * math.pi / 2 + 0.12
    tuch(lambda u, v: fn(halb * (2 * u - 1), -b - 0.12 + (lang + b + 0.12) * v), m, 0.034, nu=90, nv=50)
    for x0, x1 in ((0.13, 0.195), (0.225, 0.248)):
        tuch(lambda u, v, x0=x0, x1=x1: fn(x0 + (x1 - x0) * u, -b - 0.12 + (lang + b + 0.12) * v, 0.019), hell, 0.004, nu=8, nv=50, linie=0)
    # Heller Saum an der fallenden Kante
    tuch(lambda u, v: fn(halb * (2 * u - 1), lang - 0.04 + 0.036 * v, 0.02), hell, 0.004, nu=90, nv=3, linie=0)
    # Aufgenähtes Herz, folgt dem Fall des Stoffs
    umriss = herz_umriss(0.16)
    n = len(umriss)
    tuch(lambda u, v: fn(-0.08 + umriss[round(u * n) % n][0] * v, 0.245 - umriss[round(u * n) % n][1] * v, 0.023), stoff("#ffffff", matt=True), 0.004, nu=n, nv=6, linie=0)


def decke():
    szene()
    gefaltete_decke()
    bild("objekte/decke_0", (256, 192), neigung=16)
    return {"decke": (1, 1)}


# --- Schneeball -------------------------------------------------------------------------------


def schneeball(t=0.0):
    """0.96 × 0.96. Rollt nach rechts: Schnee, Zweig und Steine laufen im Kreis, das Gesicht bleibt aufrecht und wippt."""
    r = 0.44
    schnee, spur = stoff("#f6fbff", schatten=0.82), stoff("#b3cde8", matt=True)
    with gruppe((0, 0, 0.485)):
        with gruppe((0, 0, 0), (0, 360 * t, 0)):
            z = random.Random(5)
            beulen = [(0, 0, 0, (r, 0.34, r))]
            for i in range(13):
                w = TAU * (i + 0.3 * z.random()) / 13
                g = z.uniform(0.085, 0.125)
                beulen.append(((r + 0.018 - g * 0.72) * math.cos(w), -0.03, (r + 0.018 - g * 0.72) * math.sin(w), g))
            klumpen(beulen, schnee, koernung=0.018)
            # Aufgerollte Schneelage, dazu Mitgerissenes: So ist die Drehung zu sehen
            for start, lang, q in ((0.3, 1.2, 0.375), (2.3, 1.3, 0.36), (4.4, 1.2, 0.38)):
                bogen = [start + lang * k / 8 for k in range(9)]
                rohr([(q * math.cos(w), -0.2, q * math.sin(w)) for w in bogen], [0.004 + 0.013 * math.sin(math.pi * k / 8) for k in range(9)], spur, linie=0, je=2)
            rohr([(-0.2, -0.29, -0.25), (-0.26, -0.27, -0.29), (-0.33, -0.23, -0.31)], [0.02, 0.018, 0.012], "#8a5a3c", linie=0.01, je=2)
            rohr([(-0.26, -0.27, -0.29), (-0.32, -0.26, -0.24)], [0.013, 0.008], "#8a5a3c", linie=0.009, je=1)
            for w, g in ((1.05, 0.032), (1.3, 0.022)):
                kugel((0.35 * math.cos(w), -0.25, 0.35 * math.sin(w)), (g, 0.02, g * 0.8), stoff("#8391aa"), linie=0.009)
            with gruppe((0.36, -0.22, -0.13), (0, 60, 0)):
                platte([(0, -0.05), (0.03, 0), (0, 0.055), (-0.03, 0)], 0.012, stoff("#e39a3c"), linie=0.009, spitz=True)
        # Der Blick geht voraus zu Ronja
        with gruppe((0.03, 0, 0), (0, 5 * math.sin(TAU * t), 0)):
            y = -0.35
            augenpaar((0.02, 0.1), 0.215, 0.088, y, "ruhe", braue=20, blick=(0.36, -0.08), braue_farbe="#5a7bab", iris="#2c4a7a")
            mund((0.03, y - 0.04, -0.165), 0.24, 0.115, farbe="#3d5f96", strich="#2c4a7a")
            for s in (-1, 1):
                kugel((0.02 + s * 0.215, y + 0.02, -0.035), (0.04, 0.012, 0.026), stoff("#ffb3c1", matt=True), linie=0)


def schneeball_ko(t=0.0):
    """Zerplatzt zu einem Häufchen, das Gesicht guckt verdattert heraus."""
    schnee = stoff("#f6fbff", schatten=0.82)
    w = math.sin(TAU * t)
    haufen = [(x, 0, q, r) for x, q, r in ((-0.32, 0.09, 0.12), (-0.16, 0.16, 0.18), (0.03, 0.22, 0.22), (0.2, 0.14, 0.17), (0.35, 0.08, 0.11))]
    klumpen([*haufen, (0, 0, 0.07, (0.4, 0.2, 0.08))], schnee, koernung=0.021)
    for x, q, r in ((-0.43, 0.05, 0.05), (0.44, 0.045, 0.045), (-0.36, 0.33, 0.05), (0.37, 0.36, 0.055), (0.2, 0.47, 0.035), (-0.2, 0.46, 0.04)):
        klumpen([(x, -0.1, q + (0.02 * w if q > 0.1 else 0), r), (x + r * 0.6, -0.1, q + (0.02 * w if q > 0.1 else 0) + r * 0.3, r * 0.6)], schnee, koernung=0.012, linie=0.013)
    with gruppe((0.02, 0, 0.23), (0, 3 * w, 0)):
        augenpaar((0, 0.05), 0.19, 0.075, -0.24, "ko")
        mund((0, -0.31, -0.08), 0.17, 0.08, "welle", strich="#2c4a7a")
    sternchen(t, 0.86, 0.28)


def schneebaelle():
    for i in range(8):
        szene()
        schneeball(i / 8)
        bild(f"objekte/schneeball_{i}", BILD, neigung=6)
    for i in range(6):
        szene()
        schneeball_ko(i / 6)
        bild(f"objekte/schneeball_ko_{i}", BILD, neigung=6)
    return {"schneeball": (8, 10), "schneeball_ko": (6, 10)}


# --- Ablauf -----------------------------------------------------------------------------------

TEILE = {
    **{n: (lambda n=n: geraet_bilder(n)) for n in BAU},
    "sammeln": sammeln, "sofas": sofas, "plattformen": plattformen, "decke": decke, "schneeball": schneebaelle,
}


def packen():
    """Je ein Atlas für den Schneeball und für alles Übrige, aus allen vorhandenen Einzelbildern, dazu der Manifest-Teil."""
    import json

    liste = json.loads((ARBEIT / "objekte.json").read_text())
    for blatt in ("objekte", "schneeball"):
        teil = {s: w for s, w in liste.items() if s.startswith("schneeball") == (blatt == "schneeball")}
        if not teil:
            continue
        seiten = atlas(blatt, {f"{s}_{i}": ARBEIT / "objekte" / f"{s}_{i}.png" for s, (n, _) in teil.items() for i in range(n)})
        if len(seiten) != 1:
            raise SystemExit(f"{blatt}: mehr als eine Atlasseite")
        teil_schreiben("welt", {"sprites": {
            s: {"atlas": seiten[0], "frames": [f"{s}_{i}" for i in range(n)], "fps": fps} for s, (n, fps) in teil.items()
        }})


if __name__ == "__main__":
    import json

    ARBEIT.mkdir(parents=True, exist_ok=True)
    merk = ARBEIT / "objekte.json"
    liste = json.loads(merk.read_text()) if merk.exists() else {}
    for teil in gewaehlt(TEILE):
        liste.update(TEILE[teil]())
        merk.write_text(json.dumps(liste))
    packen()
