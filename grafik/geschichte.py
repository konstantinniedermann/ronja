"""Die vier Bilder der Geschichte, 1600 × 900, der Hintergrund des Titelbilds, 2048 × 1152,
und Ronja darauf in doppelter Auflösung (`ronja`).
Auf breiten Handys zeigt das Spiel nur die mittleren 60 Prozent der Höhe, dort liegt alles Wichtige.

grafik/blender.sh grafik/geschichte.py [1 2 3 4 titel ronja]
Alle Hunde kommen über `hund_einsetzen`; nach dem Tausch des Modells genügt ein neuer Lauf.
"""
import math
import random

from PIL import Image

from formen import (
    ARBEIT, TAU, bild, gewaehlt, grasbueschel, gruppe, herz_umriss, kiste, klumpen, kugel, misch, perspektive, platte, polster, rohr,
    stimmung, stoff, szene, tuch, verlauf,
)
from geraete import geraet_stellen, gefaltete_decke, sofa
from haus import haus
from hund_einsatz import hund_einsetzen
from packen import atlas, teil_schreiben, webp
from welten import (
    HERBST, blume, blumenkuebel, busch, efeumauer, herbstblatt, laubbaum, tanne, wolke, yucca, zaun,
)

GROESSE = (1600, 900)
TITEL = (2048, 1152)


def boden(farbe, muster=None, z=0.0):
    kiste((0, 10, z - 0.5), (60, 60, 1.0), stoff(farbe, matt=True, muster=muster), rund=0, linie=0)


def himmel(stufen):
    kiste((0, 60, 10), (160, 0.1, 60), verlauf(stufen), rund=0, linie=0)


def wehende_decke(ort, b=1.5, h=0.75):
    """Hellblaues Frottiertuch im Fahrtwind. Gibt die Oberkante zurück: x in der Szene -> Ort auf dem Saum."""
    m = stoff("#9cc8ee", schatten=0.74)

    def fn(u, v):
        s = (1 - u) ** 1.2
        return ((u - 1) * b, 0.13 * s * math.sin(u * 9 + v * 2), h * (v - 1) * (0.8 + 0.2 * u) + 0.12 * h * s * math.sin(u * 7.5) + 0.05 * h * math.sin(u * 13 + 1) * (1 - v))

    with gruppe(ort):
        tuch(fn, m, 0.035, nu=60, nv=24)
        for v0, v1 in ((0.1, 0.17), (0.22, 0.25), (0.83, 0.9)):
            def streif(u, v, v0=v0, v1=v1):
                x, y, z = fn(u, v0 + (v1 - v0) * v)
                return (x, y - 0.022, z)
            tuch(streif, stoff("#e8f5ff", matt=True), 0.004, nu=60, nv=2, linie=0)

    def saum(x):
        p = fn(1 + (x - ort[0]) / b, 1.0)
        return tuple(q + o for q, o in zip(p, ort))
    return saum


def decke_tragen(ort, g, arme):
    """Decke über den Köpfen, an zwei langen Armen hochgehalten.

    ort: Mitte zwischen den Trägern am Boden. arme: x der äusseren Gehäuseseite des linken und des rechten Trägers.
    Die Arme setzen seitlich am Gehäuse an und laufen hinter dem Tuch hoch, die Finger greifen über den Saum nach vorn.
    """
    _, y, z0 = ort
    links, rechts = arme
    vorne = y - 0.3 * g
    saum = wehende_decke((rechts + 0.2 * g, vorne, z0 + 1.45 * g), rechts - links + 0.75 * g, 0.44 * g)
    handschuh, dick = stoff("#ffffff", schatten=0.86), 0.012 * g
    for a, s in ((links, -1), (rechts, 1)):
        hx, hy, hz = saum(a + s * 0.05 * g)
        rohr([(a - s * 0.06 * g, y, z0 + 0.5 * g), (a + s * 0.09 * g, y, z0 + 0.62 * g), (a + s * 0.11 * g, hy + 0.24 * g, z0 + 0.98 * g), (hx, hy + 0.06 * g, hz)],
             0.032 * g, "#4a3a3c", linie=dick)
        kugel((hx, hy + 0.045 * g, hz + 0.02 * g), (0.08 * g, 0.05 * g, 0.065 * g), handschuh, linie=dick)
        for k in range(3):
            fx = hx + (k - 1) * 0.05 * g
            rohr([(fx, hy + 0.02 * g, hz + 0.055 * g), (fx, hy - 0.05 * g, hz + 0.035 * g), (fx, hy - 0.055 * g, hz - 0.06 * g)], 0.027 * g, handschuh, linie=0.009 * g)


