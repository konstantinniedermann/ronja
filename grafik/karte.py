"""Hintergrund der Levelauswahl, 2048 × 1152: eine Landschaft, durch die ein Weg alle sechs Orte verbindet.

grafik/blender.sh grafik/karte.py

ORTE sind die Mitten der Rundbilder als Anteile des Bildes (x von links, y von oben). Unter jedem Ort bleibt die
Spalte für Schild und Sterne ruhig, der oberste Streifen für Titel und Knöpfe auch. Alles Gezeichnete steht darum
über den unteren und unter den oberen Orten. Breite Handys zeigen nur das Höhenband von 9 bis 91 Prozent.
"""
import math
import random

from formen import (
    bild, grasbueschel, gruppe, kiste, kugel, misch, platte, rohr, stein, stimmung, stoff, szene, verlauf,
)
from haus import dorfhaus, haus
from packen import teil_schreiben, webp
from welten import (
    HERBST, herbstblatt,    blume, busch, fels_schnee, gipfel, laubbaum, pilz, schilf, schneehaufen, schneehund, tanne, wolke,
)

GROESSE = (2048, 1152)
B, H = 10.24, 5.76
ORTE = ((0.10, 0.616), (0.26, 0.387), (0.42, 0.616), (0.58, 0.387), (0.74, 0.616), (0.90, 0.387))
P = [(x * B, (1 - y) * H) for x, y in ORTE]


def weg_punkte(je=24):
    """Der Weg schwingt sich von Ort zu Ort: waagrecht am Ort, dazwischen hinauf und hinunter."""
    aus = [(-0.5, P[0][1] - 0.12)]
    for (x0, z0), (x1, z1) in zip(P, P[1:]):
        aus += [(x0 + (x1 - x0) * k / je, z0 + (z1 - z0) * (1 - math.cos(math.pi * k / je)) / 2) for k in range(je)]
    return aus + [P[-1], (B + 0.5, P[-1][1] - 0.05)]


def streifen(punkte, breite, farbe, y, linie=None, muster=None):
    """Band entlang einer Linie. breite: Zahl oder Liste."""
    n = len(punkte)
    b = breite if isinstance(breite, list) else [breite] * n
    links, rechts = [], []
    for i, (x, z) in enumerate(punkte):
        x0, z0 = punkte[max(0, i - 1)]
        x1, z1 = punkte[min(n - 1, i + 1)]
        l = math.hypot(x1 - x0, z1 - z0)
        nx, nz = -(z1 - z0) / l, (x1 - x0) / l
        links.append((x + nx * b[i] / 2, z + nz * b[i] / 2))
        rechts.append((x - nx * b[i] / 2, z - nz * b[i] / 2))
    platte(links + rechts[::-1], 0.02, stoff(farbe, matt=True, muster=muster), (0, y, 0), linie=linie)


def glatt(stuetzen, je=12):
    """Kurve durch (z, x, breite), von oben nach unten."""
    aus = []
    p = [stuetzen[0], *stuetzen, stuetzen[-1]]
    for i in range(1, len(p) - 2):
        a, b, c, d = p[i - 1 : i + 3]
        for s in range(je):
            t = s / je
            aus.append(tuple(0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t**3) for q in range(3)))
    return aus + [stuetzen[-1]]


def flaeche(punkte, farbe, y, linie=0):
    """Weich gerundete Farbfläche im Gelände."""
    n, je = len(punkte), 8
    aus = []
    for i in range(n):
        a, b, c, d = (punkte[(i + k) % n] for k in (-1, 0, 1, 2))
        for s in range(je):
            t = s / je
            aus.append(tuple(0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t**3) for q in (0, 1)))
    platte(aus, 0.02, stoff(farbe, matt=True), (0, y, 0), linie=linie)


FLUSS = glatt(((4.1, 6.5, 0.02), (4.05, 6.72, 0.06), (3.96, 6.78, 0.1), (3.84, 6.62, 0.17), (3.66, 6.34, 0.28), (3.4, 6.14, 0.46), (3.0, 5.97, 0.85), (2.4, 5.94, 1.22), (1.7, 5.9, 1.36), (0.9, 5.76, 1.6), (0.2, 5.6, 1.9), (-0.4, 5.5, 2.1)))


