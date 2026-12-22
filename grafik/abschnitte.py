"""Weitere Abschnitte der mittleren Ebene, zwei je Welt, damit sich die Kulisse unterwegs verändert.

Jeder Abschnitt beginnt mit dem `*_grund` seiner Welt aus welten.py: Der legt fest, was an der Naht liegt.
Alles Eigene bleibt zwischen x = 0.6 und W - 0.6 (Dorf: bis 8.9, dort steht der Baum der Naht).
Gerendert über grafik/welten.py --nur=mitte.
"""
import math
import random

from formen import (
    TAU, blatt_umriss, brocken, drehform, grasbueschel, gruppe, halm, kiste, klumpen, kugel, laub, misch, platte, ring, rohr,
    stein, stoff, tuch, zylinder,
)
from haus import dorfhaus, fenster, walmdach
from welten import (
    BODEN_Z, W, berge_grund, blume, blumenkuebel, buecher, busch, dorf_grund, farn, fels_schnee, garten_grund, laubbaum, pilz,
    reifbaum, schilf, schneehaufen, stimmung, tanne, uferinseln, wald_grund, waldstaemme, yucca,
)

HOLZ = "#c98f5a"


def rad(x, y, z, r, farbe="#8a5a38"):
    with gruppe((x, y, z), (90, 0, 0)):
        ring((0, 0, 0), r, r * 0.16, stoff("#4d4a4f"), linie=0.01)
        for k in range(3):
            w = math.pi * k / 3
            rohr([(-r * math.cos(w), -r * math.sin(w), 0), (r * math.cos(w), r * math.sin(w), 0)], r * 0.08, stoff(farbe), linie=0.006, je=1)


# --- Haus -------------------------------------------------------------------------------------


def zimmer(x0, x1, farbe, muster, sockel, sockel_h, sockel_muster=None):
    """Raumausschnitt mit eigener Wand, links und rechts von Türpfosten gefasst."""
    m, b = (x0 + x1) / 2, x1 - x0
    kiste((m, 2.2, BODEN_Z - 0.02), (b, 0.1, 4.4), stoff(farbe, matt=True, muster=muster), rund=0, linie=0, unten=True)
    kiste((m, 2.1, BODEN_Z - 0.02), (b, 0.1, sockel_h), stoff(sockel, matt=True, muster=sockel_muster), rund=0, linie=0, unten=True)
    kiste((m, 2.0, BODEN_Z + sockel_h), (b, 0.14, 0.07), stoff("#fbf4e6"), rund=0.02)
    for x in (x0, x1):
        kiste((x, 1.9, BODEN_Z - 0.02), (0.2, 0.3, 4.6), stoff("#fbf4e6"), rund=0.03, unten=True)


def haus_kueche():
    """Küche: gekachelte Wand, Unterschränke mit Spüle, Hängeregal, Tisch mit Obst."""
    stimmung("#f1efe0", 0.3, "#7d6a58", 0.62)
    z = BODEN_Z
    zimmer(0.9, 9.3, "#f3dfb0", ("streifen", "#efd8a2", 5, 0, 0.5), "#e8eef0", 1.95)
    for k in range(7):
        kiste((5.1, 2.04, z + 0.25 + k * 0.25), (8.3, 0.02, 0.012), stoff("#b9cdd4", matt=True), rund=0, linie=0)
    for k in range(33):
        kiste((1.1 + k * 0.25, 2.04, z + 0.97), (0.012, 0.02, 1.92), stoff("#b9cdd4", matt=True), rund=0, linie=0)
    # Unterschränke mit Arbeitsplatte
    for i in range(5):
        x = 1.75 + i * 0.86
        kiste((x, 1.0, z + 0.1), (0.84, 0.6, 0.78), stoff("#7fb0a6"), rund=0.02, unten=True)
        if i == 2:
            for k in range(3):
                kiste((x, 0.68, z + 0.17 + k * 0.24), (0.72, 0.05, 0.21), stoff("#93c2b6"), rund=0.015, unten=True, linie=0.01)
                rohr([(x - 0.1, 0.63, z + 0.28 + k * 0.24), (x + 0.1, 0.63, z + 0.28 + k * 0.24)], 0.014, stoff("#e9d9a8"), linie=0.006, je=1)
        else:
            kiste((x, 0.68, z + 0.17), (0.72, 0.05, 0.66), stoff("#93c2b6"), rund=0.02, unten=True, linie=0.01)
            kugel((x + 0.26 * (-1) ** i, 0.63, z + 0.6), 0.03, stoff("#e9d9a8"), linie=0.007)
    kiste((3.47, 1.0, z), (4.2, 0.5, 0.12), stoff("#5f7f78"), rund=0.01, unten=True)
    kiste((3.47, 0.98, z + 0.88), (4.42, 0.7, 0.09), stoff("#c98f5a", muster=("holz", "#b57c48", 5, 0)), rund=0.02, unten=True)
    # Spüle mit geschwungenem Hahn
    kiste((2.6, 0.62, z + 0.72), (0.76, 0.1, 0.26), stoff("#fbf8f0"), rund=0.04, unten=True)
    rohr([(2.6, 0.95, z + 0.95), (2.6, 0.95, z + 1.3), (2.72, 0.85, z + 1.4), (2.82, 0.8, z + 1.27)], 0.026, stoff("#c3ccd2"), linie=0.01)
    # Geschirrständer, Kräutertöpfe, Brotkasten
    for k in range(4):
        with gruppe((1.6 + k * 0.1, 0.85, z + 1.1), (90, 0, 12)):
            zylinder((0, 0, 0), 0.13, 0.02, stoff(("#ffffff", "#9fc4dc", "#ffffff", "#f0b8a8")[k]), linie=0.008)
    for k in range(3):
        x = 3.45 + k * 0.32
        zylinder((x, 0.85, z + 0.97), 0.075, 0.13, stoff("#c96f4a"), radius2=0.1, linie=0.01)
        busch((x, 0.85, z + 1.09), 0.24, 0.17, ("#7dab58", "#94bd62", "#6f9f5a")[k], 30 + k)
    klumpen([(4.75 + 0.09 * k, 0.85, z + 1.1, (0.15, 0.13, 0.12)) for k in range(5)], stoff("#d99a55"), koernung=0.025)
    # Hängeregal mit Tassen, Tellern und Büchern
    for zz in (2.35, 2.95):
        kiste((3.4, 1.8, z + zz), (3.0, 0.3, 0.07), stoff(HOLZ), rund=0.015)
        for x in (2.1, 4.7):
            platte([(-0.03, 0), (0.03, 0), (0.03, -0.22), (-0.03, -0.12)], 0.2, stoff("#a5683c"), (x, 1.8, z + zz - 0.03), linie=0.01)
    for k in range(5):
        x = 2.2 + k * 0.28
        zylinder((x, 1.7, z + 2.39), 0.085, 0.16, stoff(("#e58f7e", "#f4d06a", "#8fb8d8", "#f7efe0", "#a4c98a")[k]), linie=0.01)
        rohr([(x + 0.08, 1.68, z + 2.51), (x + 0.15, 1.68, z + 2.47), (x + 0.08, 1.68, z + 2.42)], 0.014, stoff("#f7efe0"), linie=0.007)
    for k in range(3):
        with gruppe((3.95 + k * 0.3, 1.76, z + 2.54), (90, 0, 0)):
            zylinder((0, 0, 0), 0.15, 0.03, stoff("#f7f3ea"), linie=0.01)
            ring((0, 0, 0.03), 0.09, 0.008, stoff("#8fb8d8"), linie=0)
    for k, f in enumerate(("#d9b26a", "#e8dcc0", "#b98a5a", "#c9584c")):
        zylinder((2.3 + k * 0.33, 1.72, z + 2.99), 0.11, 0.24, stoff(f), linie=0.01)
        zylinder((2.3 + k * 0.33, 1.72, z + 3.23), 0.09, 0.05, stoff("#8a5a38"), linie=0.008)
    buecher((3.9, 1.72, z + 2.99), 2, 6, g=0.9)
    # Tisch mit kariertem Tuch und zwei Stühlen
    x = 7.45
    for s in (-1, 1):
        rohr([(x + s * 0.62, 0.5, z), (x + s * 0.56, 0.5, z + 0.8)], [0.035, 0.05], stoff(HOLZ))
        lx = x + s * 1.12
        for dx in (-0.17, 0.17):
            rohr([(lx + dx, 0.55, z), (lx + dx, 0.55, z + 0.46)], 0.028, stoff("#b5744a"), linie=0.012, je=1)
        kiste((lx, 0.5, z + 0.48), (0.46, 0.4, 0.07), stoff("#c98a55"), rund=0.03)
        for dx in (0.0, 0.1):
            rohr([(lx + s * (0.19 - dx * 0.2), 0.6 - dx, z + 0.48), (lx + s * (0.24 - dx * 0.2), 0.6 - dx, z + 1.12)], 0.026, stoff("#b5744a"), linie=0.011, je=1)
        kiste((lx + s * 0.22, 0.52, z + 1.02), (0.08, 0.34, 0.2), stoff("#c98a55"), rund=0.03)
    kiste((x, 0.5, z + 0.84), (1.62, 0.9, 0.07), stoff("#f7efe0"), rund=0.02)
    tuch(lambda u, v: (x - 0.83 + 1.66 * u, 0.03 + 0.02 * math.sin(u * 30), z + 0.88 - 0.3 * (1 - v) - 0.03 * abs(math.sin(u * math.pi * 6)) * (1 - v)),
         stoff("#f7efe0", muster=("karo", "#e58f7e", 7, 0, 0.5)), 0.02, nu=60, nv=6)
    drehform([(0.08, 0), (0.2, 0.05), (0.27, 0.14), (0.25, 0.14), (0.01, 0.06)], stoff("#8fb8d8"), (x, 0.4, z + 0.9))
    for k, (dx, dz, f) in enumerate(((-0.13, 0.17, "#e2574c"), (0.02, 0.2, "#f2a53c"), (0.14, 0.17, "#a4c95a"), (-0.04, 0.29, "#e2574c"))):
        kugel((x + dx, 0.36, z + 0.9 + dz), 0.095, stoff(f, licht=0.3), linie=0.011)
    # Lampe über dem Tisch
    rohr([(x, 0.8, 5.4), (x, 0.8, z + 2.75)], 0.014, stoff("#8a7a68"), linie=0.006, je=1)
    zylinder((x, 0.8, z + 2.4), 0.42, 0.36, stoff("#e58f7e", schatten=0.84), radius2=0.1)


