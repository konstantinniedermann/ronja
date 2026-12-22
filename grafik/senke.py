"""Rückwand der Senken je Welt: Wo der Boden tiefer liegt, sieht man hinten eine helle Böschung oder Wand.

Bild 512 × 256, waagrecht kachelbar. z = 0 ist die Bodenlinie; eine Bodenkachel ist 0.48 hoch, meist sieht man nur sie.
Anders als der Abgrund (abgrund.py) ist die Rückwand hell und freundlich. Gerendert über grafik/welten.py --nur=senke.
"""
import math
import random

from formen import band, grasbueschel, halm, kiste, klumpen, kugel, misch, platte, rohr, stein, stimmung, stoff, verlauf
from welten import HERBST, blume, herbstblatt, pilz

B = 2.56


def wand(rand, stufen, kante, y=3.0, dicke=0.022):
    """Fläche mit gezeichneter Oberkante. rand: Höhen in gleichen Abständen, stufen: Verlauf nach unten."""
    n = len(rand)
    p = [(i / n * B, rand[i % n]) for i in range(-n, 2 * n + 1)]
    band(platte(p + [(2 * B, -3), (-B, -3)], 0.02, verlauf(stufen), (0, y, 0), linie=0))
    band(platte(p + [(x, z - dicke) for x, z in reversed(p)], 0.02, stoff(kante, matt=True), (0, y - 0.05, 0), linie=0))


def wellig(n, tief, hub, f1=2, f2=5):
    return [-tief - hub * (0.5 + 0.35 * math.sin(math.tau * f1 * i / n) + 0.15 * math.sin(math.tau * f2 * i / n + 1)) for i in range(n)]


def haus():
    """Getäfelte Holzwand: je Kachelhöhe eine Reihe Felder, unten eine Fussleiste."""
    stimmung("#fbf0dc", 0.3, "#6b4a34", 0.6)
    wand([-0.012] * 8, [(-1.2, "#dfb98c"), (0, "#ecd0a6")], "#8a5f42")
    for reihe in range(2):
        z = -0.48 * reihe
        for i in range(8):
            x = (i + 0.5) * B / 8
            kiste((x, 2.8, z - 0.235), (B / 8 - 0.055, 0.05, 0.25), stoff("#f0d3a6"), rund=0.025, linie=0.01)
            kiste((x, 2.74, z - 0.235), (B / 8 - 0.125, 0.04, 0.18), stoff("#e3bd8a", muster=("holz", "#d8ae78", 9, 1, 0.4)), rund=0.02, linie=0.006)
        band(kiste((B / 2, 2.7, z - 0.05), (B * 5, 0.08, 0.06), stoff("#fbf4e6"), rund=0.015, linie=0.01))
        band(kiste((B / 2, 2.7, z - 0.43), (B * 5, 0.08, 0.09), stoff("#fbf4e6"), rund=0.015, linie=0.01))


def garten():
    """Grasböschung mit Büscheln, Blumen und ein paar Steinen."""
    stimmung("#eef8dc", 0.22, "#4f7a3a", 0.6)
    wand(wellig(64, 0.02, 0.04, 3, 7), [(-1.2, "#7fb556"), (-0.5, "#93c763"), (0, "#a9d874")], "#6a9a48")
    r = random.Random(3)
    farben = ("#8cc45a", "#7fb850", "#9ad066")
    for i in range(22):
        halm((i * B / 22 + r.uniform(0, 0.06), 2.6, -0.075), r.uniform(0.05, 0.09), r.uniform(-0.03, 0.03), 0.03, stoff(r.choice(farben)), 0.006)
    for i, (x, z, g) in enumerate(((0.2, -0.3, 0.13), (0.62, -0.42, 0.15), (1.0, -0.24, 0.11), (1.42, -0.4, 0.15), (1.86, -0.27, 0.12), (2.28, -0.43, 0.14), (0.42, -0.74, 0.15), (1.2, -0.78, 0.15), (2.02, -0.72, 0.15))):
        grasbueschel((x, 2.4, z), g, stoff(farben[i % 3]), i, 6, 0.028, linie=0.007)
    for i, (x, z, f) in enumerate(((0.84, -0.4, "#ffffff"), (1.63, -0.31, "#ffe27a"), (2.45, -0.29, "#f7a8c0"), (0.05, -0.46, "#ffe27a"))):
        blume((x, 2.2, z), 0.17, f, start=i)
    for i, (x, z) in enumerate(((1.2, -0.44), (2.12, -0.46), (0.36, -0.47))):
        stein((x, 2.3, z), (0.17, 0.1, 0.09), stoff("#d8d2c0"), 40 + i)