def landschaft():
    kiste((B / 2, 60, 3), (30, 0.1, 9), verlauf([(3.9, "#e8f5f2"), (4.6, "#bfe3f3"), (5.8, "#8fcdf0")]), rund=0, linie=0)
    stimmung("#ffffff", 0.35)
    wolke(3.9, 4.98, 0.42, start=2)
    wolke(6.9, 5.08, 0.34, start=5)
    # Ferne
    stimmung("#d9ecee", 0.5, "#7f9aa0", 0.5)
    platte([(-1, 0)] + [(-1 + 12.5 * k / 80, 4.28 + 0.13 * math.sin(k * 0.17) + 0.05 * math.sin(k * 0.41)) for k in range(81)] + [(11.5, 0)], 0.1, stoff("#7db07a", matt=True), (0, 50, 0), linie=0)
    # Berge hinter dem letzten Ort
    stimmung("#e4f0fa", 0.3, "#5f6b85", 0.6)
    gipfel(8.62, 3.5, 1.5, 0.92, 46, 8, fels="#8da1c4")
    gipfel(9.98, 3.5, 1.7, 0.98, 46.5, 3, fels="#8da1c4")
    gipfel(9.25, 3.4, 2.0, 1.26, 45, 6, fels="#7d92b8")
    # Wiesen
    stimmung("#e9f4dc", 0.16, "#4f6a3a", 0.7)
    platte([(-1, -1)] + [(-1 + 12.5 * k / 80, 4.1 + 0.07 * math.sin(k * 0.23 + 1)) for k in range(81)] + [(11.5, -1)], 0.1, stoff("#a6d672", matt=True), (0, 40, 0), linie=0)
    stimmung("#e9f4dc", 0.1, "#4f6a3a", 0.7)
    flaeche([(-1, 3.0), (0.6, 3.3), (2.0, 2.6), (3.2, 1.7), (3.3, -1), (-1, -1)], "#98cd62", 39)
    flaeche([(-1, 1.0), (0.8, 0.72), (2.2, 0.5), (3.4, -0.2), (3, -1.5), (-1, -1.5)], "#8ac456", 38.5)
    # Herbstboden um den Wald
    flaeche([(3.46, 3.6), (4.3, 4.02), (5.05, 3.75), (5.3, 2.9), (5.05, 1.8), (5.2, 0.5), (4.9, -0.8), (3.5, -0.8), (3.52, 0.6), (3.42, 2.0)], "#dcb963", 38)
    flaeche([(3.7, 0.4), (4.3, 0.55), (4.9, 0.3), (4.8, -0.8), (3.7, -0.8)], "#d0a850", 37.9)
    # Dorfplatz
    flaeche([(6.86, 3.4), (7.6, 3.75), (8.32, 3.4), (8.36, 2.0), (8.3, 0.7), (8.5, -0.8), (6.8, -0.8), (6.84, 0.8), (6.72, 2.2)], "#e6d9b2", 37.8)
    # Schnee
    stimmung("#f2f8ff", 0.1, "#7f95b8", 0.7)
    flaeche([(8.42, 3.0), (8.7, 3.72), (9.5, 3.85), (11, 3.8), (11, -1), (8.75, -1), (8.52, 0.3), (8.62, 1.4), (8.4, 2.2)], "#f1f7fd", 37.7, linie=0.012)
    flaeche([(8.9, 1.0), (9.8, 0.8), (11, 1.0), (11, -1), (8.95, -1)], "#e2edf8", 37.6)


def fluss():
    # Der Bach kommt aus einem fernen See am Horizont
    stimmung("#e2f1ee", 0.3, "#4f7a86", 0.5)
    flaeche([(5.75, 4.12), (6.2, 4.17), (6.9, 4.16), (7.2, 4.12), (6.9, 4.07), (6.2, 4.06)], "#5cb8e2", 37, linie=0.008)
    stimmung("#e2f1ee", 0.1, "#4f7a86", 0.7)
    mitte = [(x, z) for z, x, _ in FLUSS]
    breit = [b for _, _, b in FLUSS]
    streifen(mitte, [b * 1.12 + 0.05 for b in breit], "#ead9a8", 36)
    streifen(mitte, breit, "#5cb8e2", 35, linie=0.012)
    streifen(mitte, [b * 0.62 for b in breit], "#7ccaec", 34.8)
    r = random.Random(2)
    for i in range(26):
        z, x, b = FLUSS[r.randrange(28, len(FLUSS) - 4)]
        l = r.uniform(0.08, 0.2) * min(1.3, b)
        kugel((x + r.uniform(-0.36, 0.36) * b, 34, z), (l, 0.01, 0.011), stoff("#e8f7fc", matt=True), linie=0, fein=0.6)