def haus_bad():
    """Links das Bad mit Wanne und Waschtisch, rechts der Flur mit Garderobe und Haustür."""
    stimmung("#f1efe0", 0.3, "#7d6a58", 0.62)
    z = BODEN_Z
    zimmer(0.9, 5.3, "#d5e6ea", None, "#a9d0cf", 1.7)
    for k in range(6):
        kiste((3.1, 2.04, z + 0.28 + k * 0.28), (4.3, 0.02, 0.012), stoff("#cfe6e4", matt=True), rund=0, linie=0)
    for k in range(14):
        kiste((1.15 + k * 0.3, 2.04, z + 0.85), (0.012, 0.02, 1.66), stoff("#cfe6e4", matt=True), rund=0, linie=0)
    # Freistehende Wanne mit Schaum und Ente
    x = 2.2
    for s in (-1, 1):
        rohr([(x + s * 0.55, 0.9, z + 0.16), (x + s * 0.68, 0.85, z + 0.03)], [0.06, 0.04], stoff("#d9b26a"), linie=0.012, je=1)
    n = 24
    u = [(0.98 * math.cos(math.pi + math.pi * k / n) * (1 - 0.1 * math.sin(math.pi * k / n)), 0.62 + 0.52 * math.sin(math.pi + math.pi * k / n)) for k in range(n + 1)]
    platte([(-1.02, 0.74)] + u + [(1.02, 0.74)], 0.7, stoff("#fdfbf5", schatten=0.82), (x, 1.0, z), rund=0.05)
    rohr([(x - 1.04, 0.62, z + 0.75), (x + 1.04, 0.62, z + 0.75)], 0.05, stoff("#fdfbf5", schatten=0.86), je=1)
    klumpen([(x - 0.75 + 1.5 * k / 12, 0.85, z + 0.84 + 0.05 * math.sin(k * 2.3), 0.13 + 0.04 * math.sin(k * 1.7)) for k in range(13)], stoff("#ffffff", schatten=0.9), koernung=0.025)
    with gruppe((x + 0.3, 0.6, z + 0.92), groesse=0.62):
        klumpen([(0, 0, 0.12, (0.2, 0.13, 0.12)), (-0.13, 0, 0.3, 0.11)], stoff("#ffd45a"), koernung=0.02)
        rohr([(-0.22, 0, 0.29), (-0.31, 0, 0.28)], [0.04, 0.03], stoff("#f59a2c"), linie=0.011, je=1)
        kugel((-0.17, -0.1, 0.34), 0.02, stoff("#2a1d1c", matt=True), linie=0)
    rohr([(x - 1.12, 1.2, z + 0.5), (x - 1.12, 1.2, z + 1.15), (x - 0.98, 1.1, z + 1.24), (x - 0.86, 1.0, z + 1.12)], 0.032, stoff("#c3ccd2"), linie=0.011)
    # Rundes Fenster
    with gruppe((2.2, 2.0, z + 2.75), (90, 0, 0)):
        zylinder((0, 0, 0), 0.52, 0.06, stoff("#cde6f2", matt=True), linie=0)
        ring((0, 0, 0.06), 0.54, 0.07, stoff("#fbf4e6"))
    for d in (0, 90):
        with gruppe((2.2, 1.9, z + 2.75), (0, d, 0)):
            kiste((0, 0, 0), (1.05, 0.04, 0.045), stoff("#fbf4e6"), rund=0.01, linie=0.008)
    # Waschtisch mit Spiegel
    x = 4.25
    zylinder((x, 1.1, z), 0.2, 0.62, stoff("#fdfbf5"), radius2=0.13)
    drehform([(0.12, 0.6), (0.42, 0.76), (0.46, 0.88), (0.36, 0.88)], stoff("#fdfbf5"), (x, 1.1, z))
    rohr([(x, 1.35, z + 0.88), (x, 1.35, z + 1.1), (x, 1.15, z + 1.14)], 0.028, stoff("#c3ccd2"), linie=0.01)
    platte([(0.34 * math.cos(TAU * k / 30), 0.48 * math.sin(TAU * k / 30)) for k in range(30)], 0.06, stoff("#d9b26a"), (x, 1.85, z + 2.12))
    platte([(0.27 * math.cos(TAU * k / 30), 0.41 * math.sin(TAU * k / 30)) for k in range(30)], 0.03, stoff("#dcedf3", matt=True), (x, 1.79, z + 2.12), linie=0)
    # Handtuch
    rohr([(3.32, 1.9, z + 1.42), (3.78, 1.9, z + 1.42)], 0.02, stoff("#c3ccd2"), linie=0.008, je=1)
    tuch(lambda u, v: (3.38 + 0.34 * u, 1.85 + 0.02 * math.sin(u * 14), z + 1.45 - 0.55 * (1 - v)), stoff("#f2b0a8", muster=("streifen", "#fbe3dc", 6, 2, 0.35)), 0.03, nu=20, nv=6)
    # Flur
    zimmer(5.3, 9.45, "#f0d9c4", ("streifen", "#ebcfb6", 5, 0, 0.5), "#fbf4e6", 0.55)
    x = 8.35
    kiste((x, 1.95, z), (1.36, 0.16, 2.72), stoff("#fbf4e6"), rund=0.03, unten=True)
    kiste((x, 1.85, z + 0.02), (1.08, 0.12, 2.52), stoff("#c9584c"), rund=0.03, unten=True)
    for dz, h in ((0.2, 0.75), (1.15, 0.0)):
        if h:
            for s in (-1, 1):
                kiste((x + s * 0.24, 1.77, z + dz), (0.36, 0.05, h), stoff("#d8705f"), rund=0.03, unten=True, linie=0.01)
    kiste((x, 1.77, z + 1.2), (0.78, 0.06, 1.08), stoff("#fbf4e6"), rund=0.03, unten=True, linie=0.012)
    kiste((x, 1.72, z + 1.27), (0.64, 0.05, 0.94), stoff("#cde6f2", matt=True), rund=0.02, unten=True, linie=0.008)
    kiste((x, 1.68, z + 1.72), (0.66, 0.03, 0.04), stoff("#fbf4e6"), rund=0.01, linie=0)
    kiste((x, 1.68, z + 1.74), (0.04, 0.03, 0.94), stoff("#fbf4e6"), rund=0.01, linie=0)
    kugel((x - 0.43, 1.72, z + 1.05), 0.05, stoff("#e9c46a"))
    # Garderobe mit Jacken, Hut und Leine
    kiste((6.7, 1.9, z + 1.98), (1.6, 0.08, 0.18), stoff(HOLZ), rund=0.02)
    for k, (dx, f, l) in enumerate(((-0.55, "#f2c14e", 1.0), (-0.08, "#5f8fb0", 0.86), (0.62, "#c9584c", 0.0))):
        kugel((6.7 + dx, 1.82, z + 1.98), 0.045, stoff("#8a5a38"), linie=0.009)
        if l:
            platte([(-0.07, 0), (0.07, 0), (0.24, -0.16), (0.27, -l * 0.62), (0.18, -l * 0.6), (0.19, -l), (-0.19, -l), (-0.18, -l * 0.6), (-0.27, -l * 0.62), (-0.24, -0.16)],
                   0.12, stoff(f), (6.7 + dx, 1.74, z + 1.96), rund=0.03)
            rohr([(6.7 + dx, 1.66, z + 1.88), (6.7 + dx, 1.66, z + 1.98 - l)], 0.006, stoff("#7d6a58", matt=True), linie=0, je=1)
    rohr([(7.32, 1.74, z + 1.95), (7.22, 1.74, z + 1.5), (7.32, 1.74, z + 1.2), (7.42, 1.74, z + 1.5), (7.32, 1.74, z + 1.95)], 0.022, stoff("#c9584c"), linie=0.009)
    zylinder((6.35, 1.75, z + 2.28), 0.27, 0.035, stoff("#e8cf98"), linie=0.012)
    drehform([(0.17, 0), (0.16, 0.12), (0.09, 0.17), (0, 0.18)], stoff("#e8cf98"), (6.35, 1.75, z + 2.31))
    kiste((6.7, 1.85, z + 2.24), (1.6, 0.4, 0.06), stoff(HOLZ), rund=0.02)
    # Schuhbank
    kiste((6.55, 1.3, z + 0.42), (1.35, 0.5, 0.09), stoff(HOLZ), rund=0.02)
    kiste((6.55, 1.25, z + 0.5), (1.25, 0.46, 0.1), stoff("#7fa38c"), rund=0.05)
    for s in (-1, 1):
        kiste((6.55 + s * 0.6, 1.3, z), (0.09, 0.44, 0.4), stoff("#a5683c"), rund=0.015, unten=True)
    for k, f in enumerate(("#f2c14e", "#f2c14e", "#7a4a3a", "#7a4a3a")):
        dx = 6.17 + k * 0.23 + (0.1 if k > 1 else 0)
        klumpen([(dx, 1.0, z + 0.07, (0.1, 0.09, 0.06)), (dx + 0.05, 1.02, z + 0.17, (0.055, 0.06, 0.12 if k < 2 else 0.05))], stoff(f), koernung=0.018, linie=0.011)
    yucca((5.72, 0.9, z), 1.15, 8, "#5f8fb0")