def wald():
    """Lehmböschung mit Moosdecke, Wurzeln, Pilzen und Laub."""
    stimmung("#f7e8c6", 0.24, "#7a5236", 0.6)
    wand(wellig(64, 0.03, 0.04), [(-1.2, "#b08452"), (-0.5, "#c39a62"), (0, "#d2ab72")], "#8a6238")
    r = random.Random(5)
    moos = stoff("#a3b858", rausch=0.3, skala=9)
    klumpen([((i + 0.5) * B / 30, 2.6, -0.075 - 0.02 * math.sin(i * 2.4), (0.075, 0.06, 0.045 + 0.02 * r.random())) for i in range(30)], moos, koernung=0.016, linie=0.009)
    for i in range(5):
        x = 0.25 + i * 0.52
        klumpen([(x + 0.05 * k, 2.6, -0.14 - 0.035 * (2 - abs(k - 2)), (0.045, 0.05, 0.05)) for k in range(5)], moos, koernung=0.015, linie=0.009)
    holz = stoff("#a87850")
    for i, (x, dx, l) in enumerate(((0.16, 0.2, 0.36), (0.98, -0.22, 0.4), (1.5, 0.24, 0.34), (2.26, -0.18, 0.42))):
        rohr([(x, 2.7, -0.1), (x + dx * 0.3, 2.7, -0.1 - l * 0.35), (x + dx * 0.55, 2.7, -0.1 - l * 0.6), (x + dx, 2.7, -0.1 - l)], [0.042, 0.034, 0.024, 0.006], holz, linie=0.009, spitz=True)
        rohr([(x + dx * 0.45, 2.69, -0.1 - l * 0.5), (x + dx * 0.25, 2.69, -0.1 - l * 0.85)], [0.018, 0.005], holz, linie=0.008, spitz=True)
    for i, (x, z) in enumerate(((0.62, -0.33), (1.84, -0.3), (1.2, -0.42), (2.44, -0.38), (0.4, -0.72), (1.6, -0.75), (2.2, -0.68))):
        stein((x, 2.65, z), (0.17, 0.1, 0.11), stoff(misch("#cbbfa2", "#b5a88c", r.random())), 20 + i)
    pilz((0.74, 2.3, -0.47), 0.15)
    pilz((2.02, 2.3, -0.47), 0.13)
    for i in range(12):
        herbstblatt((r.uniform(0.05, B - 0.05), 2.2, r.uniform(-0.45, -0.18)), 0.07, HERBST[i % 5], r.uniform(-90, 90))


def bach():
    """Kiesufer aus runden Steinen mit Schilfansatz. Das Wasser steht davor."""
    stimmung("#f2f0dc", 0.24, "#6a6a56", 0.6)
    wand(wellig(64, 0.02, 0.03, 3, 8), [(-1.2, "#a8a488"), (-0.45, "#c9bb94"), (0, "#e2d3a8")], "#8f8464")
    r = random.Random(8)
    farben = ("#d5d3c6", "#c3c4bc", "#dccfb4", "#b9bdb8")
    for reihe, (n, z, b, h) in enumerate(((13, -0.17, 0.2, 0.12), (10, -0.31, 0.27, 0.16), (9, -0.47, 0.31, 0.19), (9, -0.66, 0.31, 0.19), (9, -0.86, 0.31, 0.19))):
        for i in range(n):
            x = (i + (0.5 if reihe % 2 else 0.0) + r.uniform(-0.1, 0.1)) * B / n
            stein((x, 2.9 - 0.12 * reihe, z), (b * r.uniform(0.85, 1.05), 0.1, h * r.uniform(0.85, 1.1)), stoff(r.choice(farben)), reihe * 20 + i)
    for i, x in enumerate((0.34, 1.16, 1.98, 2.36)):
        for k in range(5):
            halm((x + 0.03 * (k - 2), 1.9 - 0.01 * k, -0.52), r.uniform(0.24, 0.4), (k - 2) * 0.05, 0.034, stoff(("#8fb85e", "#a3c86e")[k % 2]), 0.007)


