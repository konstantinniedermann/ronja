"""Das Haus als Grobform nach docs/spec.md §8, dazu Bausteine für die Dorfhäuser."""
import math

import bpy  # noqa: F401  vor bmesh
import bmesh

from formen import _objekt, gruppe, kiste, misch, platte, rohr, stoff, zylinder


def walmdach(ort, breite, tiefe, hoehe, first, farbe, reihen=11, linie=0.012, giebel=False):
    """Steildach aus Ziegelreihen. first: Länge des Firsts. giebel: Dachflächen nur vorne und hinten."""
    b0, t0 = breite / 2, tiefe / 2
    for i in range(reihen):
        u0, u1 = i / reihen, (i + 1) / reihen
        bm = bmesh.new()

        def eck(u, dz, auf):
            x = b0 + (first / 2 - b0) * (0 if giebel else u)
            y = t0 * (1 - u) + 0.01
            return [bm.verts.new((sx * (x + auf), sy * (y + auf), hoehe * u + dz)) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]

        unten, oben = eck(u0, 0, 0.028), eck(u1, 0.012, 0.0)
        bm.faces.new(unten)
        bm.faces.new(oben)
        for k in range(4):
            bm.faces.new((unten[k], unten[(k + 1) % 4], oben[(k + 1) % 4], oben[k]))
        ton = misch(farbe, "#3a1210" if i % 2 else "#e08a60", 0.09)
        _objekt(bm, stoff(ton, schatten=0.62, muster=("flecken", misch(farbe, "#f0a070", 0.1), 13, 0.6)), ort, (0, 0, 0), linie, glatt=False)


def fenster(ort, b, h, laden="#4f8a52", rahmen="#fffaf0", glas="#a9d3ea", linie=0.012, sprossen=True):
    """Fenster an einer Wand mit Normale -y, ort ist die Mitte."""
    x, y, z = ort
    kiste((x, y, z), (b + 0.07, 0.05, h + 0.07), stoff(rahmen), rund=0.01, linie=linie)
    kiste((x, y - 0.015, z), (b, 0.04, h), stoff(glas, matt=True), rund=0.005, linie=0)
    platte([(-b * 0.42, -h * 0.1), (-b * 0.42, h * 0.42), (b * 0.05, h * 0.42)], 0.004, stoff("#d9eef8", matt=True), (x, y - 0.037, z), linie=0)
    if sprossen:
        kiste((x, y - 0.036, z), (0.022, 0.02, h), stoff(rahmen, matt=True), rund=0, linie=0)
        kiste((x, y - 0.036, z + h * 0.12), (b, 0.02, 0.022), stoff(rahmen, matt=True), rund=0, linie=0)
    kiste((x, y - 0.03, z - h / 2 - 0.045), (b + 0.12, 0.09, 0.035), stoff(rahmen), rund=0.01, linie=linie * 0.8)
    if laden:
        for s in (-1, 1):
            lb = b * 0.48
            with gruppe((x + s * (b / 2 + 0.05 + lb / 2), y - 0.03, z)):
                kiste((0, 0, 0), (lb, 0.035, h + 0.05), stoff(laden, muster=("streifen", misch(laden, "#1d3b22", 0.25), 28, 2, 0.35)), rund=0.008, linie=linie)


def gelaender(x0, x1, y, z, h=0.24, farbe="#fffaf0", abstand=0.09):
    for zz in (z + h, z + 0.03):
        kiste(((x0 + x1) / 2, y, zz), (abs(x1 - x0) + 0.03, 0.035, 0.035), stoff(farbe), rund=0.008, linie=0.009)
    n = max(2, round(abs(x1 - x0) / abstand))
    for i in range(n + 1):
        kiste((x0 + (x1 - x0) * i / n, y, z + h / 2), (0.022, 0.022, h), stoff(farbe), rund=0, linie=0.006)