# --- Garten -----------------------------------------------------------------------------------


def garten_beet():
    """Gemüsebeete vor dem Geräteschuppen, dazu Regentonne, Schubkarre und Bohnenstangen."""
    garten_grund()
    z = BODEN_Z - 0.04
    # Schuppen
    with gruppe((2.55, 2.2, z)):
        kiste((0, 0, 0), (2.0, 1.0, 1.55), stoff("#c98f62", muster=("holz", "#b27a4e", 5, 0, 0.3)), rund=0.01, unten=True)
        for k in range(8):
            rohr([(-0.98 + 0.28 * k, -0.51, 0.02), (-0.98 + 0.28 * k, -0.51, 1.53)], 0.007, stoff("#8a5a3a", matt=True), linie=0, je=1)
        platte([(-1.0, 0), (1.0, 0), (0, 0.72)], 1.0, stoff("#c98f62"), (0, 0, 1.55))
        for s in (-1, 1):
            with gruppe((0, -0.05, 2.33), (0, s * 35.8, 0)):
                for i in range(6):
                    kiste((s * (i + 0.5) * 0.245, 0, 0), (0.26, 1.35, 0.07), stoff(misch("#6f8f8a", "#8fb0a8", 0.6 * (i % 2))), rund=0.015, linie=0.011)
        kiste((-0.4, -0.52, 0.02), (0.72, 0.06, 1.3), stoff("#7fb0a0"), rund=0.02, unten=True)
        rohr([(-0.7, -0.57, 0.15), (-0.1, -0.57, 1.2)], 0.03, stoff("#93c2b2"), linie=0.009, je=1)
        kugel((-0.13, -0.58, 0.68), 0.035, stoff("#e9c46a"), linie=0.008)
        fenster((0.52, -0.5, 0.95), 0.5, 0.45, laden=None)
        platte([(0.13 * math.cos(TAU * k / 20), 0.13 * math.sin(TAU * k / 20)) for k in range(20)], 0.03, stoff("#cde6f2", matt=True), (0, -0.52, 1.85))
    # Regentonne
    zylinder((3.95, 1.9, z), 0.28, 0.72, stoff("#5f86a0"), radius2=0.3)
    for q in (0.16, 0.52):
        ring((3.95, 1.9, z + q), 0.292, 0.018, stoff("#4a5f70"), linie=0.007)
    # Bohnenstangen
    for k in range(4):
        x = 4.75 + k * 0.36
        rohr([(x - 0.13, 1.9, z), (x + 0.07, 1.9, z + 1.72)], 0.02, stoff("#b98a5a"), linie=0.008, je=1)
        rohr([(x + 0.17, 1.95, z), (x - 0.03, 1.95, z + 1.72)], 0.02, stoff("#b98a5a"), linie=0.008, je=1)
        laub([(x + 0.05 * math.sin(q * 2.1 + k), 1.85, z + 0.25 + q * 0.24, 0.13) for q in range(6)], stoff(("#6fa84e", "#82b85a")[k % 2], rausch=0.25), k + 3, korn=0.05, dichte=14, koernung=0.028)
        for q in range(3):
            kugel((x + 0.12 * (-1) ** q, 1.66, z + 0.45 + q * 0.4), 0.035, stoff("#f06a4a"), linie=0.007)
    # Hochbeete
    r = random.Random(5)
    for b, (x, breite) in enumerate(((5.35, 1.7), (7.45, 1.8))):
        kiste((x, 1.15, z), (breite, 0.6, 0.3), stoff("#b9835a", muster=("holz", "#a16f48", 7, 0, 0.35)), rund=0.015, unten=True)
        kiste((x, 0.84, z + 0.15), (breite + 0.02, 0.03, 0.014), stoff("#8a5a3a", matt=True), rund=0, linie=0)
        kiste((x, 1.15, z + 0.29), (breite - 0.1, 0.5, 0.05), stoff("#7a5038", matt=True), rund=0.01, linie=0)
        for k in range(5):
            px = x + (k - 2) * breite / 5.4
            if b == 0:  # Salatköpfe
                laub([(px, 1.0, z + 0.4, 0.13)], stoff(("#9fd06a", "#b98ab0")[k % 2], rausch=0.2), k, korn=0.05, dichte=20, koernung=0.02)
            else:  # Rüebli
                rohr([(px, 1.0, z + 0.3), (px, 1.0, z + 0.37)], [0.055, 0.05], stoff("#f2903c"), linie=0.01, je=1)
                for t in (-2, -1, 0, 1, 2):
                    halm((px, 0.99, z + 0.37), 0.3 - 0.04 * abs(t), t * 0.055, 0.03, stoff(r.choice(("#6fa84e", "#82b85a"))), 0.006)
    # Schubkarre mit Kürbissen
    x = 9.05
    platte([(-0.42, 0.62), (0.4, 0.62), (0.24, 0.24), (-0.24, 0.24)], 0.4, stoff("#d9604f"), (x, 1.2, z), rund=0.03)
    rad(x - 0.38, 1.0, z + 0.16, 0.14)
    for q in (0.32, 0.05):
        rohr([(x - 0.35, 1.0 + q, z + 0.2), (x + 0.3, 1.0 + q, z + 0.36), (x + 0.62, 1.0 + q, z + 0.56)], 0.022, stoff("#8a5a3a"), linie=0.009, je=2)
        rohr([(x + 0.24, 1.0 + q, z + 0.32), (x + 0.28, 1.0 + q, z)], 0.02, stoff("#8a5a3a"), linie=0.009, je=1)
    for dx, g in ((-0.17, 0.17), (0.15, 0.2)):
        klumpen([(x + dx + g * 0.55 * math.cos(TAU * k / 7), 1.2 + g * 0.5 * math.sin(TAU * k / 7), z + 0.7, (g * 0.55, g * 0.55, g * 0.72)) for k in range(7)], stoff("#f2963c"), koernung=0.02)
        rohr([(x + dx, 1.15, z + 0.8), (x + dx + 0.03, 1.15, z + 0.92)], 0.022, stoff("#6f8a3e"), linie=0.008, je=1)
    for k in range(4):
        grasbueschel((0.95 + 0.17 * k, 1.0, z - 0.02), 0.2, stoff("#86bb5a"), k, halme=5, breite=0.045)