def dorf():
    """Helle Mauer aus behauenen Steinen mit Deckplatten, darin zwei Farnpolster."""
    stimmung("#faf1e0", 0.26, "#74604e", 0.6)
    wand([-0.012] * 8, [(-1.2, "#c3b49a"), (0, "#d6c8ae")], "#8a7862")
    r = random.Random(2)
    for i in range(7):
        kiste(((i + 0.5) * B / 7, 2.6, -0.062), (B / 7 - 0.012, 0.1, 0.09), stoff("#f1e7d3"), rund=0.025, linie=0.009)
    for reihe in range(6):
        n = 6
        for i in range(n):
            x = (i + (0.5 if reihe % 2 else 0) + r.uniform(-0.04, 0.04)) * B / n
            kiste((x, 2.8, -0.185 - reihe * 0.155), (B / n - 0.03, 0.05, 0.13), stoff(misch("#e6d8bc", "#d2c2a4", r.random())), rund=0.035, linie=0.007)
    for x, z in ((0.52, -0.24), (1.72, -0.4)):
        klumpen([(x + 0.045 * k, 2.6, z - 0.012 * abs(k), (0.04, 0.04, 0.03)) for k in range(-2, 3)], stoff("#9dbb6a", rausch=0.3, skala=9), koernung=0.013, linie=0.008)
        for k in range(-2, 3):
            halm((x + 0.04 * k, 2.5, z), -0.08 - 0.02 * (2 - abs(k)), 0.03 * k, 0.026, stoff("#8fb05c"), 0.006)


def berge():
    """Schneewand: weiche Polster in Schichten, oben eine Wächte."""
    stimmung("#f4f9ff", 0.2, "#7f95b8", 0.6)
    wand(wellig(64, 0.015, 0.03), [(-1.2, "#c3d8ee"), (-0.5, "#d3e4f5"), (0, "#e6f1fb")], "#9db4d2")
    r = random.Random(7)
    for reihe, (z, farbe) in enumerate(((-0.86, "#cfe0f2"), (-0.62, "#d8e6f5"), (-0.4, "#e2edf8"), (-0.09, "#ffffff"))):
        n = 16
        p = [((i + 0.5) * B / n, 2.8 - 0.1 * reihe, z - 0.03 * math.sin(math.tau * 2 * i / n + reihe * 1.7), (0.12, 0.05, 0.055 + 0.02 * r.random())) for i in range(n)]
        klumpen(p, stoff(farbe, schatten=0.9), koernung=0.02, linie=0.008 if reihe == 3 else 0.005)
    for i in range(7):
        x, l = (i + r.uniform(0.2, 0.8)) * B / 7, r.uniform(0.08, 0.15)
        platte([(x - 0.022, -0.13), (x + 0.022, -0.13), (x + 0.003, -0.13 - l)], 0.02, stoff("#c5e5f6"), (0, 2.6, 0), linie=0.006, spitz=True)
    for i in range(9):
        x, z, g = r.uniform(0.05, B - 0.05), r.uniform(-0.33, -0.2), r.uniform(0.012, 0.02)
        platte([(0, g * 1.6), (g * 0.4, 0), (0, -g * 1.6), (-g * 0.4, 0)], 0.01, stoff("#ffffff", matt=True), (x, 2.3, z), linie=0)
    for i, (x, b) in enumerate(((0.55, 0.3), (1.75, 0.36))):
        stein((x, 2.42, -0.5), (b, 0.12, 0.13), stoff("#a9b6cc"), 70 + i)
        klumpen([(x + b * (k / 4 - 0.5) * 0.8, 2.36, -0.375 - 0.03 * abs(k - 2) * 0.6, (0.055, 0.05, 0.028)) for k in range(5)], stoff("#ffffff", schatten=0.9), koernung=0.013, linie=0.007)


SENKE = {"haus": haus, "garten": garten, "wald": wald, "bach": bach, "dorf": dorf, "berge": berge}
