"""Die fünf Kapitelbilder vor den Levels, 1600 × 900. Texte dazu in docs/spec.md §13.
Auf breiten Handys zeigt das Spiel nur die mittleren 60 Prozent der Höhe, dort liegt alles Wichtige.

grafik/blender.sh grafik/kapitel.py [1 2 3 4 5] [--probe]
--probe: halbe Grösse und grob in den Arbeitsordner, ohne etwas auszuliefern.
"""
import math
import random
import sys

from PIL import Image

import hund
from formen import TAU, bild, gewaehlt, grasbueschel, gruppe, kiste, klumpen, kugel, misch, perspektive, platte, ring, rohr, stein, stimmung, stoff, szene, tuch, verlauf
from geraete import geraet_stellen, schneeball, surfbrett
from geschichte import GROESSE, boden, decke_tragen, himmel, staub, strich, vordergras
from haus import dorfhaus, fenster, haus
from hund_einsatz import hund_einsetzen
from packen import teil_schreiben, webp
from welten import (
    HERBST, blume, blumenkuebel, busch, farn, gipfel, herbstblatt, laubbaum, pilz, schilf, tanne, wolke, zaun,
)


def maul_ort(name, pose, phase, ort, drehung, groesse, **werte):
    """Wo ein mit denselben Angaben eingesetzter Hund etwas im Maul hält: vorn an den Lefzen."""
    d = hund.daten(name)
    k, achsen = hund.skelett(d, {**hund.pose(pose, phase), **werte})[1]["kopf"]
    p = (k + achsen @ (hund.v(0.1 + 1.05 * d["masse"]["schnauze"], 0, -0.075) * d["masse"]["kopf"])) * groesse * d["groesse"]
    w = math.radians(drehung)
    return (ort[0] + p[0] * math.cos(w) - p[1] * math.sin(w), ort[1] + p[0] * math.sin(w) + p[1] * math.cos(w), ort[2] + p[2])


def windstrich(punkte, dick=0.016, farbe="#ffffff"):
    """Geschwungene Windlinie, an beiden Enden dünn."""
    n = len(punkte) - 1
    rohr(punkte, [0.004 + dick * math.sin(math.pi * i / n) for i in range(n + 1)], stoff(farbe, matt=True), linie=0, je=6)


def boe(x, z, b, y, start=0):
    """Eine Böe: lange Welle mit eingerolltem Ende."""
    p = [(x + b * t, y, z + 0.05 * math.sin(t * 5 + start)) for t in [k / 6 for k in range(7)]]
    ex, _, ez = p[-1]
    p += [(ex + 0.12 * math.sin(w), y, ez + 0.12 - 0.12 * math.cos(w)) for w in (0.9, 1.9, 2.9, 3.9, 4.8)]
    windstrich(p)