def garten_teich():
    """Seerosenteich mit Schilf, dahinter ein weisser Pavillon unter hohen Bäumen."""
    garten_grund()
    z = BODEN_Z - 0.04
    laubbaum((1.75, 2.4, z), 2.75, "#7fb85a", 71)
    laubbaum((9.0, 2.4, z), 2.4, "#93c566", 72)
    # Wiesenbuckel, auf dem Teich und Pavillon liegen
    kugel((5.0, 2.7, z - 0.35), (3.5, 0.3, 0.85), stoff("#a9d275", matt=True), fein=4)
    with gruppe((6.6, 2.2, z + 0.36)):
        weiss, dach = stoff("#fbf6ea"), "#7fa8a0"
        zylinder((0, 0, 0), 1.12, 0.14, stoff("#d5c9b4"))
        zylinder((0, 0, 0.13), 1.02, 0.08, stoff("#e6dcc8"))
        for k in range(8):
            w = TAU * (k + 0.5) / 8
            x, y = 0.9 * math.cos(w), 0.9 * math.sin(w)
            zylinder((x, y, 0.2), 0.045, 1.32, weiss, linie=0.011)
            if not (math.sin(w) < -0.8):
                w2 = TAU * (k + 1.5) / 8
                for q in (0.24, 0.52):
                    rohr([(x, y, 0.2 + q), (0.9 * math.cos(w2), 0.9 * math.sin(w2), 0.2 + q)], 0.022, weiss, linie=0.008, je=1)
        zylinder((0, 0, 1.5), 1.06, 0.12, weiss)
        for k in range(16):
            w = math.pi + math.pi * (k + 0.5) / 16
            platte([(-0.1, 0), (0.1, 0), (0.06, -0.09), (0, -0.12), (-0.06, -0.09)], 0.02, stoff("#fbf6ea"), (1.05 * math.cos(w), 1.05 * math.sin(w), 1.5), (0, 0, math.degrees(w) + 90), linie=0.008)
        for i in range(5):
            r0 = 1.22 * (1 - i / 5)
            zylinder((0, 0, 1.6 + i * 0.13), r0, 0.15, stoff(misch(dach, "#a8cfc4", 0.5 * (i % 2))), radius2=max(0.03, r0 - 0.2), linie=0.011)
        kugel((0, 0, 2.32), 0.08, stoff("#e9c46a"))
        zylinder((0, -0.1, 0.2), 0.05, 0.36, weiss, linie=0.01)
        zylinder((0, -0.1, 0.55), 0.28, 0.05, weiss, linie=0.011)
        blume((0, -0.2, 0.6), 0.26, "#f7a8c0", start=3)
    # Teich mit Steinrand
    x0, h = 3.6, 0.21
    wasser = [(1.45 * math.cos(TAU * k / 60), h * math.sin(TAU * k / 60)) for k in range(60)]
    platte(wasser, 0.02, stoff("#6fb8d8", matt=True), (x0, 1.7, z + 0.27), linie=0.02)
    for dx, dz, b in ((-0.5, 0.07, 0.4), (0.4, 0.1, 0.5), (0.0, -0.07, 0.55), (0.85, -0.02, 0.25)):
        kugel((x0 + dx, 1.66, z + 0.27 + dz), (b * 0.5, 0.01, 0.012), stoff("#d8f0f8", matt=True), linie=0, fein=0.6)
    for k in range(26):
        w = TAU * k / 26
        stein((x0 + 1.52 * math.cos(w), 1.6 if math.sin(w) < 0 else 1.75, z + 0.23 + 0.235 * math.sin(w)), (0.36, 0.2, 0.15 + 0.03 * (k % 3)), stoff(misch("#c9c2b2", "#a8a294", (k * 5 % 7) / 7)), 200 + k)
    for k, (dx, dz, bl) in enumerate(((-0.75, 0.02, 1), (-0.45, -0.07, 0), (0.55, 0.0, 1), (0.25, -0.1, 0), (0.05, 0.08, 0))):
        kugel((x0 + dx, 1.62, z + 0.27 + dz), (0.16, 0.02, 0.05), stoff("#6fa84e"), linie=0.009)
        if bl:
            for t in (-2, -1, 0, 1, 2):
                platte(blatt_umriss(0.17, 0.09), 0.01, stoff("#fbd0dc" if t % 2 else "#f7a8c0"), (x0 + dx, 1.6 - 0.004 * t, z + 0.29 + dz), (0, t * 32, 0), linie=0.007, spitz=True)
    schilf((2.25, 1.5, z + 0.12), 0.95, 5)
    schilf((4.9, 1.5, z + 0.12), 0.7, 6, 5, 1)
    busch((8.1, 1.4, z), 1.1, 0.55, "#7fb45c", 77, "#ffffff")
    for k in range(5):
        blume((5.35 + 0.22 * k, 1.2, z), 0.26 + 0.05 * (k % 3), ("#ffe27a", "#ffffff", "#f7a8c0")[k % 3], start=k)


# --- Wald -------------------------------------------------------------------------------------


def wald_lichtung():
    """Offene Lichtung im Licht: Birken, grosser Holzstoss, Hackklotz."""
    wald_grund(offen=True)
    z = BODEN_Z - 0.06
    waldstaemme(((1.3, 0.25), (9.0, 0.24)))
    kugel((5.2, 3.0, z - 0.8), (3.4, 0.3, 1.25), stoff("#d5b45e", matt=True), fein=4)
    # Birken
    for i, (x, h) in enumerate(((2.75, 3.5), (3.45, 2.9), (8.0, 3.2))):
        s = stoff("#f3ead8", schatten=0.78)
        rohr([(x, 2.3, z), (x + 0.05, 2.3, z + h * 0.5), (x - 0.02, 2.3, z + h)], [0.11, 0.085, 0.04], s)
        for k in range(8):
            kiste((x + 0.04 * (-1) ** k, 2.18, z + 0.3 + k * h / 10), (0.08, 0.02, 0.025), stoff("#5a4a48", matt=True), rund=0.008, linie=0)
        for sg in (-1, 1):
            rohr([(x, 2.3, z + h * 0.6), (x + sg * 0.32, 2.28, z + h * 0.82)], [0.045, 0.012], s, linie=0.011, spitz=True, je=1)
        laub([(x, 2.2, z + h * 0.98, 0.36), (x - 0.34, 2.2, z + h * 0.82, 0.3), (x + 0.34, 2.2, z + h * 0.84, 0.32), (x + 0.03, 2.15, z + h * 0.74, 0.27)],
             stoff(("#f0c84e", "#e8b83e", "#f3d06a")[i], schatten=0.8, rausch=0.25, skala=3), 80 + i, korn=0.08, dichte=30, koernung=0.036)
    # Holzstoss zwischen Pfählen
    r = random.Random(7)
    for s in (-1, 1):
        rohr([(5.85 + s * 1.22, 1.6, z), (5.85 + s * 1.25, 1.6, z + 1.3 + 0.09 * s)], 0.055, stoff("#8f6d54"), je=1)
    for reihe in range(5):
        for k in range(8 - reihe % 2):
            x = 5.85 + (k - (7 - reihe % 2) / 2) * 0.29
            q = r.uniform(0.125, 0.142)
            with gruppe((x, 1.5, z + 0.14 + reihe * 0.235), (90, 0, 0)):
                zylinder((0, 0, -0.3), q, 0.6, stoff("#9a7252"), rund=0.01, linie=0.013)
                zylinder((0, 0, 0.295), q * 0.84, 0.012, stoff(r.choice(("#ecc994", "#e3b97c", "#f0d3a4")), matt=True), linie=0)
                ring((0, 0, 0.31), q * 0.45, 0.007, stoff("#c49a62", matt=True), linie=0)
    # Dach aus Brettern mit Laub
    with gruppe((5.85, 1.5, z + 1.36), (0, -4, 0)):
        kiste((0, 0, 0), (2.8, 0.9, 0.07), stoff("#a87c58", muster=("holz", "#8f6644", 5, 0)), rund=0.015)
    klumpen([(5.0 + 0.1 * k, 1.2, z + 1.36 + 0.02 * (k % 2), (0.09, 0.1, 0.05)) for k in range(7)], stoff("#93a94c", rausch=0.3, skala=9), koernung=0.02)
    # Hackklotz, Säge und Pilze
    zylinder((4.15, 1.3, z), 0.24, 0.36, stoff("#9a7252"), radius2=0.22)
    zylinder((4.15, 1.3, z + 0.35), 0.2, 0.015, stoff("#ecc994"), linie=0.007)
    # Die Axt steckt schräg im Klotz
    rohr([(4.1, 1.25, z + 0.46), (4.3, 1.25, z + 0.72), (4.55, 1.25, z + 0.9)], [0.025, 0.022, 0.028], stoff("#d9a873"), linie=0.01)
    platte([(-0.12, -0.1), (0.02, -0.09), (0.06, 0.05), (-0.04, 0.09), (-0.1, 0.03)], 0.05, stoff("#aeb8c0"), (4.12, 1.24, z + 0.45), (0, 20, 0), rund=0.01, linie=0.011)
    pilz((3.5, 1.1, z), 0.27)
    pilz((3.68, 1.05, z), 0.17)
    farn((7.7, 1.2, z), 0.55, "#8fa04a", 3)
    tanne((8.35, 1.8, z), 1.35, "#7a9c5c", 4)