def weg():
    stimmung("#fff6e0", 0.1, "#8a6a48", 0.7)
    p = weg_punkte()
    streifen(p, 0.36, "#f2dfb0", 30, linie=0.014)
    streifen(p, 0.2, "#f9ebc6", 29.9)
    # Kleine Holzbrücke über den Bach
    stimmung("#fff6e0", 0.1, "#5a3f2e", 0.8)
    steg = [q for q in p if 5.7 < q[0] < 6.5]
    streifen(steg, 0.44, "#c98f5a", 29, linie=0.016)
    for (x0, z0), (x1, z1) in zip(steg, steg[1:]):
        w = math.degrees(math.atan2(z1 - z0, x1 - x0))
        kiste(((x0 + x1) / 2, 28.8, (z0 + z1) / 2), (0.052, 0.03, 0.4), stoff("#dba873"), rund=0.01, dreh=(0, -w, 0), linie=0.007)


def boden():
    """Kleine Zeichen im Gelände: Büschel, Laub, Pflastersteine und Schneewellen, blass und weg von Weg und Orten."""
    r = random.Random(11)
    punkte = weg_punkte()

    def frei(x, z):
        return min(math.hypot(x - a, z - b) for a, b in punkte) > 0.36 and (x > P[0][0] or abs(z - P[0][1]) > 0.4) and all(abs(x - a) > 0.62 or z > b or z < b - 1.25 for a, b in P)

    stimmung("#e9f4dc", 0.25, "#5f8a44", 0.6)
    for i in range(60):
        x, z = r.uniform(0.1, 3.3), r.uniform(0.3, 3.3)
        if frei(x, z):
            grasbueschel((x, 28, z), 0.09, stoff("#86c052"), i, 5, 0.022, linie=0.005)
    stimmung("#f5e3b0", 0.3, "#8a6238", 0.5)
    for i in range(70):
        x, z = r.uniform(3.7, 4.95), r.uniform(0.2, 3.3)
        if frei(x, z):
            herbstblatt((x, 28, z), 0.075, HERBST[i % 5], r.uniform(-90, 90))
    stimmung("#f3ead0", 0.35, "#8a7862", 0.5)
    for i in range(80):
        x, z = r.uniform(7.0, 8.15), r.uniform(0.2, 2.9)
        if frei(x, z):
            kugel((x, 28, z), (r.uniform(0.05, 0.08), 0.01, 0.028), stoff(("#d2c29a", "#dccda6")[i % 2]), linie=0.005)
    stimmung("#f2f8ff", 0.2, "#7f95b8", 0.5)
    for i in range(26):
        x, z = r.uniform(8.85, 10.2), r.uniform(0.2, 3.0)
        if frei(x, z):
            l = r.uniform(0.09, 0.16)
            rohr([(x - l, 28, z), (x, 28, z + 0.03), (x + l, 28, z)], [0.003, 0.01, 0.003], stoff("#c6d8ec", matt=True), linie=0)