def haus(ort=(0, 0, 0), groesse=1.0, drehung=14.0, neigung=7.0):
    """Zwei Vollgeschosse auf Steinsockel, Walmdach, Lukarne, Erker mit Balkon, links Veranda mit Balkon und Treppe."""
    wand = stoff("#fbedc9", schatten=0.76)
    stein = stoff("#b3aa9c", schatten=0.7, muster=("flecken", "#beb5a7", 9, 0.55))
    holz = stoff("#fffaf0")
    dach = "#8e3029"
    B, T, H, S = 3.2, 2.2, 1.95, 0.32
    v = -T / 2
    with gruppe(ort, (neigung, 0, drehung), groesse):
        kiste((0, 0, 0), (B + 0.08, T + 0.08, S), stein, rund=0.02, unten=True)
        kiste((0, 0, S), (B, T, H), wand, rund=0.01, unten=True)
        kiste((0, 0, S + 0.99), (B + 0.05, T + 0.05, 0.05), stoff("#efdcae"), rund=0.01, linie=0.008)
        kiste((0, 0, S + H - 0.03), (B + 0.42, T + 0.42, 0.09), holz, rund=0.015)
        walmdach((0, 0, S + H + 0.05), B + 0.46, T + 0.46, 1.62, 1.35, dach)
        kiste((0, 0, S + H + 1.68), (1.42, 0.1, 0.07), stoff("#7a2823"), rund=0.03, linie=0.01)
        # Seitenwand rechts
        with gruppe((B / 2, 0, 0), (0, 0, 90)):
            for x in (-0.55, 0.5):
                for z in (S + 0.52, S + 1.5):
                    fenster((x, 0, z), 0.3, 0.52)
        for x in (-1.2, 1.2):
            fenster((x, v, S + 1.5), 0.32, 0.54)
        fenster((1.2, v, S + 0.52), 0.32, 0.54)
        # Lukarne mit Giebel und zwei Fenstern
        y = v + 0.02
        kiste((0, y + 0.45, S + H + 0.08), (1.3, 0.9, 0.72), wand, rund=0.01, unten=True)
        for x in (-0.29, 0.29):
            fenster((x, y, S + H + 0.52), 0.25, 0.42, laden=None)
        platte([(-0.68, 0), (0.68, 0), (0, 0.5)], 0.9, wand, (0, y + 0.45, S + H + 0.79), linie=0.012)
        for s in (-1, 1):
            with gruppe((s * 0.4, y + 0.42, S + H + 1.06), (0, s * 36.5, 0)):
                for i in range(6):
                    kiste((s * (-0.41 + i * 0.165), 0, 0.012), (0.175, 1.12, 0.055), stoff(misch(dach, "#e08a60", 0.1 * (i % 2)), schatten=0.66), rund=0.012, linie=0.01)
        zylinder((0, y, S + H + 0.98), 0.075, 0.03, stoff("#a9d3ea", matt=True), dreh=(90, 0, 0), linie=0.02)
        # Kamin
        kiste((0.98, 0.1, S + H + 0.75), (0.26, 0.26, 1.05), stoff("#c9826a", muster=("streifen", "#a9614d", 17, 2, 0.3)), rund=0.01, unten=True)
        kiste((0.98, 0.1, S + H + 1.8), (0.34, 0.34, 0.07), stein, rund=0.015)
        # Erker, dreiseitig, Balkon obendrauf
        umriss = [(-0.62, 0), (-0.36, 0.42), (0.36, 0.42), (0.62, 0)]
        def erker(z, h, m, auf=0.0, linie=0.012):
            u = [(px * (1 + auf), pz * (1 + auf * 1.6)) for px, pz in umriss]
            platte(u, h, m, (0, v, z + h / 2), (90, 0, 0), linie=linie)
        # Umriss liegt nach dem Kippen in der Bodenebene und zeigt nach hinten, darum gespiegelt
        umriss = [(px, -pz) for px, pz in umriss]
        erker(0, S, stein, 0.05)
        erker(S, 0.98, stoff("#f6e2b4", schatten=0.76))
        erker(S + 0.95, 0.09, holz, 0.09)
        fenster((0, v - 0.42, S + 0.52), 0.42, 0.56, laden=None)
        for s in (-1, 1):
            with gruppe((s * 0.49, v - 0.21, S + 0.52), (0, 0, s * 58)):
                fenster((0, 0, 0), 0.26, 0.56, laden=None)
        gelaender(-0.4, 0.4, v - 0.42, S + 1.04)
        for s in (-1, 1):
            with gruppe((s * 0.51, v - 0.2, 0), (0, 0, s * 58)):
                gelaender(-0.22, 0.22, 0, S + 1.04)
        kiste((0, v, S + 1.42), (0.42, 0.05, 0.76), holz, rund=0.01)
        kiste((0, v - 0.02, S + 1.44), (0.32, 0.04, 0.66), stoff("#a9d3ea", matt=True), rund=0, linie=0)
        kiste((0, v - 0.04, S + 1.44), (0.024, 0.03, 0.66), stoff("#fffaf0", matt=True), rund=0, linie=0)
        # Veranda links mit Balkon und Aussentreppe
        x0, x1 = -B / 2 - 0.85, -B / 2
        xm = (x0 + x1) / 2
        kiste((xm, -0.25, 0), (0.85, 1.5, S), stein, rund=0.02, unten=True)
        for px in (x0 + 0.06, x1 - 0.12):
            for py in (-0.95, 0.4):
                kiste((px, py, S), (0.07, 0.07, 0.95), holz, rund=0.01, unten=True, linie=0.01)
        kiste((xm, -0.25, S + 0.97), (0.95, 1.6, 0.08), holz, rund=0.015)
        gelaender(x0, x1 - 0.05, -1.0, S + 1.02)
        gelaender(x0 + 0.02, x1 - 0.1, -0.98, S, h=0.2)
        with gruppe((x0, -0.25, 0), (0, 0, 90)):
            gelaender(-0.72, 0.72, 0, S + 1.02)
        # Die Treppe führt seitlich vom Garten auf die Veranda, so zeigt sie ihr Profil.
        tritt, hell = stoff("#efe6d3"), stoff("#c3b7a4", schatten=0.78)
        for i in range(4):
            hoch, x = S * (4 - i) / 5, x0 - 0.1 - i * 0.19
            kiste((x, -0.6, 0), (0.19, 0.62, hoch), hell, rund=0.005, unten=True, linie=0.012)
            kiste((x - 0.01, -0.61, hoch), (0.23, 0.68, 0.035), tritt, rund=0.008, linie=0.011)
        x1 = x0 - 0.1 - 3 * 0.19
        y = -0.93
        rohr([(x0, y, S + 0.36), (x1 - 0.05, y, S / 5 + 0.38)], 0.02, holz, linie=0.011)
        for t in (0.0, 0.5, 1.0):
            x = x0 - 0.03 + (x1 - x0) * t
            rohr([(x, y, S * (1 - 0.8 * t)), (x, y, S * (1 - 0.8 * t) + 0.37)], 0.016, holz, linie=0.01)