def staub(ort, n=4, g=0.12, start=0, farbe="#fff6e4"):
    r = random.Random(start)
    ballen = []
    for i in range(n):
        q = g * (1.05 - 0.17 * i)
        ballen += [(ort[0] - i * g * 1.25, ort[1], ort[2] + q * 0.75, q), (ort[0] - i * g * 1.25 - q * 0.5, ort[1], ort[2] + q * (1.3 + 0.3 * r.random()), q * 0.6)]
    klumpen(ballen, stoff(farbe, schatten=0.88), koernung=g * 0.14, linie=0.013)


def vordergras(start, y):
    """Dichte Grasbüschel am unteren Bildrand, ihr Fuss liegt ausserhalb des Bildes."""
    r = random.Random(start)
    for i in range(17):
        grasbueschel((-2.7 + i * 0.34 + r.uniform(-0.1, 0.1), y + 0.1 * (i % 3), -0.02), r.uniform(0.28, 0.42), stoff(r.choice(("#5fa838", "#6fb845", "#549a32"))), i + start, 7, 0.05)


def strich(x0, x1, y, z):
    rohr([(x0, y, z), (x1, y, z)], [0.004, 0.016], stoff("#ffffff", matt=True), linie=0, je=1)


def fenster_garten(x, z, b, h):
    """Breites Fenster mit Blick in den Garten, Vorhänge und Fensterbank."""
    kiste((x, 2.1, z), (b + 0.3, 0.16, h + 0.3), stoff("#fffaf0"), rund=0.03)
    kiste((x, 2.0, z), (b, 0.04, h), verlauf([(1.5, "#dff1f4"), (3.4, "#7fc4ec")]), rund=0, linie=0)
    klumpen([(x - 1.0 + i * 0.22, 1.97, z + 0.5 + 0.07 * math.sin(i * 2), 0.14) for i in range(5)], stoff("#ffffff", matt=True), linie=0)
    klumpen([(x + 0.7 + i * 0.18, 1.97, z + 0.25 + 0.05 * math.sin(i * 2), 0.1) for i in range(4)], stoff("#ffffff", matt=True), linie=0)
    kiste((x, 1.965, z - h / 2 + 0.17), (b, 0.03, 0.34), stoff("#8fcb62", matt=True), rund=0, linie=0)
    for i, (dx, g) in enumerate(((-1.15, 0.34), (-0.75, 0.24), (1.05, 0.4), (0.62, 0.25))):
        klumpen([(x + dx + g * 0.6 * math.cos(w), 1.94, z - h / 2 + 0.35 + g * 0.7 + g * 0.4 * math.sin(w), g * 0.55) for w in [TAU * k / 6 for k in range(6)]], stoff(("#6fae4e", "#7dbb58")[i % 2]), koernung=0.03, linie=0.01)
    for s in (-1, 0, 1):
        kiste((x + s * (b / 2 - 0.03), 1.86, z), (0.1 if s else 0.16, 0.1, h), stoff("#fffaf0"), rund=0.015)
    for dz in (-h / 2 + 0.03, h / 2 - 0.03, 0.38):
        kiste((x, 1.86, z + dz), (b, 0.09, 0.09 if abs(dz) > 0.5 else 0.05), stoff("#fffaf0"), rund=0.012)
    kiste((x, 1.75, z - h / 2 - 0.14), (b + 0.5, 0.45, 0.09), stoff("#b9763f"), rund=0.03)
    for s in (-1, 1):
        def vorhang(u, v, s=s):
            raff = 1 - 0.32 * math.exp(-((v - 0.35) ** 2) / 0.02)
            return (x + s * (b / 2 + 0.45 - (1 - u) * 0.72 * raff), 1.6 + 0.05 * math.sin(u * 26), z - h / 2 - 0.1 + v * (h + 0.42))
        tuch(vorhang, stoff("#f7e3bb", schatten=0.82), 0.03, nu=50, nv=20)
    rohr([(x - b / 2 - 0.6, 1.6, z + h / 2 + 0.34), (x + b / 2 + 0.6, 1.6, z + h / 2 + 0.34)], 0.04, stoff("#b9763f"))