def garten():
    """Hera zeigt Ronja, wie man die Ohren in den Wind hält. Hinter ihnen klettern die Geräte mit der Decke über den Zaun."""
    himmel([(-2, "#e9f6ee"), (6, "#bfe5f7"), (22, "#5fb2e8")])
    perspektive((0.0, -9.0, 1.7), (0.0, 0, 1.12), 46)
    for i, (x, z, g) in enumerate(((-6, 12.0, 2.8), (7, 13.0, 3.0))):
        wolke(x, z, g, y=45, start=i + 3)
    boden("#86c653")
    stimmung("#d8edf0", 0.42, "#6c7a78", 1.6)
    with gruppe((0, 24, 0), groesse=2.2):
        for i in range(12):
            busch((-9 + i * 1.6, 0, 0), 1.9, 1.3 + 0.3 * (i % 3), ("#7fb566", "#6fa35a", "#93bf6a")[i % 3], i)
    stimmung("#e2eff0", 0.16, "#4a3a34", 1.2)
    haus((-3.7, 11, 0), 1.0, 14)
    stimmung("#e2eff0", 0.08, "#3a2a24", 1.1)
    laubbaum((5.0, 7, 0), 4.0, "#79bd4c", 3)
    stimmung()
    # Der Backofen ist schon fast drüben, die anderen sind mit der Decke mitten im Klettern
    y = 1.5
    geraet_stellen("tumbler", (0.52, y + 0.55, 0.55), -24, 1.35, beine=0.8, neigen=-8)
    # Mit den Schuhen auf der Zaunkante, die äussere Hand hält sich daran fest
    geraet_stellen("geschirrspueler", (1.38, y - 0.02, 0.95), -14, 1.35, neigen=-7)
    geraet_stellen("waschmaschine", (2.92, y - 0.02, 0.95), -14, 1.35, neigen=7)
    geraet_stellen("backofen", (3.72, y + 0.5, 0.4), -26, 1.35, beine=0.6, neigen=8)
    zaun(-6.2, 6.2, 0, 0.95, y, abstand=0.28, ueber=1)
    decke = stoff("#9cc8ee", schatten=0.74)

    def ueberhang(u, v, vor=0.0):
        """Die Decke liegt über dem Zaun: vorn fällt sie herunter, hinten ziehen die Geräte."""
        x = 1.62 + 1.05 * u + 0.03 * math.sin(v * 7)
        falte = 0.035 * math.sin(u * 16) * (1 - v)
        return (x, y - 0.42 - vor + falte + 0.5 * max(0, v - 0.72) / 0.28, 0.3 + 0.78 * min(1, v / 0.72) + 0.04 * math.sin(u * 9) * (1 - v))
    tuch(ueberhang, decke, 0.035, nu=60, nv=30)
    for v0, v1 in ((0.07, 0.14), (0.19, 0.22)):
        tuch(lambda u, v, v0=v0, v1=v1: ueberhang(u, v0 + (v1 - v0) * v, 0.024), stoff("#e8f5ff", matt=True), 0.004, nu=60, nv=2, linie=0)
    handschuh = stoff("#ffffff", schatten=0.86)
    for x, schulter in ((1.78, 1.66), (2.52, 2.59)):
        rohr([(schulter, y - 0.05, 1.5), (schulter + 0.6 * (schulter - x), y - 0.32, 1.32), (x, y - 0.36, 1.12)], 0.043, "#4a3a3c", linie=0.015)
        kugel((x, y - 0.38, 1.1), (0.1, 0.08, 0.075), handschuh, linie=0.014)
    for x, schulter, s in ((0.93, 1.03, -1), (3.38, 3.24, 1)):
        rohr([(schulter, y - 0.1, 1.42), (x + 0.1 * s, y - 0.16, 1.3), (x, y - 0.12, 1.03)], 0.043, "#4a3a3c", linie=0.015)
        kugel((x, y - 0.08, 0.99), (0.1, 0.11, 0.06), handschuh, linie=0.014)
        for k in range(3):
            fx = x + (k - 1) * 0.062
            rohr([(fx, y - 0.13, 1.0), (fx, y - 0.19, 0.97), (fx, y - 0.19, 0.87)], 0.033, handschuh, linie=0.011)
    busch((-3.6, 1.0, 0), 1.2, 0.7, "#6fb445", 5, "#f7a8c0")
    hund_einsetzen("hera", "steh", (-2.05, 0, 0), -20, 1.75, kopf=(-30, 14, 0), ohr=(1.0, 1.0), rute=(118, -80, 0), maul=0.7)
    hund_einsetzen("ronja", "steh", (0.05, -0.15, 0), -152, 1.75, kopf=(42, 10, 0), ohr=(1.12, 1.12), ohr_lang=1.15, maul=0.9)
    for x, z, b, s in ((-3.6, 2.2, 1.3, 0), (-1.5, 2.05, 1.2, 2), (-3.5, 0.75, 0.6, 1)):
        boe(x, z, b, -0.5, s)
    vordergras(4, -3.8)
    for i, (x, f) in enumerate(((-1.9, "#ffffff"), (-1.6, "#ffe27a"), (1.4, "#f7a8c0"), (1.75, "#ffffff"))):
        blume((x, -3.85, 0.0), 0.46, f, start=i)


