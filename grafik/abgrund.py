"""Füllung der Bodenlücken je Welt: ein Blick in die Tiefe statt eines dunklen Rechtecks.

Bild 512 × 512, waagrecht kachelbar. z = 0 ist die Bodenlinie, sichtbar ist im Spiel meist nur das oberste Viertel.
Alles bleibt deutlich dunkler als der Boden und ohne Flächen, die begehbar wirken.
Gerendert über grafik/welten.py --nur=abgrund.
"""
import math
import random

from formen import TAU, band, brocken, gruppe, halm, kiste, klumpen, kugel, misch, platte, rohr, stimmung, stoff, verlauf, zylinder

B = 2.56


def wand(rand, stufen, kante, y=2.0):
    """Rückwand mit unregelmässiger Oberkante. rand: Höhen in gleichen Abständen, darüber ist das Bild durchsichtig."""
    n = len(rand)
    p = [((i / n) * B, rand[i % n]) for i in range(-n, 2 * n + 1)]
    u = p + [(2 * B, -4), (-B, -4)]
    band(platte(u, 0.02, verlauf(stufen), (0, y, 0), linie=0))
    # Gezeichnete Kante: dunkles Band, das der Oberkante folgt
    band(platte(p + [(x, z - 0.028 - 0.012 * math.sin(i * 2.1 * 1)) for i, (x, z) in reversed(list(enumerate(p)))], 0.02, stoff(kante, matt=True), (0, y - 0.05, 0), linie=0))


def zackig(n, start, tief=0.05, streu=0.05):
    r = random.Random(start)
    return [-tief - streu * r.random() * (1 if i % 2 else 0.35) for i in range(n)]


def ferner(farbe, anteil):
    """Je tiefer ein Ding liegt, desto mehr verschwindet es im Dunkeln."""
    stimmung(farbe, anteil, "#120b10", 0.7)


def haus():
    """Kellerraum unter den Dielen: Balkenköpfe, Bruchsteinwand, ein Regal mit Einmachgläsern."""
    dunkel = "#1d1418"
    wand(zackig(34, 1, 0.02, 0.05), [(-1.35, dunkel), (-0.75, "#2c1f24"), (-0.3, "#46323a"), (-0.05, "#5a4242")], "#24161a")
    r = random.Random(2)
    for reihe in range(6):
        ferner(dunkel, min(0.94, 0.42 + 0.1 * reihe))
        for i in range(7):
            x = (i + (0.5 if reihe % 2 else 0) + r.uniform(-0.05, 0.05)) * B / 7
            kiste((x, 1.8, -0.36 - reihe * 0.15), (B / 7 - 0.03, 0.05, 0.125), stoff(misch("#7a6258", "#5d4a4a", r.random())), rund=0.03, linie=0.006)
    # Deckenbalken von vorne
    for i in range(4):
        ferner(dunkel, 0.34)
        x = (i + 0.5) * B / 4
        kiste((x, 1.2, -0.16), (0.2, 0.2, 0.2), stoff("#8a5a38", muster=("holz", "#6b4329", 14, 0, 0.35)), rund=0.015, linie=0.012)
    # Regal mit Gläsern, klein und weit hinten
    ferner(dunkel, 0.5)
    for i, f in enumerate(("#c9503f", "#d99a3a", "#7f9a4a", "#b8506a", "#d99a3a")):
        x = 1.02 + i * 0.135
        zylinder((x, 1.4, -0.68), 0.045, 0.12, stoff(f), linie=0.007)
        zylinder((x, 1.4, -0.56), 0.036, 0.025, stoff("#c9b48a"), linie=0.006)
    kiste((1.29, 1.42, -0.7), (0.78, 0.14, 0.03), stoff("#8a5a38"), rund=0.008, linie=0.008)
    # Spinnennetz am Balken
    ferner(dunkel, 0.35)
    s = stoff("#d9cfd0", matt=True)
    for k in range(4):
        w = math.radians(200 + k * 22)
        rohr([(0.22, 1.1, -0.27), (0.22 + 0.28 * math.cos(w), 1.1, -0.27 + 0.28 * math.sin(w))], 0.003, s, linie=0, je=1)
    for q in (0.1, 0.18, 0.25):
        rohr([(0.22 + q * math.cos(math.radians(200 + k * 22)), 1.1, -0.27 + q * math.sin(math.radians(200 + k * 22))) for k in range(4)], 0.003, s, linie=0, je=1)