def orte():
    # Über dem Haus: das Haus am Hang mit Bäumen
    stimmung("#eef5e4", 0.12, "#4a3a34", 0.7)
    laubbaum((0.16, 24, 3.2), 0.95, "#79b850", 3)
    laubbaum((1.78, 24, 3.62), 0.66, "#8cc45c", 4)
    haus((0.92, 22, 3.18), 0.29, 14)
    for i, (x, z) in enumerate(((0.32, 3.08), (1.6, 3.2))):
        busch((x, 19, z), 0.42, 0.22, "#7fb850", 30 + i, ("#f7a8c0", "#ffffff")[i])
    # Unter dem Garten: Obstbaum, Zaun und Beete
    laubbaum((2.24, 16, 0.95), 1.0, "#6cb545", 7)
    laubbaum((3.16, 16, 1.12), 0.8, "#86c255", 9)
    for i in range(11):
        x = 2.08 + i * 0.115
        platte([(-0.04, 0), (0.04, 0), (0.04, 0.23), (0, 0.29), (-0.04, 0.23)], 0.03, stoff(("#e2b67c", "#d3a468")[i % 2]), (x, 14, 0.72), rund=0.006, linie=0.009)
    kiste((2.66, 14.1, 0.84), (1.26, 0.03, 0.04), stoff("#b9854f"), rund=0.006, linie=0.008)
    for i in range(8):
        blume((2.06 + 0.17 * i, 13, 0.5 + 0.03 * (i % 2)), 0.22, ("#ffffff", "#ffe27a", "#f7a8c0", "#e2574c")[i % 4], start=i)
    for i, x in enumerate((0.2, 0.62, 1.1, 1.62)):
        grasbueschel((x, 13, 0.42 + 0.05 * (i % 2)), 0.15, stoff("#6fae44"), i, 6, 0.03, linie=0.007)
    # Über dem Wald: Herbstbäume und Tannen
    for i, (x, z, h, f) in enumerate(((3.72, 3.28, 0.98, "#ec8a2c"), (4.86, 3.3, 0.92, "#e2662f"), (4.28, 3.42, 1.0, "#f0b03a"), (4.02, 3.08, 0.72, "#e2662f"), (4.6, 3.06, 0.76, "#ec8a2c"))):
        laubbaum((x, 24 - i, z), h, f, 20 + i, "#6d4a35")
    tanne((3.5, 18, 3.02), 0.55, "#5f8f4a", 2)
    tanne((5.0, 18, 3.02), 0.5, "#5f8f4a", 5)
    pilz((3.72, 13, 0.36), 0.24)
    pilz((3.9, 13, 0.32), 0.15)
    pilz((4.72, 13, 0.36), 0.2)
    # Am Bach: Schilf, Steine und ein Boot
    for i, (x, z, h) in enumerate(((5.2, 1.36, 0.5), (6.68, 1.2, 0.5), (4.86, 0.42, 0.55), (6.6, 0.36, 0.5))):
        schilf((x, 14, z), h, 3 + i, 6, 2)
    for i, (x, z) in enumerate(((5.1, 1.0), (6.62, 0.86), (6.5, 0.24), (5.0, 0.24))):
        stein((x, 13.5, z), (0.24, 0.1, 0.15), stoff("#c3c4bc"), 50 + i)
    x, z = 5.78, 1.02
    platte([(-0.4, 0.2), (-0.32, 0.02), (-0.22, -0.03), (0.22, -0.03), (0.32, 0.03), (0.42, 0.23), (0.22, 0.16), (-0.2, 0.15)], 0.1, stoff("#d9604f"), (x, 13, z), rund=0.02, linie=0.013)
    rohr([(x - 0.4, 12.9, z + 0.2), (x - 0.2, 12.9, z + 0.155), (x + 0.22, 12.9, z + 0.165), (x + 0.42, 12.9, z + 0.23)], 0.016, stoff("#fbf4e6"), linie=0.007)
    rohr([(x - 0.12, 12.8, z + 0.25), (x + 0.32, 12.8, z - 0.02)], 0.012, stoff("#c99a66"), linie=0.006, je=1)
    kugel((x, 12.7, z - 0.045), (0.4, 0.01, 0.014), stoff("#e8f7fc", matt=True), linie=0)
    # Über dem Dorf: Häuserzeile mit Kirchturm
    stimmung("#f6eddf", 0.12, "#4a3a34", 0.7)
    with gruppe((7.62, 26, 3.2)):
        kiste((0, 0, 0), (0.26, 0.2, 0.92), stoff("#f3e6cc"), rund=0.01, linie=0.012, unten=True)
        platte([(-0.19, 0), (0.19, 0), (0.05, 0.16), (0, 0.42), (-0.05, 0.16)], 0.2, stoff("#a84f38"), (0, 0, 0.92), linie=0.012)
        with gruppe((0, -0.12, 0.72), (90, 0, 0)):
            kugel((0, 0, 0), (0.075, 0.075, 0.01), stoff("#fbf6ea", matt=True), linie=0.007)
    dorfhaus((7.06, 24, 3.12), 1.0, 0.85, "#f6cf96", "#c2573a", groesse=0.52, start=0)
    dorfhaus((8.12, 24, 3.12), 1.0, 0.95, "#cfe0cf", "#b04c34", "#5a7f62", groesse=0.5, start=1)
    dorfhaus((7.62, 22, 3.04), 1.05, 0.7, "#f3c4a8", "#a84f38", "#5d7894", groesse=0.52, start=2)
    for i, x in enumerate((6.98, 7.3, 7.9, 8.2)):
        busch((x, 12, 0.36), 0.3, 0.18, "#7fae50", 60 + i, "#e8564c")
    # Unter den Bergen: verschneite Tannen und ein Schneehund
    stimmung("#eaf4fd", 0.12, "#4f5f7a", 0.7)
    for i, (x, z, h) in enumerate(((8.86, 0.72, 1.1), (9.86, 0.84, 1.05), (9.4, 0.98, 0.9), (10.16, 0.42, 1.0))):
        tanne((x, 16 - i * 0.3, z), h, "#4a8a86", 10 + i, schnee=1)
    with gruppe((9.42, 12, 0.5), groesse=0.62):
        schneehund()
    schneehaufen((8.9, 12, 0.5), 0.5, 0.14, 3)
    fels_schnee((9.86, 12, 0.46), 0.42, 0.24, 4, "#a3adc0")


def main():
    from PIL import Image

    szene(32)
    landschaft()
    fluss()
    weg()
    boden()
    orte()
    p = bild("karte", GROESSE, neigung=0, standlinie=0, mitte_x=B / 2)
    teil_schreiben("welt", {"karte": webp(Image.open(p).convert("RGB"), "geschichte/karte", 88)})


if __name__ == "__main__":
    main()