def teppich(x, y, b, t):
    """Schaffell als flaches Oval, b und t sind die halbe Breite und Tiefe."""
    r = random.Random(4)
    klumpen([(x + b * math.cos(w) * q, y + t * math.sin(w) * q, 0.02, (0.2, 0.16, 0.05 * r.uniform(0.8, 1.2))) for w in [TAU * i / 26 for i in range(26)] for q in (0.1, 0.35, 0.6, 0.82, 1.0)],
            stoff("#fbf1dd", schatten=0.86, rausch=0.25, skala=9), koernung=0.035)


def titel():
    """Hintergrund des Titelbilds: Fensterplatz rechts, links ruhige Wand für Schriftzug und Knöpfe. Ohne Ronja.

    Oben dürfen rund 20 Prozent wegfallen, darum liegt alles Wichtige tief im Bild.
    """
    perspektive((0.0, -8.6, 2.15), (0.0, 0, 1.52), 46)
    kiste((0, 2.2, 2), (16, 0.1, 8), stoff("#a9bd97", matt=True, muster=("streifen", "#a1b58f", 4.5, 0, 0.5)), rund=0, linie=0)
    boden("#cf9258", ("streifen", "#c4864c", 3.1, 1, 0.5))
    kiste((0, 2.1, 0.16), (16, 0.12, 0.32), stoff("#fbf4e6"), rund=0.02)
    x = SITZ[0] + 0.2
    fenster_garten(x + 0.05, 2.2, 2.7, 1.7)
    with gruppe((x, 0.35, 0), groesse=2.6):
        sofa(decke=False)
    with gruppe((x + 0.86, -0.12, 0.93), (0, 0, -8), 1.2):
        gefaltete_decke()
    with gruppe((x - 1.13, -0.1, 1.2), (-12, -10, 0)):
        polster((0, 0, 0), (0.56, 0.24, 0.5), stoff("#2f4a8a"), zipfel=0.1)
    teppich(x - 0.05, -0.85, 1.55, 0.36)
    kugel((-0.55, -1.2, 0.13), 0.13, stoff("#d9ec3f", licht=0.4))


# Sitzstelle von Ronja im Titelbild (Mitte der Pfoten auf dem Polster) und ihre Grösse wie in hund_einsetzen
SITZ = (1.55, 0.1, 0.96)
SITZ_GROESSE = 1.65


def sitz_melden():
    """Sitzstelle als Anteile der Bildbreite und -höhe, von oben links."""
    import bpy
    from bpy_extras.object_utils import world_to_camera_view as sicht
    from mathutils import Vector

    sc = bpy.context.scene
    sc.render.resolution_x, sc.render.resolution_y = TITEL
    bpy.context.view_layer.update()
    x, y, z = SITZ
    unten, oben = (sicht(sc, sc.camera, Vector((x, y, z + dz))) for dz in (0, SITZ_GROESSE))
    print(f"SITZ x={unten.x:.4f} y={1 - unten.y:.4f} eine Spieleinheit (100 px) = {(oben.y - unten.y) / 1.0:.4f} der Bildhöhe")


def bild1():
    """Ronja sitzt auf dem Sofa und schaut aus dem Fenster, rechts lauern schon die Geräte."""
    perspektive((0.2, -8.6, 2.15), (0.2, 0, 1.33), 46)
    kiste((0, 2.2, 2), (14, 0.1, 8), stoff("#a9bd97", matt=True, muster=("streifen", "#a1b58f", 4.5, 0, 0.5)), rund=0, linie=0)
    boden("#cf9258", ("streifen", "#c4864c", 3.1, 1, 0.5))
    kiste((0, 2.1, 0.16), (14, 0.12, 0.32), stoff("#fbf4e6"), rund=0.02)
    fenster_garten(-0.75, 2.45, 3.0, 1.85)
    # Sofa, Ronja von hinten auf dem Polster, daneben ihre Kuscheldecke
    with gruppe((-0.75, 0.35, 0), groesse=2.75):
        sofa(decke=False)
    hund_einsetzen("ronja", "fenster", (-0.95, 0.15, 1.02), 108, 1.75)
    with gruppe((0.28, -0.1, 1.0), (0, 0, -10), 0.95):
        gefaltete_decke()
    with gruppe((-1.95, -0.2, 1.28), (-12, -10, 0)):
        polster((0, 0, 0), (0.62, 0.26, 0.56), stoff("#2f4a8a"), zipfel=0.1)
    yucca((-3.15, 0.6, 0), 2.1, 3)
    teppich(-0.6, -1.45, 1.5, 0.42)
    # Türrahmen rechts, die Geräte spähen herein
    kiste((2.95, 1.9, 1.5), (1.75, 0.3, 3.0), stoff("#fffaf0"), rund=0.03)
    kiste((2.95, 1.72, 1.42), (1.45, 0.06, 2.84), stoff("#6b5a66", matt=True), rund=0, linie=0)
    geraet_stellen("backofen", (3.3, 1.3, 0), -24, 1.75, beine=0.1)
    geraet_stellen("tumbler", (2.12, 1.45, 0), -20, 1.5, beine=0.3)
    geraet_stellen("geschirrspueler", (2.55, 1.15, 0), -28, 1.55, beine=0.0)
    geraet_stellen("waschmaschine", (3.12, 0.85, 0), -32, 1.45, beine=0.6)
    kugel((1.55, -1.4, 0.13), 0.13, stoff("#d9ec3f", licht=0.4))