def erdloch(stufen, kante, gras, stein_f, wurzel, start):
    dunkel = stufen[0][1]
    wand(zackig(30, start, 0.05, 0.07), stufen, kante)
    r = random.Random(start)
    # Steine stecken in der Wand und verlieren sich nach unten
    for i in range(17):
        z = -0.24 - 1.0 * (i / 17) ** 1.1 + r.uniform(-0.05, 0.05)
        ferner(dunkel, min(0.94, 0.4 - 0.45 * z))
        g = r.uniform(0.07, 0.15)
        x = (i * 0.618 % 1) * B
        p = [(x + g * r.uniform(0.8, 1.1) * math.cos(TAU * k / 7), z + g * 0.68 * r.uniform(0.8, 1.1) * math.sin(TAU * k / 7)) for k in range(7)]
        brocken(p, 0.16, stoff(misch(stein_f, "#6f5f5a", r.random() * 0.6)), (0, 1.8, 0), start + i, linie=0.008)
    # Wurzeln hängen vom Rand herab
    for i in range(9):
        x, l = (i + r.uniform(0.15, 0.85)) * B / 9, r.uniform(0.28, 0.75)
        b = r.uniform(-0.16, 0.16)
        ferner(dunkel, 0.3 + 0.25 * l)
        q = r.uniform(0.014, 0.027)
        rohr([(x, 1.4, -0.05), (x + b * 0.7, 1.4, -0.05 - l * 0.35), (x + b * 0.2, 1.4, -0.05 - l * 0.7), (x + b, 1.4, -0.05 - l)], [q, q * 0.8, q * 0.55, q * 0.15], stoff(wurzel), linie=0.008, spitz=True)
        rohr([(x + b * 0.6, 1.39, -0.05 - l * 0.4), (x + b * 0.6 + 0.09 * (-1) ** i, 1.39, -0.05 - l * 0.6)], [q * 0.5, q * 0.12], stoff(wurzel), linie=0.007, spitz=True)
    # Grasnarbe am hinteren Rand hängt über die Kante
    ferner(dunkel, 0.3)
    for i in range(26):
        x = (i + r.random() * 0.7) * B / 26
        halm((x, 1.2, -0.03 - 0.03 * r.random()), -r.uniform(0.07, 0.15), r.uniform(-0.05, 0.05), 0.035, stoff(r.choice(gras)), 0.007)


def garten():
    erdloch([(-1.35, "#1b1114"), (-0.75, "#2e1d1b"), (-0.3, "#4b3024"), (-0.05, "#5c3c29")], "#2a1a16", ("#4f8a34", "#5f9a3c", "#437a30"), "#a08a78", "#a07a56", 3)
    # Ein Regenwurm schaut heraus
    ferner("#1b1114", 0.25)
    rohr([(1.62, 1.3, -0.3), (1.68, 1.25, -0.25), (1.75, 1.2, -0.29), (1.8, 1.2, -0.35)], [0.02, 0.022, 0.022, 0.018], stoff("#d98a86"), linie=0.008)


def wald():
    erdloch([(-1.35, "#170f13"), (-0.75, "#291a1b"), (-0.3, "#432c25"), (-0.05, "#543a2a")], "#241613", ("#7f8a34", "#8f7a30", "#66782c"), "#8f8a7a", "#96704e", 11)
    ferner("#170f13", 0.3)
    r = random.Random(5)
    for i in range(3):
        x = 0.5 + i * 0.8
        for k in range(3):
            kugel((x + 0.06 * (k - 1), 1.2, -0.16 - 0.02 * (k % 2)), (0.035, 0.03, 0.016), stoff("#d9a066"), linie=0.007)
            rohr([(x + 0.06 * (k - 1), 1.25, -0.16 - 0.02 * (k % 2)), (x + 0.06 * (k - 1), 1.25, -0.22 - 0.02 * r.random())], 0.01, stoff("#e8d6b0"), linie=0.006, je=1)