def wald_schlucht():
    """Farnschlucht: moosige Felsen, dazwischen springt ein Bächlein über Stufen, oben liegt ein Baumstamm als Steg."""
    wald_grund()
    z = BODEN_Z - 0.06
    waldstaemme(((1.25, 0.25), (8.95, 0.26)))
    fels, moos = "#a09a8c", stoff("#93a94c", rausch=0.3, skala=7)
    bloecke = (  # Umriss, Tiefe y, Farbanteil
        ([(2.0, 0), (1.95, 1.0), (2.3, 1.75), (3.1, 1.95), (3.75, 1.7), (3.95, 0.9), (4.0, 0)], 2.0, 0.1),
        ([(1.75, 0), (1.8, 0.55), (2.3, 0.85), (2.95, 0.7), (3.15, 0)], 1.6, 0.5),
        ([(6.0, 0), (5.95, 1.1), (6.3, 1.8), (7.2, 2.0), (7.95, 1.6), (8.15, 0.8), (8.1, 0)], 2.0, 0.3),
        ([(6.7, 0), (6.75, 0.6), (7.2, 0.9), (7.9, 0.75), (8.3, 0.4), (8.35, 0)], 1.6, 0.6),
        ([(3.85, 0), (3.9, 1.25), (4.4, 1.5), (5.5, 1.5), (6.1, 1.25), (6.15, 0)], 2.4, 0.75),
    )
    for i, (p, y, t) in enumerate(bloecke):
        brocken(p, 0.45, stoff(misch(fels, "#7d7468", t), schatten=0.7, rausch=0.1, skala=3), (0, y, z), 40 + i)
    for i, (xa, za, xb, zb, y) in enumerate(((2.2, 1.72, 3.7, 1.8, 1.75), (1.9, 0.72, 2.9, 0.76, 1.35), (6.2, 1.76, 7.85, 1.75, 1.75), (6.85, 0.78, 8.1, 0.66, 1.35))):
        n = 11
        klumpen([(xa + (xb - xa) * k / (n - 1), y, z + za + (zb - za) * k / (n - 1) + 0.09 * math.sin(math.pi * k / (n - 1)), (0.14, 0.2, 0.09 + 0.03 * (k % 2))) for k in range(n)], moos, koernung=0.025)
    # Bächlein in drei Stufen
    hell, blau = stoff("#e6f4f4", matt=True), stoff("#9fcfe0", matt=True)
    stufen = ((4.95, 1.45, 0.95, 0.42), (4.85, 0.95, 0.45, 0.58), (5.0, 0.45, 0.0, 0.78))
    for i, (x, oben, unten, b) in enumerate(stufen):
        y = 1.95 - i * 0.25
        platte([(x - b / 2, oben), (x + b / 2, oben), (x + b * 0.62, unten), (x - b * 0.62, unten)], 0.03, blau, (0, y, z), linie=0.012)
        for k in range(4):
            dx = b * (k / 3 - 0.5) * 0.8
            rohr([(x + dx, y - 0.03, z + oben - 0.04), (x + dx * 1.15, y - 0.03, z + unten + 0.1)], 0.014 + 0.007 * (k % 2), hell, linie=0, je=1)
        klumpen([(x + b * 1.35 * (k / 7 - 0.5), y - 0.08, z + unten + 0.03, (0.1, 0.07, 0.05 + 0.02 * (k % 2))) for k in range(8)], stoff("#ffffff", schatten=0.9), koernung=0.02, linie=0.009)
        for s in (-1, 1):
            stein((x + s * b * 0.85, y - 0.12, z + unten - 0.02), (0.36, 0.25, 0.22), stoff(misch(fels, "#7d7468", 0.3)), 60 + i * 2 + s)
    # Baumstamm als Steg
    s = stoff("#8f6d54", schatten=0.7, muster=("holz", "#7d5c45", 6, 2, 0.3))
    rohr([(3.0, 1.55, z + 1.98), (5.0, 1.5, z + 2.06), (7.0, 1.55, z + 2.0)], 0.15, s)
    for x in (3.0, 7.0):
        with gruppe((x, 1.5, z + 1.99), (0, 90 if x > 5 else -90, 0)):
            zylinder((0, 0, 0.12), 0.115, 0.03, stoff("#ecc994", matt=True), linie=0.008)
    klumpen([(3.7 + 0.15 * k, 1.45, z + 2.15 + 0.03 * math.sin(k), (0.11, 0.1, 0.045)) for k in range(9)], moos, koernung=0.02)
    for i, (x, zz, h, f) in enumerate(((2.45, 1.8, 0.62, "#7d9c44"), (3.3, 1.82, 0.5, "#8fa84c"), (1.95, 0.0, 0.75, "#76963e"), (3.55, 0.0, 0.6, "#8fa84c"), (6.6, 1.85, 0.58, "#7d9c44"), (7.5, 1.78, 0.66, "#8fa84c"), (6.3, 0.0, 0.62, "#76963e"), (7.45, 0.75, 0.5, "#7d9c44"), (8.35, 0.0, 0.7, "#8fa84c"))):
        farn((x, 1.2 if zz < 1 else 1.7, z + zz), h, f, 20 + i, linie=0.008)


# --- Bach -------------------------------------------------------------------------------------


def pfosten(x, y, z0, z1, r=0.055, farbe="#9a7450"):
    rohr([(x, y, z0), (x, y, z1)], r, stoff(farbe), je=1)


def wellenring(x, z, b=0.34, y=0.9):
    """Helle Ringe, wo etwas im Wasser steht."""
    for dx, dz, q in ((0.03, 0.0, 1.0), (-0.05, -0.035, 0.6)):
        kugel((x + dx, y, z + dz), (b * q * 0.5, 0.01, 0.03 * q), stoff("#e8f7fc", matt=True), linie=0, fein=0.6)


def bach_steg():
    """Langer Holzsteg mit Laterne und Angel, daran vertäut ein rotes Ruderboot, links das Bootshaus."""
    uferinseln(((1.95, 2.5),))
    z = 1.08
    # Bootshaus
    with gruppe((1.75, 2.2, z)):
        kiste((0, 0, 0), (1.5, 0.9, 1.0), stoff("#a9544a", muster=("streifen", "#95463e", 9, 0, 0.35)), rund=0.01, unten=True)
        platte([(-0.75, 0), (0.75, 0), (0, 0.62)], 0.9, stoff("#a9544a"), (0, 0, 1.0))
        for s in (-1, 1):
            with gruppe((0, -0.05, 1.7), (0, s * 39.6, 0)):
                for i in range(5):
                    kiste((s * (i + 0.5) * 0.225, 0, 0), (0.24, 1.2, 0.06), stoff(misch("#6a6f78", "#8a9098", 0.6 * (i % 2))), rund=0.012, linie=0.01)
        kiste((-0.2, -0.46, 0.02), (0.62, 0.05, 0.86), stoff("#fbf4e6"), rund=0.02, unten=True)
        kiste((-0.2, -0.49, 0.04), (0.5, 0.04, 0.76), stoff("#6f9aa8"), rund=0.015, unten=True, linie=0.009)
        with gruppe((0.45, -0.47, 0.58), (90, 0, 0)):
            ring((0, 0, 0), 0.14, 0.045, stoff("#f7f3ea"), linie=0.011)
    laubbaum((2.75, 2.5, z), 2.5, "#83b85e", 41)
    busch((0.95, 1.6, z - 0.06), 0.6, 0.4, "#79ae58", 91)
    # Steg
    for x in (3.3, 4.4, 5.5, 6.6):
        for y in (1.75, 1.2):
            pfosten(x, y, 0.55, 1.2 if y > 1.5 else 1.36, 0.055)
        wellenring(x, 0.555)
    kiste((4.85, 1.45, 1.2), (4.1, 0.75, 0.045), stoff("#a98058"), rund=0.01)
    for k in range(21):
        kiste((2.85 + k * 0.2, 1.45, 1.245), (0.185, 0.8, 0.05), stoff(misch("#d0a878", "#b98f62", (k * 5 % 7) / 7)), rund=0.012, linie=0.01)
    # Laterne und Angelrute am Ende
    rohr([(6.72, 1.4, 1.26), (6.72, 1.4, 2.35), (6.62, 1.4, 2.46), (6.5, 1.4, 2.42)], 0.03, stoff("#5f6a70"), linie=0.011)
    kiste((6.5, 1.4, 2.2), (0.15, 0.15, 0.2), stoff("#ffeaa8"), rund=0.03)
    platte([(-0.12, 0), (0.12, 0), (0, 0.11)], 0.16, stoff("#5f6a70"), (6.5, 1.4, 2.3), linie=0.011)
    rohr([(5.75, 1.1, 1.3), (6.1, 1.1, 1.9), (6.45, 1.1, 2.0)], [0.02, 0.013, 0.005], stoff("#8a5a3a"), linie=0.007)
    rohr([(6.45, 1.1, 2.0), (6.46, 1.1, 0.95)], 0.004, stoff("#5c6a58", matt=True), linie=0, je=1)
    kugel((6.46, 1.1, 0.96), 0.035, stoff("#e2574c"), linie=0.008)
    zylinder((5.45, 1.2, 1.27), 0.12, 0.2, stoff("#8fb0bc"), radius2=0.15, linie=0.012)
    # Ruderboot, liegt tief im Wasser
    x, zz = 8.05, 0.82
    platte([(-0.95, 0.46), (-0.8, 0.06), (-0.55, -0.04), (0.55, -0.04), (0.8, 0.08), (0.98, 0.52), (0.6, 0.4), (0, 0.36), (-0.6, 0.38)], 0.5, stoff("#d9604f"), (x, 1.2, zz), rund=0.05)
    rohr([(x - 0.95, 0.93, zz + 0.47), (x - 0.5, 0.92, zz + 0.38), (x, 0.92, zz + 0.36), (x + 0.5, 0.92, zz + 0.39), (x + 0.98, 0.93, zz + 0.53)], 0.03, stoff("#fbf4e6"), linie=0.011)
    rohr([(x - 0.7, 0.9, zz + 0.2), (x, 0.88, zz + 0.14), (x + 0.75, 0.9, zz + 0.23)], 0.014, stoff("#fbf4e6", matt=True), linie=0)
    rohr([(x - 0.35, 0.85, zz + 0.5), (x + 0.75, 0.8, zz + 0.02)], 0.022, stoff("#c99a66"), linie=0.009, je=1)
    platte([(-0.05, 0), (0.05, 0), (0.08, -0.26), (-0.08, -0.26)], 0.02, stoff("#c99a66"), (x + 0.72, 0.8, zz + 0.05), (0, -66, 0), linie=0.01)
    rohr([(x - 0.93, 1.1, zz + 0.44), (7.0, 1.2, 1.0), (6.62, 1.2, 1.18)], 0.014, stoff("#e8dcc0"), linie=0.006)
    for dx, b in ((-0.3, 0.9), (0.5, 0.6), (0.0, 1.3)):
        kugel((x + dx, 0.7, zz - 0.03 - 0.02 * b), (b * 0.6, 0.01, 0.018), stoff("#e8f7fc", matt=True), linie=0, fein=0.6)
    schilf((3.15, 1.0, 0.86), 0.7, 4, 6, 1)
    schilf((9.4, 1.3, 0.86), 0.62, 6, 5, 1)
    wellenring(9.4, 0.86, 0.5)