def bild2():
    """Die vier Geräte rennen mit der Decke durch den Garten davon."""
    himmel([(-2, "#e9f6ee"), (6, "#bfe5f7"), (22, "#5fb2e8")])
    perspektive((0.0, -9.5, 1.75), (0.0, 0, 1.12), 46)
    for i, (x, z, g) in enumerate(((-9, 11.5, 3.2), (3, 13.5, 2.4), (13, 10.5, 3.4))):
        wolke(x, z, g, y=45, start=i)
    boden("#86c653")
    stimmung("#d8edf0", 0.42, "#6c7a78", 1.6)
    with gruppe((0, 24, 0), groesse=2.2):
        for i in range(12):
            busch((-9 + i * 1.6, 0, 0), 1.9, 1.3 + 0.3 * (i % 3), ("#7fb566", "#6fa35a", "#93bf6a")[i % 3], i)
    stimmung("#e2eff0", 0.12, "#4a3a34", 1.2)
    haus((-3.05, 9.5, 0), 1.16, 14)
    stimmung("#e2eff0", 0.08, "#3a2a24", 1.1)
    laubbaum((4.0, 7, 0), 4.3, "#79bd4c", 3)
    laubbaum((-9.0, 7.5, 0), 4.0, "#8cc858", 4)
    zaun(2.0, 7.6, 0, 0.95, 4.2, abstand=0.28, ueber=1)
    busch((3.0, 3.6, 0), 1.3, 0.7, "#6fb445", 5, "#f7a8c0")
    busch((0.7, 4.4, 0), 1.5, 0.75, "#7abf4c", 6, "#ffffff")
    stimmung()
    # Kiesweg
    platte([(-9, -1.0), (9, -1.35), (9, 0.75), (-9, 1.1)], 0.02, stoff("#e6d6b2", matt=True, muster=("punkte", "#d2bf96", 5.0, 1.0)), (0, 0, 0.0), (90, 0, 0), linie=0.012)
    g = 1.5
    for i, (name, x) in enumerate((("tumbler", 2.4), ("waschmaschine", 0.85), ("geschirrspueler", -0.75), ("backofen", -2.35))):
        geraet_stellen(name, (x, 0.05 * (i % 2), 0), 32 - 2 * i, g, beine=(0.2, 0.7, 0.3, 0.85)[i], neigen=6 + i % 2)
    # Geschirrspüler und Waschmaschine halten die Decke hoch
    decke_tragen((0.05, 0.05, 0), g, (-0.75 - 0.25 * g, 0.85 + 0.31 * g))
    for i, x in enumerate((-3.0, -1.4, 0.2, 1.85)):
        staub((x, -0.2, 0.0), 3, 0.13, i)
    for i, (x, z) in enumerate(((-3.3, 1.25), (-3.4, 0.95), (-3.3, 0.65))):
        strich(x - 0.75, x, -0.4, z)
    vordergras(1, -4.0)
    for i, (x, f) in enumerate(((-1.95, "#ffffff"), (-1.7, "#ffe27a"), (1.55, "#f7a8c0"), (1.85, "#ffffff"))):
        blume((x, -4.05, 0.0), 0.48, f, start=i)