def wald():
    """Gaius und Ronja staunen über den Aufwind, der die Blätter hochträgt. Hinten rennen die Geräte davon."""
    himmel([(-2, "#fdf1cf"), (5, "#fbe6b8"), (20, "#d3e2d2")])
    perspektive((0.0, -9.0, 1.6), (0.0, 0, 1.16), 46)
    boden("#c9954e", ("flecken", "#bd8743", 1.6, 0.55))
    stimmung("#faeac6", 0.55, "#b59a74", 1.0)
    r = random.Random(3)
    for i in range(15):
        x = -13 + i * 1.9 + r.uniform(-0.5, 0.5)
        rohr([(x, 22, 0), (x + 0.1, 22, 5), (x, 22, 11)], [0.34, 0.26, 0.2], stoff("#8a6a52"), linie=0)
    with gruppe((0, 24, 0), groesse=2.4):
        for i in range(12):
            busch((-9 + i * 1.6, 0, 0), 1.9, 1.0 + 0.3 * (i % 3), HERBST[i % 5], i)
    stimmung("#faeac6", 0.22, "#5a4030", 1.2)
    for i, (x, h) in enumerate(((-6.2, 4.6), (5.9, 5.0), (3.6, 3.9))):
        laubbaum((x, 9 + i, 0), h, HERBST[(i * 2) % 5], i + 3)
    tanne((-3.6, 10, 0), 3.2, "#6f9258", 3)
    stimmung("#faeac6", 0.08, "#3a2a24", 1.0)
    for i, n in enumerate(("backofen", "geschirrspueler", "waschmaschine", "tumbler")):
        geraet_stellen(n, (2.75 + 0.86 * i, 6.5, 0.0), 28, 1.15, beine=i * 0.27, neigen=8)
    decke_tragen((4.04, 6.5, 0.0), 1.15, (3.61 - 0.27 * 1.15, 4.47 + 0.33 * 1.15))
    stimmung()
    # Dicker Stamm am linken Rand als Rahmen
    rohr([(-3.75, 0.8, -0.1), (-3.65, 0.8, 1.6), (-3.8, 0.8, 4.4)], [0.42, 0.32, 0.3], stoff("#7d5a43", schatten=0.7, muster=("holz", "#6d4c38", 6, 0, 0.3)))
    # Aufwind: Spirale aus Windlinien und Blättern, unten schmal, oben breit
    mx, my = 0.95, 0.6

    def wirbel(t, versatz):
        w = TAU * (1.9 * t + versatz)
        q = 0.28 + 0.5 * t
        return (mx + q * math.cos(w), my + q * 0.6 * math.sin(w), 0.12 + 3.1 * t)
    for k in range(3):
        for a, b in ((0.02, 0.3), (0.36, 0.62), (0.68, 0.96)):
            windstrich([wirbel(a + (b - a) * i / 10, k / 3) for i in range(11)], 0.02)
    for i in range(34):
        t = (i + 0.5) / 34
        x, y, z = wirbel(t, i * 0.382)
        herbstblatt((x + r.uniform(-0.1, 0.1), y - 0.1, z), r.uniform(0.17, 0.25), HERBST[i % 5], r.uniform(-90, 90))
    for i in range(22):
        w, q = TAU * i * 0.382, 0.2 + 0.45 * r.random()
        herbstblatt((mx + q * math.cos(w), my - 0.1 + 0.5 * q * math.sin(w), 0.02), 0.19, HERBST[i % 5], r.uniform(-90, 90), liegt=-50)
    hund_einsetzen("gaius", "sitz", (-2.4, 0.35, 0), -34, 1.72, kopf=(-14, 20, 0), maul=0.7)
    hund_einsetzen("ronja", "steh", (-0.85, -0.3, 0), -22, 1.8, kopf=(-26, 20, 0), ohr=(0.9, 0.9), maul=0.9)
    for i in range(26):
        x, y = r.uniform(-3.6, 3.6), r.uniform(-2.6, 2.0)
        if -1.8 < x < 0.1 and -1.4 < y < 0.0:
            y -= 1.2  # nichts vor Ronjas Pfoten
        herbstblatt((x, y, 0.02), 0.17, HERBST[i % 5], r.uniform(-90, 90), liegt=-65)
    for i, (x, h) in enumerate(((-2.5, 0.75), (-0.9, 0.5), (2.35, 0.7))):
        farn((x, -3.4, -0.1), h, ("#8aa648", "#b5a044", "#7d9c46")[i], i)
    pilz((0.9, -3.0, 0.0), 0.3)
    pilz((1.2, -3.1, 0.0), 0.2)