def weide(ort, h, farbe, start=0):
    """Trauerweide: runde Krone, von der lange Ruten bis fast zum Wasser hängen."""
    r = random.Random(start)
    x, y, z = ort
    s = stoff("#8f7354", schatten=0.7)
    rohr([(x, y, z), (x + 0.06 * h, y, z + 0.28 * h), (x, y, z + 0.6 * h)], [0.085 * h, 0.058 * h, 0.045 * h], s)
    for sg in (-1, 1):
        rohr([(x + 0.03 * h, y, z + 0.36 * h), (x + sg * 0.2 * h, y, z + 0.66 * h)], [0.035 * h, 0.02 * h], s, je=1)
    laub([(x + 0.34 * h * math.cos(w), y + 0.03, z + 0.72 * h + 0.13 * h * math.sin(w), 0.15 * h) for w in [math.pi * k / 6 for k in range(7)]] + [(x, y, z + 0.76 * h, 0.2 * h)],
         stoff(farbe, schatten=0.76, rausch=0.25, skala=4, licht=0.1), start, korn=0.05 * h, dichte=30, koernung=0.016 * h)
    toene = [stoff(misch(farbe, c, 0.3), schatten=0.8) for c in ("#5f8a3e", "#b9d87a", "#7fae50")]
    for i in range(27):
        u = (i + 0.5) / 27 * 2 - 1
        l = h * (0.36 + 0.24 * abs(u)) * r.uniform(0.75, 1.1)
        px, pz = x + u * 0.47 * h, z + h * (0.76 - 0.16 * u * u)
        l = min(l, pz - z - 0.05)
        yy = y - 0.14 * h - 0.012 * (i * 5 % 7)
        rohr([(px, yy, pz), (px + 0.05 * u * h, yy, pz - l * 0.5), (px + 0.04 * u * h + r.uniform(-0.03, 0.03), yy, pz - l)], [0.03 * h, 0.024 * h, 0.005 * h], toene[i % 3], linie=0.01, spitz=True)


def bach_bruecke():
    """Zwei Inseln mit Trauerweiden, dazwischen eine gewölbte Holzbrücke."""
    uferinseln(((2.2, 2.7), (7.95, 2.7)))
    weide((1.85, 2.1, 1.08), 2.9, "#8fbe60", 3)
    weide((8.25, 2.1, 1.08), 3.2, "#83b45a", 8)
    # Brücke
    x0, x1, n = 2.75, 7.4, 26

    def bogen(u):
        return 1.14 + 0.62 * math.sin(math.pi * u)
    holz, hell = stoff("#a5683f"), stoff("#c98a58")
    for y, dz in ((1.9, 0.0), (1.2, 0.0)):
        rohr([(x0 + (x1 - x0) * k / 12, y, bogen(k / 12) - 0.09 + dz) for k in range(13)], 0.075, holz, je=3)
        rohr([(x0 + (x1 - x0) * k / 12, y, bogen(k / 12) + 0.52) for k in range(13)], 0.036, hell, je=3, linie=0.012)
        for k in range(9):
            u = k / 8
            x = x0 + (x1 - x0) * u
            rohr([(x, y, bogen(u) - 0.05), (x, y, bogen(u) + (0.62 if k in (0, 4, 8) else 0.52))], 0.036 if k in (0, 4, 8) else 0.022, hell, je=1, linie=0.011)
    for k in range(n):
        u = (k + 0.5) / n
        w = math.degrees(math.atan2(0.62 * math.pi * math.cos(math.pi * u), x1 - x0))
        kiste((x0 + (x1 - x0) * u, 1.55, bogen(u)), ((x1 - x0) / n * 1.04, 0.75, 0.05), stoff(misch("#d0a070", "#b98558", (k * 5 % 7) / 7)), rund=0.01, dreh=(0, -w, 0), linie=0.01)
    for u in (0.3, 0.7):
        x = x0 + (x1 - x0) * u
        for y in (1.85, 1.25):
            pfosten(x, y, 0.6, bogen(u) - 0.1, 0.06, "#8a5a3a")
        wellenring(x, 0.605, 0.38)
    # Spiegelung im Wasser
    for dx, b, zz in ((-0.7, 1.0, 0.92), (0.4, 1.5, 0.86), (0.0, 0.8, 0.98), (1.1, 0.5, 0.94)):
        kugel((5.07 + dx, 1.0, zz), (b * 0.5, 0.01, 0.018), stoff("#e8f7fc", matt=True), linie=0, fein=0.6)
    schilf((3.55, 1.1, 0.88), 0.72, 2)
    schilf((6.55, 1.1, 0.88), 0.6, 3, 6, 1)
    busch((3.05, 1.5, 1.0), 0.8, 0.42, "#8abb5e", 94, "#fff3b8")
    busch((9.05, 1.5, 1.0), 0.6, 0.4, "#79ae58", 95)


# --- Dorf -------------------------------------------------------------------------------------


def marktstand(x, y, z, farbe, ware, b=1.7):
    """Marktstand mit gestreifter Markise, Theke und Kisten."""
    holz = stoff("#b9835a")
    for s in (-1, 1):
        rohr([(x + s * b * 0.47, y - 0.1, z), (x + s * b * 0.47, y - 0.1, z + 1.42)], 0.035, holz, je=1)
        rohr([(x + s * b * 0.47, y + 0.35, z), (x + s * b * 0.47, y + 0.35, z + 1.6)], 0.035, holz, je=1)
    kiste((x, y + 0.3, z + 0.6), (b * 0.92, 0.04, 0.95), stoff("#8a6a5a", matt=True), rund=0, linie=0, unten=True)
    kiste((x, y, z), (b, 0.6, 0.55), stoff("#c9966a", muster=("holz", "#b57f55", 6, 0, 0.35)), rund=0.02, unten=True)
    n = 8
    for k in range(n):
        f = farbe if k % 2 == 0 else "#fbf4e6"
        x0, q = x - b * 0.58 + b * 1.16 * k / n, b * 1.16 / n
        m = stoff(f, schatten=0.82)
        tuch(lambda u, v, x0=x0, q=q: (x0 + q * u, y - 0.42 + 0.85 * v, z + 1.36 + 0.46 * v - 0.05 * math.sin(math.pi * v)), m, 0.03, nu=4, nv=8, linie=0.009)
        platte([(0, 0), (q, 0), (q, -0.1)] + [(q / 2 + q / 2 * math.cos(math.pi * j / 6), -0.1 - 0.08 * math.sin(math.pi * j / 6)) for j in range(1, 6)] + [(0, -0.1)], 0.02, m, (x0, y - 0.43, z + 1.37), linie=0.009)
    r = random.Random(round(x * 10))
    for k, (f, g) in enumerate(ware):
        kx = x + (k - (len(ware) - 1) / 2) * b * 0.92 / len(ware)
        kb = b * 0.86 / len(ware)
        with gruppe((kx, y - 0.16, z + 0.6), (24, 0, 0)):
            kiste((0, 0, 0), (kb, 0.42, 0.1), stoff("#d9b07e"), rund=0.015, linie=0.011)
            for q in range(3):
                for j in range(max(2, round(kb / (g * 1.9)))):
                    m = max(2, round(kb / (g * 1.9)))
                    kugel((kb * ((j + 0.5) / m - 0.5) * 0.92, -0.13 + q * 0.13, 0.08), g * r.uniform(0.9, 1.05), stoff(f, licht=0.2), linie=0.008, fein=0.7)