def bild3():
    """Ronja hinterher, die Geräte verschwinden über den Hügel."""
    himmel([(-2, "#fff1cf"), (6, "#cfe9f5"), (22, "#6db8ea")])
    perspektive((0.0, -8.2, 1.35), (0.0, 0, 1.02), 46)
    for i, (x, z, g) in enumerate(((-10, 12.5, 3.0), (6, 14, 2.6))):
        wolke(x, z, g, y=45, start=i + 5)
    boden("#8dca56")
    stimmung("#dcecf0", 0.55, "#7f9aa0", 1.4)
    for x, r in ((-14, 9), (2, 11), (17, 10)):
        kugel((x, 34, -4.5), (r * 1.2, 3, r), stoff("#7fb27a", matt=True), linie=0)
    stimmung("#e4f0e4", 0.25, "#5c6a50", 1.3)
    kugel((4.9, 13, -2.95), (6.4, 4, 3.5), stoff("#8cc95a", matt=True), linie=0.03)
    kugel((-6.5, 14, -2.0), (7, 4, 3.6), stoff("#7fbe50", matt=True), linie=0.03)
    for i, (x, y, z, h) in enumerate(((-6.6, 10.8, 1.1, 2.4), (-5.2, 11, 0.95, 1.9), (-4.0, 11, 0.6, 2.2), (-7.9, 10.8, 1.1, 2.0))):
        tanne((x, y, z), h, "#5f9a58", i)
    laubbaum((-3.0, 7, 0), 3.2, "#e0a23c", 5)
    stimmung()
    # Weg schlängelt sich den Hügel hinauf
    platte([(-9, -1.1), (9, -1.3), (9, 0.5), (-9, 0.8)], 0.02, stoff("#ecdcb6", matt=True, muster=("punkte", "#d6c398", 5.0, 1.0)), (0, 0, 0.0), (90, 0, 0), linie=0.012)
    # Die Diebe auf der Hügelkuppe
    stimmung("#e4f0e4", 0.1, "#3a2a24", 1.0)
    for i, n in enumerate(("backofen", "geschirrspueler", "waschmaschine", "tumbler")):
        x, y = 3.05 + 1.2 * i, 12.0
        z = -2.95 + 3.5 * math.sqrt(1 - ((x - 4.9) / 6.4) ** 2 - ((y - 13) / 4) ** 2)
        geraet_stellen(n, (x, y, z - 0.02), 28, 1.2, beine=i * 0.27, neigen=8)
    decke_tragen((4.85, 12.0, 0.45), 1.2, (4.25 - 0.27 * 1.2, 5.45 + 0.33 * 1.2))
    stimmung()
    hund_einsetzen("ronja", "lauf", (-0.85, 0, 0.05), -14, 2.9)
    staub((-2.1, 0.1, 0), 5, 0.2, 3)
    for z in (1.75, 1.35, 0.95):
        strich(-3.6, -2.55, -0.2, z)
    r = random.Random(4)
    for i in range(9):
        herbstblatt((r.uniform(-3.3, 3.4), -0.6, r.uniform(0.4, 2.6)), 0.16, HERBST[i % 5], r.uniform(-90, 90))
    vordergras(2, -3.6)
    for i, (x, f) in enumerate(((-1.6, "#ffffff"), (1.0, "#f7a8c0"), (1.32, "#ffffff"), (1.62, "#ffe27a"))):
        blume((x, -3.65, 0), 0.44, f, start=i + 2)


# Bild 4 besteht aus Grund und Hunden: Im Schluss bewegen sich die Hunde als Bildfolge über demselben Grund.
# Reihenfolge laut Spec, dazu das Bild der Folge, in dem der Hund blinzelt: jeder in einem anderen, keiner im ersten.
REIHE = (("yuki", 3), ("ronja", 6), ("gaius", 1), ("hera", 5), ("ivy", 2), ("tschiggi", 7), ("ava", 4))
SCHLUSS = 8  # Bilder, zugleich Bilder pro Sekunde


def platz(i):
    """Standort des i-ten Hunds. Ronja sitzt auf ihrer Decke und etwas weiter hinten."""
    ronja = REIHE[i][0] == "ronja"
    return (-2.82 + i * 0.94, 0.25 if ronja else 0.05 * (i % 2), 0.06 if ronja else 0.0)


def kamera4():
    perspektive((0, -9.4, 2.5), (0, 0, 0.91), 46)