def schwimmweste(ort, dreh, g=1.0):
    """Leere Schwimmweste an ihrem Tragegriff, ort ist der Griff. Vorn offen: Kragen, zwei Gurte mit Schnallen."""
    gelb, sw = stoff("#f2d21b", schatten=0.76), stoff("#1e1d20", matt=True)
    with gruppe(ort, dreh, g):
        ring((0, 0, -0.1), 0.1, 0.022, sw, (90, 0, 0), linie=0.012)
        with gruppe((0, 0, -0.1)):
            umriss = [(-0.17, -0.1), (0.17, -0.1), (0.26, -0.16), (0.24, -0.34), (0.31, -0.42), (0.3, -0.78), (-0.3, -0.78), (-0.31, -0.42), (-0.24, -0.34), (-0.26, -0.16)]
            platte(umriss, 0.2, gelb, rund=0.05, linie=0.02)
            platte([(-0.12, -0.092), (0.12, -0.092), (0.07, -0.25), (0.0, -0.29), (-0.07, -0.25)], 0.02, sw, (0, -0.105, 0), linie=0)
            for z in (-0.48, -0.65):
                kiste((0, 0, z), (0.63, 0.225, 0.055), sw, rund=0.01, linie=0)
                kiste((0, -0.12, z), (0.09, 0.03, 0.075), stoff("#c9ccd2", matt=True), rund=0.01, linie=0.01)
            kiste((0, -0.105, -0.55), (0.014, 0.01, 0.44), sw, rund=0, linie=0)


def bach():
    """Yuki bringt Ronja die Schwimmweste, auf dem Fluss treiben die Geräte auf einem Surfbrett davon."""
    himmel([(-2, "#e4f2f4"), (6, "#bfe1f2"), (22, "#74b9e6")])
    perspektive((0.0, -9.0, 1.9), (0.0, 0, 1.12), 46)
    for i, (x, z, g) in enumerate(((-9, 12.5, 3.0), (6, 13.5, 2.6))):
        wolke(x, z, g, y=45, start=i + 7)
    kiste((0, 10, -0.5), (60, 60, 1.0), verlauf([(-0.1, "#4fb4e6"), (0.0, "#6cc4ec")]), rund=0, linie=0)
    stimmung("#d5e8f0", 0.5, "#7f9aa0", 1.2)
    for x, q in ((-13, 10), (3, 12), (17, 10)):
        kugel((x, 40, -4.5), (q * 1.2, 3, q), stoff("#6d9f62", matt=True), linie=0, fein=4)
    stimmung("#dceef4", 0.25, "#5c6a50", 1.2)
    with gruppe((0, 22, 0), groesse=2.0):
        for i in range(14):
            busch((-9 + i * 1.4, 0, -0.05), 1.7, 0.75 + 0.25 * (i % 3), ("#79ad5e", "#8dbb66", "#6da35a")[i % 3], i + 40)
    stimmung()
    r = random.Random(4)
    for i in range(34):
        y = r.uniform(2.6, 17)
        kugel((r.uniform(-9, 9), y, 0.01), (r.uniform(0.25, 0.7), 0.05, 0.004), stoff("#e8f7fc", matt=True), linie=0, fein=0.5)
    # Das Brett mit den Geräten
    bx, by = 2.95, 5.6
    with gruppe((bx, by, -0.18), (0, -2, 0), (2.75, 2.75, 1.5)):
        surfbrett()
    for i, n in enumerate(("backofen", "geschirrspueler", "waschmaschine", "tumbler")):
        geraet_stellen(n, (bx - 1.4 + 0.93 * i, by, 0.14), -24, 1.12, beine=(0.0, 0.5, 0.02, 0.48)[i])
    decke_tragen((bx, by, 0.14), 1.12, (bx - 0.47 - 0.27 * 1.12, bx + 0.46 + 0.29 * 1.12))
    for s in (-1, 1):
        for k in range(3):
            windstrich([(bx + s * (2.1 + 0.3 * k) + 0.25 * t * s, by - 0.5 - 0.15 * k, 0.03 + 0.02 * math.sin(6 * t)) for t in (0, 0.5, 1, 1.5, 2)], 0.03)
    # Kiesufer vorn
    klumpen([(-6 + 12 * i / 24, -1.9 + 0.12 * math.sin(i * 1.9), -0.2, (0.7, 3.6, 0.26)) for i in range(25)], stoff("#d9cfae", schatten=0.85), koernung=0.07)
    for i in range(60):
        q = r.uniform(0.04, 0.1)
        kugel((r.uniform(-3.8, 3.8), r.uniform(-3.4, 0.5), 0.04), (q, q * 0.7, q * 0.45), stoff(r.choice(("#a9b0ac", "#c4bca8", "#f3eddc", "#9a958a"))), linie=0.009, fein=0.6)
    yuki = {"kopf": (-30, 16, 0), "hals": 66, "maul": 0.0, "ohr": (0.1, 0.1)}
    hund_einsetzen("yuki", "steh", (-2.3, -0.2, 0.04), -14, 1.75, zubehoer=("weste",), phase=0.2, **yuki)
    schwimmweste(maul_ort("yuki", "steh", 0.2, (-2.3, -0.2, 0.04), -14, 1.75, **yuki), (0, 5, -14), 0.92)
    hund_einsetzen("ronja", "sitz", (0.0, -0.2, 0.04), -138, 1.75, kopf=(22, 0, 6), maul=0.85)
    for x, h, i in ((-3.5, 1.5, 1), (3.7, 1.3, 2), (3.35, 0.9, 3)):
        schilf((x, 0.6, 0), h, i)
    for i, (x, b, h) in enumerate(((-2.6, 0.8, 0.34), (2.3, 0.9, 0.36), (1.6, 0.5, 0.24))):
        stein((x, -3.0, -0.05), (b, 0.5, h), stoff("#a9aca8", rausch=0.08), 110 + i)