def dorf_markt():
    """Markttag: Stände mit Obst, Käse und Blumen, darüber Wimpel, dahinter andere Häuser."""
    z = dorf_grund()
    dorfhaus((1.75, 3.4, z), 1.9, 1.35, "#e6d0e0", "#a4513f", "#7a5a80", giebel=False, start=4)
    dorfhaus((4.05, 3.2, z), 1.75, 2.0, "#f7dfa0", "#b5583c", "#4f7a6a", start=5)
    dorfhaus((6.25, 3.4, z), 1.9, 1.6, "#cfe0e8", "#b0523a", "#8a5a48", giebel=False, start=6)
    dorfhaus((8.05, 3.2, z), 1.45, 1.75, "#f3c4a8", "#a84f38", "#5d7894", start=7)
    # Wimpelkette zwischen zwei Masten
    for x in (1.1, 8.6):
        rohr([(x, 1.7, z), (x, 1.7, z + 2.75)], 0.035, stoff("#8a6a50"), je=1)
        kugel((x, 1.7, z + 2.78), 0.06, stoff("#e9c46a"))
    farben = ("#e2574c", "#f2c14e", "#5f9ac0", "#7fb35a", "#f08aa0")

    def seil(u):
        return (1.1 + 7.5 * u, z + 2.7 - 0.5 * (1 - (2 * ((u * 2) % 1.0001) - 1) ** 2))
    rohr([(seil(k / 32)[0], 1.66, seil(k / 32)[1]) for k in range(33)], 0.009, stoff("#8a7a68"), linie=0, je=1)
    for k in range(27):
        px, pz = seil((k + 0.7) / 28)
        platte([(-0.1, 0), (0.1, 0), (0, -0.23)], 0.015, stoff(farben[k % 5]), (px, 1.64, pz), (0, 4 * (-1) ** k, 0), linie=0.009)
    marktstand(2.6, 1.5, z, "#d9604f", (("#e2574c", 0.06), ("#f2a53c", 0.068), ("#a4c95a", 0.06)), 1.9)
    marktstand(5.2, 1.5, z, "#5f9a78", (("#f7d774", 0.085), ("#f3e3b0", 0.075), ("#e8a850", 0.08)), 1.7)
    # Blumenwagen
    x = 7.55
    kiste((x, 1.4, z + 0.34), (1.15, 0.5, 0.26), stoff("#6f9ab0"), rund=0.03, unten=True)
    for s in (-1, 1):
        rad(x + s * 0.32, 1.1, z + 0.2, 0.19)
    rohr([(x + 0.55, 1.3, z + 0.5), (x + 0.98, 1.3, z + 0.72)], 0.025, stoff("#8a5a3a"), linie=0.009, je=1)
    for k in range(9):
        blume((x - 0.48 + 0.12 * k, 1.35 - 0.03 * (k % 2), z + 0.56), 0.28 + 0.07 * (k * 5 % 3), farben[k % 5], start=k)
    # Fässer und Kisten neben den Ständen
    for dx, q in ((3.85, 0.2), (1.35, 0.18)):
        drehform([(q * 0.8, 0), (q, q * 1.2), (q * 0.8, q * 2.4)], stoff("#a8744c", muster=("streifen", "#8f5f3c", 16, 0, 0.3)), (dx, 1.3, z))
        for k in (0.5, 1.9):
            ring((dx, 1.3, z + q * k), q * 0.94, 0.014, stoff("#5a5f66"), linie=0.006)


def dorf_platz():
    """Brunnenplatz: grosser runder Springbrunnen vor dem Gemeindehaus mit Laubengang, Bänke und Kübel."""
    z = dorf_grund()
    # Gemeindehaus mit Bögen
    wand = stoff("#f3e2bd", schatten=0.8)
    with gruppe((4.95, 3.3, z)):
        kiste((0, 0, 0), (3.7, 1.0, 2.05), wand, rund=0.01, unten=True)
        walmdach((0, 0, 2.05), 4.05, 1.35, 1.0, 2.7, "#a84f38", reihen=9)
        kiste((0, 0, 1.1), (3.8, 1.08, 0.08), stoff("#d9c096"), rund=0.02)
        for k in range(5):
            x = (k - 2) * 0.7
            platte([(-0.24, 0), (0.24, 0)] + [(0.24 * math.cos(math.pi * j / 10), 0.62 + 0.24 * math.sin(math.pi * j / 10)) for j in range(11)], 0.06, stoff("#8f6f62" if k != 2 else "#8a4a3a"), (x, -0.5, 0.02), linie=0.012)
            fenster((x, -0.5, 1.58), 0.3, 0.46, laden="#7a5a48")
        # Türmchen mit Uhr, ohne Zeichen
        kiste((0, -0.1, 2.5), (0.72, 0.6, 0.85), wand, rund=0.01, unten=True)
        platte([(-0.48, 0), (0.48, 0), (0, 0.68)], 0.72, stoff("#a84f38"), (0, -0.1, 3.35))
        with gruppe((0, -0.42, 2.98), (90, 0, 0)):
            zylinder((0, 0, 0), 0.22, 0.03, stoff("#fbf6ea"), linie=0.012)
        for w, l in ((-50, 0.12), (70, 0.16)):
            w = math.radians(w)
            rohr([(0, -0.47, 2.98), (l * math.sin(w), -0.47, 2.98 + l * math.cos(w))], 0.011, stoff("#5a4a48", matt=True), linie=0, je=1)
    laubbaum((1.75, 2.4, z), 2.4, "#9dba62", 51)
    laubbaum((8.25, 2.6, z), 2.6, "#a5b866", 52)
    # Springbrunnen
    st = stoff("#c9c0b0", schatten=0.74)
    x, y = 4.95, 2.35
    drehform([(1.1, 0), (1.12, 0.1), (1.0, 0.14), (1.02, 0.4), (1.12, 0.44), (1.12, 0.52), (0.96, 0.52), (0.96, 0.42)], st, (x, y, z))
    zylinder((x, y, z + 0.38), 0.96, 0.07, stoff("#8fd0ea", matt=True), linie=0)
    drehform([(0.2, 0.3), (0.13, 0.55), (0.12, 0.8), (0.5, 0.98), (0.54, 1.06), (0.46, 1.06), (0.1, 1.02), (0.08, 1.28), (0.24, 1.38), (0.2, 1.42), (0.05, 1.42), (0, 1.52)], st, (x, y, z))
    strahl = stoff("#dff3fa", matt=True)
    for s in (-1, 1):
        rohr([(x, y - 0.2, z + 1.52), (x + s * 0.14, y - 0.22, z + 1.7), (x + s * 0.36, y - 0.25, z + 1.48), (x + s * 0.42, y - 0.25, z + 1.1)], [0.014, 0.022, 0.024, 0.02], strahl, linie=0.007)
        for d in (0.2, 0.5):
            rohr([(x + s * d, y - 0.5, z + 1.04), (x + s * (d + 0.1), y - 0.56, z + 0.85), (x + s * (d + 0.14), y - 0.6, z + 0.5)], [0.018, 0.022, 0.026], strahl, linie=0.007)
    klumpen([(x - 0.7 + 0.2 * k, y - 0.75, z + 0.5, (0.09, 0.05, 0.028)) for k in range(8)], stoff("#ffffff", schatten=0.92), koernung=0.016, linie=0.007)
    # Bänke und Kübel
    for bx in (2.75, 7.15):
        for q in (0.38, 0.62, 0.76):
            kiste((bx, 1.5 + (0.12 if q > 0.5 else -0.05), z + q), (1.0, 0.3 if q < 0.5 else 0.05, 0.06 if q < 0.5 else 0.1), stoff("#b9835a"), rund=0.015, linie=0.012)
        for s in (-1, 1):
            rohr([(bx + s * 0.4, 1.35, z), (bx + s * 0.4, 1.35, z + 0.36), (bx + s * 0.4, 1.65, z + 0.82)], 0.025, stoff("#5a5f66"), linie=0.01, je=1)
    blumenkuebel((3.5, 1.3, z), 0.6, 5, "#f7c04a")
    blumenkuebel((6.4, 1.3, z), 0.6, 6)


# --- Berge ------------------------------------------------------------------------------------