def reihe(bild_nr):
    kamera4()
    for i, (name, blinzelt) in enumerate(REIHE):
        # Die Pose `sitz` schliesst die Augen um Phase 0.66
        hund_einsetzen(name, "sitz", platz(i), -72 + (3 - i) * 4, 1.7, phase=(0.66 + (bild_nr - blinzelt) / SCHLUSS) % 1.0,
                       zubehoer=("halstuch",) if name == "ronja" else None)


def bild4():
    """Der Platz vor der Efeumauer ohne Hunde, mit Ronjas ausgebreiteter Decke."""
    kamera4()
    kiste((0, 9, 6), (60, 0.1, 30), verlauf([(-4, "#cfeaf7"), (8, "#86c8ee")]), rund=0, linie=0)
    boden("#cdc4b6")
    for i in range(16):
        y = -4.4 + i * 0.36
        for k in range(16):
            x = -5.4 + k * 0.72 + (0.36 if i % 2 else 0)
            kiste((x, y, 0.005), (0.7, 0.34, 0.03), stoff(misch("#d3cabb", "#bdb3a3", ((i * 7 + k * 5) % 6) / 6), matt=True), rund=0.012, linie=0.007)
    efeumauer(-6.2, 6.2, 0, 2.35, 1.7, 8, efeu="#4c9040", stein_f="#d9ccb2", dicht=0.0, breite=0.68)
    r = random.Random(2)
    klumpen([(-6 + 12 * i / 40, 1.75 + 0.1 * (i % 2), 2.98 + 0.25 * r.random(), 0.42) for i in range(41)] + [(-6 + 12 * i / 40, 1.6, 2.5 + 0.16 * r.random(), 0.3) for i in range(41)],
            stoff("#4c9040", schatten=0.72, rausch=0.35, skala=7, licht=0.12), koernung=0.05)
    def blatt(x, y, z, g=1.0, dreh=0.0):
        platte([(px * g, pz * g) for px, pz in ((0, -0.1), (0.075, -0.03), (0.1, 0.06), (0.035, 0.045), (0, 0.11), (-0.035, 0.045), (-0.1, 0.06), (-0.075, -0.03))],
               0.012, stoff(r.choice(("#69b352", "#5aa347", "#3f7f36"))), (x, y, z), (0, dreh, 0), linie=0.009)
    for _ in range(70):
        blatt(r.uniform(-4.4, 4.4), 1.12, r.uniform(2.3, 3.4), 1.0, r.uniform(-40, 40))
    # Unterer Saum: Blätter dicht an dicht, dazwischen dünne Ranken verschiedener Länge
    for i in range(62):
        blatt(-4.6 + 9.2 * (i + r.random()) / 62, 1.1 + 0.02 * (i % 3), 2.22 + r.uniform(-0.09, 0.07), r.uniform(0.75, 1.15), r.uniform(-35, 35))
    for i in range(15):
        x, l, bogen = -4.5 + 9.0 * (i + r.uniform(0.15, 0.85)) / 15, r.uniform(0.12, 0.5), r.uniform(-0.1, 0.1)
        rohr([(x, 1.14, 2.3), (x + bogen * 0.4, 1.14, 2.25 - l * 0.5), (x + bogen, 1.14, 2.2 - l)], 0.012, stoff("#4a7a3a"), linie=0.006)
        n = max(2, round(l / 0.085))
        for k in range(n + 1):
            t = k / n
            seite = -1 if k % 2 else 1
            blatt(x + bogen * t ** 1.3 + seite * 0.055 * (1 - 0.7 * t), 1.1, 2.2 - l * t, 0.85 - 0.35 * t, seite * -28)
    # Weicher Schatten unter jedem Hund
    for i, (name, _) in enumerate(REIHE):
        if name != "ronja":
            x, y, _ = platz(i)
            kugel((x, y - 0.02, 0.025), (0.44, 0.36, 0.006), stoff("#a39888", matt=True), linie=0)
    # Die Kuscheldecke: Ronja sitzt hinten darauf, davor ist das Herz ganz zu sehen
    mx = platz(1)[0]

    def fn(u, v, h=0.0):
        breit = 0.62 + 0.12 * (1 - v)
        wurf = 0.022 * math.sin(u * 14 + v * 4) * abs(2 * v - 1) ** 2 + 0.01 * math.sin(v * 9 + 1) * abs(2 * u - 1) ** 4
        return (mx + (2 * u - 1) * breit, -1.3 + 1.85 * v + 0.02 * math.sin(u * 9), 0.05 + wurf + h)

    def auflage(u0, u1, v0, v1, farbe, h):
        tuch(lambda u, v: fn(u0 + (u1 - u0) * u, v0 + (v1 - v0) * v, h), stoff(farbe, matt=True), 0.004, nu=50, nv=30, linie=0)

    tuch(fn, stoff("#8fc0ec", schatten=0.8), 0.05, nu=60, nv=40)
    auflage(0.05, 0.95, 0.045, 0.955, "#e8f5ff", 0.029)
    auflage(0.075, 0.925, 0.075, 0.925, "#9fcdf2", 0.033)
    # In die Tiefe gestreckt und mit tiefer Kerbe, damit es in der flachen Ansicht ein Herz bleibt
    kissen = [(mx + 0.02 + px, -0.72 + pz * 1.45 - 0.13 * max(0.0, 1 - abs(px) / 0.13) * (pz > 0)) for px, pz in herz_umriss(0.58, 72)]
    with gruppe((0, 0, 0.14), (-90, 0, 0)):
        platte(kissen, 0.012, stoff("#ee3f52", matt=True), linie=0.012, spitz=True)
    blumenkuebel((-3.72, 0.5, 0), 0.95, 1)
    blumenkuebel((3.75, 0.5, 0), 0.95, 2, "#ffc93c")
    for i, (x, f) in enumerate(((-2.2, "#ee3f52"), (-1.55, "#ff8aa0"), (-1.88, "#ee3f52"))):
        platte(herz_umriss(0.17 - 0.03 * (i % 2)), 0.03, stoff(f), (x, 0.6, 1.78 + 0.17 * (i == 2) + 0.05 * i), (0, 12 * (i - 1), 0), linie=0.02, spitz=True)