def dorf():
    """Gemauertes Gewölbe unter dem Pflaster, zwei Bögen ins Dunkle."""
    dunkel = "#121017"
    wand(zackig(26, 7, 0.03, 0.04), [(-1.35, dunkel), (-0.75, "#282630"), (-0.3, "#423d45"), (-0.05, "#565058")], "#221f27")
    r = random.Random(4)
    for reihe in range(8):
        for i in range(9):
            z = -0.15 - reihe * 0.125
            x = (i + (0.5 if reihe % 2 else 0)) * B / 9
            ferner(dunkel, min(0.94, 0.42 + 0.075 * reihe))
            kiste((x, 1.8, z), (B / 9 - 0.02, 0.05, 0.105), stoff(misch("#857b7c", "#6a6268", r.random())), rund=0.025, linie=0.006)
    for s in (0, 1):
        m = B * (0.25 + 0.5 * s)
        # Öffnung
        bogen = [(m + 0.42 * math.cos(math.pi * k / 16), -0.74 + 0.42 * math.sin(math.pi * k / 16)) for k in range(17)]
        ferner(dunkel, 0.0)
        platte(bogen + [(m - 0.42, -2.6), (m + 0.42, -2.6)], 0.02, stoff("#121017", matt=True), (0, 1.5, 0), linie=0)
        for k in range(11):
            w = math.pi * (k + 0.5) / 11
            ferner(dunkel, 0.38 + 0.12 * (1 - math.sin(w)))
            with gruppe((m + 0.5 * math.cos(w), 1.4, -0.74 + 0.5 * math.sin(w)), (0, 90 - math.degrees(w), 0)):
                kiste((0, 0, 0), (0.135, 0.08, 0.15), stoff(misch("#a59a94", "#857b7c", r.random())), rund=0.02, linie=0.008)
    # Moos und Farnspitzen in den Fugen am Rand
    ferner(dunkel, 0.32)
    for i in range(7):
        x = (i + 0.5 * r.random()) * B / 7 + 0.1
        klumpen([(x + 0.05 * k, 1.3, -0.07 - 0.02 * (k % 2), (0.045, 0.04, 0.03)) for k in range(4)], stoff("#6f8a44", rausch=0.3, skala=9), koernung=0.012, linie=0.007)
        for k in (0, 2):
            halm((x + 0.05 * k, 1.25, -0.08), -r.uniform(0.06, 0.14), r.uniform(-0.03, 0.03), 0.028, stoff("#5f8a3e"), 0.006)


def berge():
    """Gletscherspalte: Eiswände in Zacken, eisblau und nach unten fast schwarz."""
    dunkel = "#0d1a30"
    wand(zackig(24, 9, 0.03, 0.06), [(-1.4, dunkel), (-0.95, "#16305a"), (-0.45, "#28588a"), (-0.05, "#3b76a6")], "#1d4470")
    r = random.Random(6)

    def tiefblau(z):
        """Farbe der Rückwand auf dieser Höhe, darin laufen die Eiszungen aus."""
        return misch("#28588a", "#16305a", min(1, max(0, (-z - 0.45) / 0.5)))
    for lage, (n, tief, farbe) in enumerate(((7, 1.15, "#3a78ac"), (6, 0.85, "#5a9ac8"), (8, 0.5, "#7fb9dc"))):
        for i in range(n):
            x, b = (i + r.uniform(0.2, 0.8)) * B / n, B / n * r.uniform(0.45, 0.8)
            l = tief * r.uniform(0.65, 1.0)
            ferner(dunkel, 0.34 - 0.08 * lage)
            oben = -0.08 - 0.03 * r.random()
            f = misch(farbe, "#2a5f92", r.random() * 0.4)
            platte([(x - b / 2, oben), (x + b / 2, oben), (x + b * 0.28, oben - l * 0.55), (x + b * r.uniform(-0.1, 0.12), oben - l), (x - b * 0.3, oben - l * 0.5)], 0.02,
                   verlauf([(oben - l, tiefblau(oben - l)), (oben - l * 0.4, misch(f, tiefblau(oben - l * 0.4), 0.55)), (oben, misch(f, dunkel, 0.12))]), (0, 1.8 - 0.2 * lage, 0), linie=0)
            platte([(x - b / 2, oben), (x - b * 0.32, oben), (x - b * 0.12, oben - l * 0.62), (x - b * 0.3, oben - l * 0.5)], 0.02,
                   verlauf([(oben - l * 0.62, tiefblau(oben - l * 0.62)), (oben, misch("#b9e0f2", dunkel, 0.25))]), (0, 1.75 - 0.2 * lage, 0), linie=0)
    # Schneelippe und Eiszapfen am hinteren Rand
    ferner(dunkel, 0.2)
    for i in range(13):
        x, l = (i + r.random() * 0.8) * B / 13, r.uniform(0.1, 0.28)
        platte([(x - 0.03, -0.05), (x + 0.03, -0.05), (x + 0.004, -0.05 - l)], 0.02, stoff("#a9d6ee"), (0, 1.1, 0), linie=0.008, spitz=True)
    ferner(dunkel, 0.16)
    klumpen([((i + 0.5) * B / 18, 1.0, -0.055 - 0.012 * (i % 3), (0.09, 0.05, 0.026 * r.uniform(0.8, 1.3))) for i in range(18)], stoff("#c9dff0", schatten=0.8), koernung=0.014, linie=0.008)


ABGRUND = {"haus": haus, "garten": garten, "wald": wald, "dorf": dorf, "berge": berge}