def dorf():
    """Tschiggi springt zwischen zwei Hauswänden hoch, Ronja schaut zu, die Geräte stehen mit der Decke auf dem Dach."""
    himmel([(-2, "#fdf0dc"), (5, "#f6e2cf"), (22, "#8cc3e6")])
    perspektive((0.0, -12.5, 1.8), (0.0, 0, 1.42), 46)
    for i, (x, z, g) in enumerate(((-9, 12.0, 2.8), (5, 13.5, 2.4))):
        wolke(x, z, g, "#fffaf2", y=45, start=i + 14)
    boden("#cfc2ad")
    stimmung("#f3ead9", 0.45, "#8a7466", 1.2)
    farben = ("#f0d9b5", "#e8c4a5", "#d8dcc8", "#f3e4c4")
    for i in range(7):
        dorfhaus((-7.5 + i * 2.5, 15 + i % 2, 0), 2.3, 1.7 + 0.4 * (i % 3), farben[i % 4], ("#a85a42", "#b5684c")[i % 2], groesse=1.0, giebel=i % 2 == 0, tuer=False, start=i)
    stimmung()
    for i in range(15):
        y = -6.6 + i * 0.5
        for k in range(16):
            x = -5.8 + k * 0.78 + (0.39 if i % 2 else 0)
            kiste((x, y, 0.005), (0.75, 0.47, 0.03), stoff(misch("#d3cabb", "#bdb3a3", ((i * 7 + k * 5) % 6) / 6), matt=True), rund=0.012, linie=0.007)
    # Zwei Häuser, dazwischen die Gasse. Links ein Flachdach als Bühne für die Geräte
    links, rechts, tiefe = -0.62, 1.42, 1.6

    def hauswand(x0, x1, h, farbe):
        kiste(((x0 + x1) / 2, 1.0, 0), (x1 - x0, tiefe, h), stoff(farbe, schatten=0.78), rund=0.01, unten=True)
        kiste(((x0 + x1) / 2, 1.0, 0), (x1 - x0 + 0.06, tiefe + 0.06, 0.24), stoff("#b9b0a4"), rund=0.02, unten=True)

    def dachrand(x0, x1, h, farbe):
        n = round((x1 - x0) / 0.2)
        kiste(((x0 + x1) / 2, 1.0, h), (x1 - x0 + 0.24, tiefe + 0.24, 0.07), stoff("#8a5a3c"), rund=0.015, unten=True)
        for i in range(n):
            x = x0 - 0.1 + (x1 - x0 + 0.2) * (i + 0.5) / n
            kiste((x, 1.0, h + 0.07), ((x1 - x0 + 0.2) / n - 0.015, tiefe + 0.3, 0.1), stoff(misch(farbe, "#ffc090", 0.14 * (i % 2)), schatten=0.7), rund=0.035, unten=True, linie=0.011)
    hoch_l, hoch_r = 1.35, 2.35
    hauswand(-5.2, links, hoch_l, "#f3cf9a")
    dachrand(-5.2, links, hoch_l, "#b5583c")
    hauswand(rechts, 5.2, hoch_r, "#cfe0cf")
    dachrand(rechts, 5.2, hoch_r, "#a84f38")
    for x, laden in ((-3.35, "#7a4a32"), (-1.45, "#7a4a32")):
        fenster((x, 0.2, 0.82), 0.42, 0.52, laden=laden)
    for z in (0.75, 1.72):
        for x in (2.3, 3.7):
            fenster((x, 0.2, z), 0.42, 0.52, laden="#5a7f62")
    blumenkuebel((-3.75, -0.5, 0), 0.75, 1)
    # Geräte auf dem linken Dach
    g, dach = 0.98, hoch_l + 0.17
    for i, (n, x) in enumerate((("backofen", -3.75), ("geschirrspueler", -2.95), ("waschmaschine", -2.0), ("tumbler", -1.2))):
        geraet_stellen(n, (x, 0.9, dach), 24, g, beine=(0.0, 0.5, 0.02, 0.48)[i])
    decke_tragen((-2.47, 0.9, dach), g, (-2.95 - 0.27 * g, -2.0 + 0.31 * g))
    # Tschiggis Weg: von Wand zu Wand hinauf, an jeder Berührung ein Pfotenabdruck und etwas Staub
    y = -0.1
    ecken = [(rechts - 0.05, 0.42), (links + 0.05, 0.85)]
    start = (-0.1, 0.05)
    for (x0, z0), (x1, z1) in zip([start, *ecken], ecken):
        for k in range(1, 8):
            t = k / 8
            kugel((x0 + (x1 - x0) * t, y + 0.25, z0 + (z1 - z0) * t + 0.16 * math.sin(math.pi * t)), 0.042, stoff("#ffffff", matt=True), linie=0.013)
    for (x, z), s in zip(ecken, (1, -1)):
        for w in (-50, 0, 50):
            a = math.radians(w)
            rohr([(x - s * 0.02 - s * 0.1 * math.cos(a), y, z + 0.1 * math.sin(a)), (x - s * 0.02 - s * 0.24 * math.cos(a), y, z + 0.24 * math.sin(a))], [0.022, 0.008], stoff("#ffffff", matt=True), linie=0.01, je=1)
    hund_einsetzen("tschiggi", "sprung", (0.42, y, 1.0), -14, 1.5)
    hund_einsetzen("ronja", "sitz", (-1.35, -1.1, 0.02), -30, 1.7, kopf=(-12, 22, 0), maul=0.9)