def schluss():
    """Grund, Hunde als Bildfolge und beides zusammen als Bild 4."""
    szene(32)
    bild4()
    grund = Image.open(bild("geschichte/4_grund", GROESSE)).convert("RGBA")
    bilder = {}
    for k in range(SCHLUSS):
        szene(32)
        reihe(k)
        bilder[f"schluss_{k:02d}"] = bild(f"geschichte/schluss_{k:02d}", GROESSE)
    webp(Image.alpha_composite(grund, Image.open(bilder["schluss_00"]).convert("RGBA")).convert("RGB"), "geschichte/4", 82)
    seiten = atlas("geschichte/schluss", bilder, 82, seite_max=4096)
    if len(seiten) != 1:
        raise SystemExit("Die Hunde des Schlussbilds brauchen mehr als eine Atlasseite")
    teil_schreiben("welt", {
        "schlussGrund": webp(grund.convert("RGB"), "geschichte/4_grund", 82),
        "schluss": {"atlas": seiten[0], "frames": list(bilder), "fps": SCHLUSS},
    })


def titel_ronja():
    """Pose `fenster` wie im Ronja-Atlas, gleicher Ausschnitt, aber 512 × 512 je Bild. Die Kontur wächst mit."""
    import hund

    n, fps, _, _ = hund.ANIMS["fenster"]
    bilder = {}
    for i in range(n):
        pfad = ARBEIT / "geschichte" / f"titel_ronja_{i:02d}.png"
        hund.bild(pfad, "ronja", "fenster", i / n, massstab=2)
        bilder[pfad.stem] = pfad
    seiten = atlas("titel_ronja", bilder, 86)
    if len(seiten) != 1:
        raise SystemExit("Ronja im Titelbild braucht mehr als eine Atlasseite")
    teil_schreiben("welt", {"titelRonja": {"atlas": seiten[0], "frames": list(bilder), "fps": fps}})


BILDER = {"1": bild1, "2": bild2, "3": bild3, "4": schluss, "titel": titel, "ronja": titel_ronja}

if __name__ == "__main__":
    for n in gewaehlt(BILDER):
        if n in ("ronja", "4"):  # bauen ihre Szenen selbst
            BILDER[n]()
            continue
        szene(32)
        BILDER[n]()
        if n == "titel":
            sitz_melden()
            pfad = webp(Image.open(bild("geschichte/titel", TITEL)).convert("RGB"), "geschichte/titel", 86)
            teil_schreiben("welt", {"titel": pfad})
        else:
            webp(Image.open(bild(f"geschichte/{n}", GROESSE)).convert("RGB"), f"geschichte/{n}", 82)
    teil_schreiben("welt", {"story": [f"geschichte/{n}.webp" for n in BILDER if n.isdigit()]})