def berge_huette():
    """Verschneite Berghütte mit rauchendem Kamin, warmem Licht, Bank und Ski."""
    h = berge_grund()
    z = h(5.0) - 0.05
    reifbaum((1.6, 2.6, h(1.6) - 0.1), 2.5, 12)
    for i, (x, g) in enumerate(((2.75, 2.1), (7.95, 2.4), (8.8, 1.7), (9.45, 1.15))):
        tanne((x, 2.5, h(x) - 0.08), g, "#5f8f8a", 20 + i, schnee=1)
    b, hw = 2.9, 1.25
    with gruppe((5.2, 2.0, z)):
        kiste((0, 0, 0), (b + 0.12, 1.2, 0.32), stoff("#8d97ab"), rund=0.03, unten=True)
        for k in range(6):
            kiste((0, 0, 0.3 + k * 0.17), (b, 1.1, 0.175), stoff(misch("#a5714c", "#8f5f3f", 0.8 * (k % 2))), rund=0.07, unten=True, linie=0.012)
            for s in (-1, 1):
                with gruppe((s * (b / 2 - 0.1), -0.56, 0.385 + k * 0.17), (90, 0, 0)):
                    zylinder((0, 0, 0), 0.075, 0.06, stoff("#d9a873"), linie=0.01)
        platte([(-b / 2, 0), (b / 2, 0), (0, 0.98)], 1.1, stoff("#9a6846", muster=("streifen", "#875838", 6, 0, 0.35)), (0, 0, hw + 0.05))
        # Dach mit dicker Schneedecke
        w = math.degrees(math.atan2(0.98, b / 2))
        lang = math.hypot(0.98, b / 2) + 0.32
        for s in (-1, 1):
            with gruppe((0, -0.1, hw + 1.08), (0, s * w, 0)):
                kiste((s * lang / 2, 0, -0.02), (lang, 1.6, 0.09), stoff("#7a5038"), rund=0.02)
                kiste((s * lang / 2, 0, 0.1), (lang + 0.03, 1.62, 0.18), stoff("#ffffff", schatten=0.86), rund=0.085)
        klumpen([(0.1 * k, -0.86, hw + 1.17 - 0.07 * abs(k), (0.13, 0.08, 0.1)) for k in range(-3, 4)], stoff("#ffffff", schatten=0.86), koernung=0.022)
        for k in range(9):
            u = (k - 4) / 4.4
            platte([(-0.03, 0), (0.03, 0), (0, -0.17 - 0.07 * (k % 3))], 0.02, stoff("#c5e3f3"), (u * 1.62, -0.95, hw + 1.0 - abs(u) * 1.1), linie=0.008, spitz=True)
        # Kamin und Rauch
        kiste((0.85, 0.1, hw + 0.55), (0.32, 0.32, 0.95), stoff("#9aa3b5"), rund=0.02, unten=True)
        schneehaufen((0.85, 0.0, hw + 1.5), 0.36, 0.13, 5)
        # Tür und Fenster mit warmem Licht
        kiste((-0.55, -0.58, 0.05), (0.6, 0.08, 1.08), stoff("#d9a873"), rund=0.03, unten=True)
        kiste((-0.55, -0.62, 0.08), (0.48, 0.06, 0.98), stoff("#6f8f7a"), rund=0.02, unten=True, linie=0.01)
        kugel((-0.38, -0.67, 0.55), 0.03, stoff("#e9c46a"), linie=0.007)
        for x, zz, g in ((0.5, 0.82, 0.6), (0.0, hw + 0.42, 0.36)):
            kiste((x, -0.57, zz), (g + 0.1, 0.06, g + 0.02), stoff("#fbf4e6"), rund=0.02)
            kiste((x, -0.6, zz), (g, 0.05, g - 0.08), stoff("#ffd98a", matt=True), rund=0.01, linie=0.008)
            kiste((x, -0.63, zz), (0.035, 0.03, g - 0.08), stoff("#fbf4e6", matt=True), rund=0, linie=0)
            kiste((x, -0.63, zz), (g, 0.03, 0.035), stoff("#fbf4e6", matt=True), rund=0, linie=0)
        for s in (-1, 1):
            kiste((0.5 + s * 0.47, -0.58, 0.82), (0.24, 0.05, 0.62), stoff("#c9584c"), rund=0.02, linie=0.011)
        # Bank
        kiste((0.62, -0.95, 0.3), (0.95, 0.26, 0.06), stoff("#c9966a"), rund=0.015)
        for s in (-1, 1):
            kiste((0.62 + s * 0.36, -0.95, 0.0), (0.07, 0.2, 0.3), stoff("#a5714c"), rund=0.01, unten=True)
    rauch = stoff("#f4f8fc", schatten=0.93)
    klumpen([(6.08 + 0.16 * math.sin(k * 1.1) + 0.05 * k, 2.6, z + hw + 1.75 + 0.2 * k, 0.09 + 0.03 * k) for k in range(6)], rauch, koernung=0.03, linie=0.011)
    # Ski und Stöcke lehnen an der Wand
    for x, w, f in ((3.62, 9, "#d9604f"), (3.78, 12, "#d9604f")):
        with gruppe((x, 1.25, z), (0, w, 0)):
            rohr([(0, 0, 0), (0, 0, 1.3), (-0.02, -0.03, 1.42), (-0.06, -0.12, 1.48)], [0.04, 0.04, 0.035, 0.02], stoff(f), linie=0.011)
    schneehaufen((3.6, 1.2, z - 0.04), 0.9, 0.2, 7)
    schneehaufen((7.05, 1.3, z - 0.04), 1.0, 0.26, 8)
    fels_schnee((2.35, 1.4, h(2.35) - 0.1), 0.8, 0.45, 9, "#a3adc0")


def berge_wasserfall():
    """Zugefrorener Wasserfall in einer Felswand, unten ein vereister Teich."""
    h = berge_grund()
    z = h(5.0) - 0.08
    for i, (x, g) in enumerate(((1.15, 1.5), (1.8, 2.3), (8.6, 2.5), (9.35, 1.5))):
        tanne((x, 2.6, h(x) - 0.08), g, "#5f8f8a", 30 + i, schnee=1)
    fels = "#8492ad"
    bloecke = (  # Umriss, Tiefe y, Farbanteil
        ([(3.6, 0), (3.55, 2.2), (3.95, 3.1), (5.0, 3.3), (6.1, 3.15), (6.6, 2.3), (6.6, 0)], 2.6, 0.75),
        ([(2.45, 0), (2.4, 1.2), (2.75, 2.35), (3.4, 2.95), (4.05, 2.8), (4.2, 1.6), (4.25, 0)], 2.2, 0.1),
        ([(5.85, 0), (5.95, 1.7), (6.1, 2.9), (6.75, 3.05), (7.5, 2.3), (7.75, 1.1), (7.8, 0)], 2.2, 0.3),
        ([(2.1, 0), (2.1, 0.7), (2.6, 1.15), (3.4, 1.0), (3.75, 0.45), (3.8, 0)], 1.8, 0.5),
        ([(6.45, 0), (6.5, 0.6), (7.0, 1.1), (7.8, 0.95), (8.15, 0.4), (8.2, 0)], 1.8, 0.6),
    )
    for i, (p, y, t) in enumerate(bloecke):
        farbe = misch(fels, "#6b7894", t)
        brocken(p, 0.4, stoff(farbe, schatten=0.7, rausch=0.1, skala=2.5), (0, y, z), 90 + i)
        xs, hoch = [q[0] for q in p], max(q[1] for q in p)
        b, m = max(xs) - min(xs), (max(xs) + min(xs)) / 2
        platte([(m - 0.32 * b, hoch * 0.5), (m - 0.14 * b, hoch * 0.58), (m - 0.08 * b, hoch * 0.44), (m - 0.26 * b, hoch * 0.36)], 0.01, stoff(misch(farbe, "#c3cde0", 0.45), matt=True), (0, y - 0.24, z), linie=0)
    # Eis: dicke Säulen, die unten breiter werden
    r = random.Random(4)
    for lage, (n, farbe, y) in enumerate(((7, "#9fd0ea", 2.1), (6, "#c5e6f5", 1.9))):
        for k in range(n):
            u = (k + 0.5) / n * 2 - 1
            x = 5.0 + u * (0.72 - 0.08 * lage)
            q = r.uniform(0.11, 0.16)
            oben, unten = 3.12 - 0.12 * u * u - 0.25 * lage, 0.05 if (k + lage) % 3 else r.uniform(0.7, 1.4)
            rohr([(x, y, z + oben), (x + 0.03 * u, y - 0.06, z + (oben + unten) / 2), (x + 0.12 * u, y - 0.08, z + unten)], [q * 0.8, q, q * (1.25 if unten < 0.1 else 0.1)],
                 stoff(misch(farbe, "#e6f5fc", 0.4 * r.random()), schatten=0.84), linie=0.011, spitz=unten > 0.1)
    for k in range(7):
        x = 4.4 + 0.2 * k
        rohr([(x, 1.7, z + 2.6 - 0.2 * (k % 3)), (x + 0.02, 1.7, z + 1.7 - 0.3 * (k % 2))], 0.016, stoff("#ffffff", matt=True), linie=0, je=1)
    klumpen([(3.95 + 0.19 * k, 2.0, z + 3.2 + 0.05 * math.sin(k * 1.9), (0.17, 0.25, 0.11)) for k in range(12)], stoff("#ffffff", schatten=0.86), koernung=0.028)
    for p in (((2.62, 2.0), (2.85, 2.38), (3.4, 2.9), (3.8, 2.86), (4.0, 2.72)), ((6.12, 2.82), (6.4, 2.95), (6.75, 2.98), (7.2, 2.55), (7.52, 2.2))):
        # Schnee liegt auf der Schulter des Felsens und wird zum Rand hin dünn
        punkte = [(a[0] + (b[0] - a[0]) * q / 5, a[1] + (b[1] - a[1]) * q / 5) for a, b in zip(p, p[1:]) for q in range(5)] + [p[-1]]
        n = len(punkte)
        klumpen([(x, 2.0, z + q, (0.15, 0.2, 0.05 + 0.1 * math.sin(math.pi * (k + 0.5) / n) + 0.015 * (k % 2))) for k, (x, q) in enumerate(punkte)], stoff("#ffffff", schatten=0.86), koernung=0.026)
    for xa, za, xb, zb, y in ((2.25, 1.02, 3.35, 1.06, 1.55), (6.65, 0.95, 7.75, 0.96, 1.55)):
        n = 9
        klumpen([(xa + (xb - xa) * k / (n - 1), y, z + za + (zb - za) * k / (n - 1), (0.13, 0.2, 0.075 + 0.02 * (k % 2))) for k in range(n)], stoff("#ffffff", schatten=0.86), koernung=0.024)
    # Vereister Teich mit Rissen und Schneerand
    platte([(1.35 * math.cos(TAU * k / 50), 0.13 * math.sin(TAU * k / 50)) for k in range(50)], 0.02, stoff("#b5def2", matt=True), (5.0, 1.45, z + 0.12), linie=0.014)
    for p in (((4.2, 0.12), (4.6, 0.16), (4.9, 0.1)), ((5.2, 0.17), (5.5, 0.1), (5.9, 0.14))):
        rohr([(x, 1.42, z + q) for x, q in p], 0.008, stoff("#ffffff", matt=True), linie=0, je=1)
    for s in (-1, 1):
        schneehaufen((5.0 + s * 1.5, 1.3, z - 0.02), 0.95, 0.24, 11 + s)


ABSCHNITTE = {
    "haus": (haus_kueche, haus_bad), "garten": (garten_beet, garten_teich), "wald": (wald_lichtung, wald_schlucht),
    "bach": (bach_steg, bach_bruecke), "dorf": (dorf_markt, dorf_platz), "berge": (berge_huette, berge_wasserfall),
}