def berge():
    """Ivy und Ronja rennen den Hang hinunter, hinter ihnen rollt der grosse Schneeball, oben fliehen die Geräte."""
    himmel([(-2, "#eef5fb"), (6, "#cfe4f5"), (22, "#79b1e2")])
    perspektive((0.0, -9.2, 1.75), (0.0, 0, 1.15), 46)
    for i, (x, z, g) in enumerate(((-7, 13.5, 2.6), (8, 14.5, 2.2))):
        wolke(x, z, g, y=58, start=i + 21)
    stimmung("#dfecf8", 0.4, "#8ea6c4", 1.0)
    for i, (x, b, h) in enumerate(((-9, 15, 11), (2, 13, 8.5), (12, 15, 12))):
        gipfel(x, -1, b, h, 50 - i, i + 3)
    stimmung("#dfecf8", 0.15, "#5f6b85", 1.2)
    # Rücken rechts hinten, darauf die Geräte
    kugel((4.6, 13, -3.0), (6.6, 4, 4.5), stoff("#eef5fc", schatten=0.86), linie=0.03, fein=2)
    for i, (x, h) in enumerate(((0.2, 2.2), (-0.7, 1.7), (7.9, 2.0))):
        tanne((x, 12.0, -0.3 if x < 0 else 0.2), h, "#5f8f8a", i, schnee=1)
    for i, n in enumerate(("backofen", "geschirrspueler", "waschmaschine", "tumbler")):
        x, y = 2.9 + 1.15 * i, 11.5
        geraet_stellen(n, (x, y, -3.0 + 4.5 * math.sqrt(1 - ((x - 4.6) / 6.6) ** 2 - ((y - 13) / 4) ** 2) - 0.03), 28, 1.25, beine=i * 0.27, neigen=8)
    decke_tragen((4.62, 11.5, 1.1), 1.25, (4.05 - 0.27 * 1.25, 5.2 + 0.33 * 1.25))
    stimmung()

    def hang(x):
        return 1.35 / (1 + math.exp((x + 1.75) * 1.7))
    tuch(lambda u, v: (-7 + 14 * u, -7 + 12 * v, hang(-7 + 14 * u) + 0.04 * math.sin(u * 40 + v * 9)), stoff("#f4f9fe", schatten=0.86), 0.05, nu=120, nv=40)
    # Der Schneeball rollt den Hang hinab und sinkt etwas ein: hinter ihm die Spur, unter ihm Schatten, davor Schneewulst
    bx, bg = -2.0, 1.5

    def auflage(x0, x1, y0, y1, farbe, h):
        """Ellipse oder Streifen auf dem Hang."""
        tuch(lambda u, v: (x0 + (x1 - x0) * u, (y0 + y1) / 2 + (y1 - y0) * (v - 0.5) * math.sin(math.pi * min(1, 0.04 + u)) ** 0.5, hang(x0 + (x1 - x0) * u) + 0.075 + h), stoff(farbe, matt=True), 0.004, nu=40, nv=8, linie=0)
    auflage(-5.5, bx + 0.4, -1.1, 0.2, "#d3e3f4", 0.0)
    auflage(bx - 0.6, bx + 0.85, -1.3, 0.2, "#a9c4e2", 0.012)
    klumpen([(bx - 0.5 + 0.14 * k, -0.62, hang(bx - 0.5 + 0.14 * k) + 0.03, (0.13, 0.12, 0.07 + 0.03 * (k % 3))) for k in range(6)], stoff("#ffffff", schatten=0.86), koernung=0.02, linie=0.011)
    with gruppe((bx, 0.2, hang(bx) - 0.16), (0, 14, 0), bg):
        schneeball(0.1)
    for i, (x, dz, q) in enumerate(((-3.0, 0.12, 0.12), (-2.75, 0.5, 0.08), (-3.2, 0.42, 0.07), (-1.05, 0.12, 0.1), (-0.95, 0.38, 0.06))):
        klumpen([(x, -0.3, hang(x) + dz, q), (x + q * 0.6, -0.3, hang(x) + dz + q * 0.3, q * 0.6)], stoff("#ffffff", schatten=0.86), koernung=0.02, linie=0.014)
    for z in (1.55, 1.95, 2.3):
        strich(-3.75, -2.95 + 0.1 * z, -0.4, z)
    hund_einsetzen("ivy", "lauf", (-0.1, 0.25, hang(-0.1)), -14, 1.7, kopf=(-60, 6, 0), maul=1.0)
    hund_einsetzen("ronja", "lauf", (1.95, -0.35, 0.03), -14, 1.85, phase=0.05)
    staub((-0.8, 0.0, hang(-0.8)), 3, 0.11, 3, "#ffffff")
    staub((1.12, 0.5, 0.05), 2, 0.12, 5, "#ffffff")
    for i, x in enumerate((-2.0, 0.35, 1.9)):
        y, z = -2.5 - 0.3 * (i % 2), hang(x)
        grasbueschel((x, y, z - 0.02), 0.3, stoff("#cfe2f1"), i, halme=8, breite=0.04, faecher=0.7, linie=0.01)
        klumpen([(x - 0.18 + 0.09 * k, y - 0.06, z, (0.09, 0.08, 0.05 + 0.02 * (k % 2))) for k in range(5)], stoff("#ffffff", schatten=0.86), koernung=0.015, linie=0.01)


BILDER = {"1": garten, "2": wald, "3": bach, "4": dorf, "5": berge}

if __name__ == "__main__":
    probe = "--probe" in sys.argv
    for n in gewaehlt(BILDER):
        szene(8 if probe else 32)
        BILDER[n]()
        if probe:
            bild(f"kapitel/probe_{n}", (800, 450))
            continue
        pfad = webp(Image.open(bild(f"kapitel/{n}", GROESSE)).convert("RGB"), f"geschichte/kapitel_{n}", 82)
        teil_schreiben("welt", {"kapitel": {n: pfad}})