def dorfhaus(ort, breite, hoehe, farbe, dach, laden="#7a4a32", groesse=1.0, giebel=True, tuer=True, drehung=0.0, start=0):
    """Schmales Dorfhaus mit steilem Ziegeldach, Giebel nach vorne oder Traufe nach vorne."""
    t = 1.2
    wand = stoff(farbe, schatten=0.78)
    with gruppe(ort, (4, 0, drehung), groesse):
        kiste((0, 0, 0), (breite, t, hoehe), wand, rund=0.01, unten=True)
        kiste((0, 0, 0), (breite + 0.05, t + 0.05, 0.22), stoff("#b9b0a4"), rund=0.02, unten=True)
        v = -t / 2
        if giebel:
            g = breite * 0.62
            platte([(-breite / 2, 0), (breite / 2, 0), (0, g)], t, wand, (0, 0, hoehe), linie=0.012)
            w = math.degrees(math.atan2(g, breite / 2))
            lang = math.hypot(g, breite / 2) + 0.22
            for s in (-1, 1):
                with gruppe((0, -0.05, hoehe + g + 0.03), (0, s * w, 0)):
                    n = 6
                    for i in range(n):
                        kiste((s * (i + 0.5) * lang / n, 0, 0.0), (lang / n + 0.02, t + 0.3, 0.06), stoff(misch(dach, "#ffc090", 0.12 * (i % 2)), schatten=0.66), rund=0.015, linie=0.01)
            fenster((0, v, hoehe + g * 0.32), breite * 0.16, breite * 0.22, laden=laden)
        else:
            walmdach((0, 0, hoehe), breite + 0.3, t + 0.3, breite * 0.5, breite * 0.75, dach, reihen=8)
        stock = max(1, round((hoehe - 0.3) / 0.85))
        for k in range(stock):
            z = 0.3 + (k + 0.5) * (hoehe - 0.35) / stock
            for i in (-1, 1):
                if k == 0 and tuer and i == (1 if start % 2 else -1):
                    kiste((i * breite * 0.24, v, 0.02), (0.36, 0.06, 0.72), stoff("#fff4e0"), rund=0.02, unten=True, linie=0.01)
                    kiste((i * breite * 0.24, v - 0.02, 0.02), (0.28, 0.05, 0.66), stoff(laden), rund=0.02, unten=True, linie=0.006)
                    continue
                fenster((i * breite * 0.24, v, z), breite * 0.15, 0.4, laden=laden)
                if k == stock - 1:
                    for j in range(5):
                        rohr([(i * breite * 0.24 + (j - 2) * 0.055, v - 0.09, z - 0.24), (i * breite * 0.24 + (j - 2) * 0.057, v - 0.1, z - 0.2)], 0.033,
                             stoff(("#e2574c", "#f58ca0", "#e2574c", "#ffd23f", "#e2574c")[j]), linie=0.006, je=2)
