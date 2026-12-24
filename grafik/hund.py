"""Ronja und ihre Familie: ein Hundemodell, sieben Parametersätze (hunde/<name>.json).

Als Skript (über grafik/blender.sh):
  hund.py <name> [--anim lauf,sitz] [--bilder 0,3] [--zubehoer weste] [--gross 2] [--ziel ORDNER]   Probebilder
  hund.py <name> --packen      Atlas und Manifest-Teil eines Tiers (ronja --packen --zubehoer weste: mit Weste;
                               --anim segeln,wand: nur die Atlasseite dieser Bewegungen)
  hund.py alle                 alle Tiere rendern und packen
  hund.py standbild | zubehoer Kontrollbilder in docs/referenz/

Als Modul:
  stil.leer(); stil.kamera(...)
  hund.stelle("ronja", pose="sitz", phase=0.0, ort=(x, y, z), drehung=-30, groesse=1.0,
              zubehoer=("halstuch",), ueber={"kopf": (-60, 5, 0)})
stellt den Hund in die aktuelle Szene und gibt das Objekt zurück (die Kontur hängt als Kind daran, das Objekt
darf also danach noch verschoben werden). ort = Boden unter der Körpermitte. drehung um die Hochachse in Grad:
0 schaut genau nach rechts, -90 zur Kamera, 180 nach links, 90 von hinten.
  pose      lauf, sprung, fall, pirouette, sitz, schmusen, treffer, fenster, segeln, wand, steh, liegen; phase 0 bis 1
  zubehoer  geschirr, weste, halstuch, decke, mantel. None = was der Hund in seiner JSON-Datei trägt
  ueber     einzelne Werte der Pose überschreiben, siehe _grundpose()
Unbekannte Namen in ueber lösen einen Fehler aus.

Einschränkungen:
- Die Kontur ist für die Kamera aus stil.kamera versetzt (Neigung 10, Drehung 0). Bei anderer Kamera, besonders
  perspektivisch, oder nach nachträglichem Drehen hund.kontur_ausrichten(obj) aufrufen, sobald der Hund am Platz steht.
- Das Halstuch ersetzt das Geschirr. Weste, Mantel und Decke nur einzeln und ohne Geschirr verwenden.
- lauf, sprung, fall, treffer, segeln und wand sind auf Seitenansicht ausgelegt (drehung etwa -30 bis 0).
- liegen richtet die Pfoten auf eine Bildzeile aus; bei fester Unterlage in 3D ueber={"flach": 0} setzen.

Die Schattengrenze folgt dem Licht aus stil.py, die Kontur braucht 48 transparente Lagen (setzt stelle() selbst).

Aufbau: Das Skelett steuert Grundkörper, die zu einer glatten Oberfläche verschmelzen. Die Fellbüschel sitzen an
festen Stellen der Knochen und bewegen sich mit, darum flackert zwischen den Bildern nichts.
"""
import argparse
import json
import math
import os
import sys
import tempfile
from functools import lru_cache
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import stil  # noqa: E402

HIER = Path(__file__).resolve().parent
BILD = 256
ZELLE = 0.0105
LICHT = np.array(stil.LICHT)
#          Bilder, Bilder/s, Schleife, Drehung zur Kamera
ANIMS = {
    "lauf": (12, 20, True, -16),
    "sprung": (4, 12, False, -16),
    "fall": (4, 10, True, -16),
    "pirouette": (12, 27, True, -16),
    "sitz": (12, 10, True, -38),
    "schmusen": (12, 10, True, -38),
    "treffer": (4, 12, False, -16),
    "fenster": (8, 8, True, 112),
    "segeln": (8, 12, True, -16),
    "wand": (4, 10, True, -10),
}
# Verschiebung (x, z). fenster: Ronja sitzt 9.5 Weltpixel über der Standlinie auf dem Sofa, das die Szene zeichnet.
# Sonst: damit Rute und Ohren im Rahmen bleiben und die Pfoten auf der Standlinie stehen
LAGE = {"pirouette": (0.0, 0.0), "sitz": (0.0, 0.0), "schmusen": (0.0, 0.0), "fenster": (0.0, 0.095), "wand": (0.0, 0.0), "segeln": (-0.058, 0.0)}
# Atlasseiten von Ronja: Was dazukommt, erhält eine eigene Seite, damit die früheren Bilder Byte für Byte gleich bleiben
SEITEN = (("lauf", "sprung", "fall", "pirouette", "sitz", "schmusen", "treffer", "fenster"), ("segeln", "wand"))
assert sorted(a for s in SEITEN for a in s) == sorted(ANIMS), "SEITEN und ANIMS müssen dieselben Bewegungen enthalten"
FAMILIE = ("yuki", "gaius", "hera", "ivy", "tschiggi", "ava")


# ---------- Rechnen ----------
def v(*a):
    return np.array(a, dtype=np.float64)


def norm(a):
    return a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-9)


def rot(yaw=0.0, pitch=0.0, roll=0.0):
    """Spalten = Achsen vorn, links, oben. Grad; pitch > 0 hebt die Nase, yaw < 0 dreht zur Kamera."""
    a, b, c = (math.radians(w) for w in (yaw, pitch, roll))
    rz = np.array([[math.cos(a), -math.sin(a), 0], [math.sin(a), math.cos(a), 0], [0, 0, 1]])
    ry = np.array([[math.cos(b), 0, -math.sin(b)], [0, 1, 0], [math.sin(b), 0, math.cos(b)]])
    rx = np.array([[1, 0, 0], [0, math.cos(c), -math.sin(c)], [0, math.sin(c), math.cos(c)]])
    return rz @ ry @ rx


def stufe(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def farbe(hexwert):
    c = np.array([int(hexwert[i : i + 2], 16) / 255 for i in (1, 3, 5)])
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def mix(a, b, t):
    t = np.asarray(t)[..., None]
    return a * (1 - t) + b * t


def smin(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * 0.25


@lru_cache(None)
def daten(name):
    return json.loads((HIER / "hunde" / f"{name}.json").read_text())


# ---------- Grundkörper ----------
class Ell:
    def __init__(s, name, gruppe, c, R, r, k=0.05):
        s.name, s.gruppe, s.c, s.R, s.r, s.k = name, gruppe, c, R, np.array(r, float), k

    def lokal(s, p):
        return (p - s.c) @ s.R

    def d(s, p):
        q = s.lokal(p)
        k0 = np.linalg.norm(q / s.r, axis=-1)
        k1 = np.linalg.norm(q / s.r**2, axis=-1)
        return np.where(k0 < 1e-3, -s.r.min(), k0 * (k0 - 1) / np.maximum(k1, 1e-9))


class Kegel:
    """Verjüngter Zylinder mit runden Enden. Achsen: x = vorn, z = von a nach b."""

    def __init__(s, name, gruppe, a, b, ra, rb, k=0.05, vorn=(1, 0, 0)):
        s.name, s.gruppe, s.a, s.b, s.ra, s.rb, s.k = name, gruppe, a, b, ra, rb, k
        s.l = np.linalg.norm(b - a)
        z = norm(b - a)
        x = np.array(vorn, float)
        x = norm(x - z * (x @ z))
        s.R = np.stack([x, np.cross(z, x), z], 1)
        s.c = a

    def lokal(s, p):
        return (p - s.a) @ s.R

    def d(s, p):
        t = np.clip((p - s.a) @ s.R[:, 2] / s.l, 0, 1)
        return np.linalg.norm(p - s.a - t[..., None] * (s.b - s.a), axis=-1) - (s.ra + (s.rb - s.ra) * t)


class Koerper:
    """Verschmilzt die Grundkörper. Gruppen gehen weich in den Rumpf über, untereinander aber nicht."""

    def __init__(s, teile):
        s.teile = teile
        s.gruppen = list(dict.fromkeys(t.gruppe for t in teile))

    def gruppe(s, name, p):
        d = None
        for t in s.teile:
            if t.gruppe == name:
                e = t.d(p)
                d = e if d is None else smin(d, e, t.k)
        return d

    def d(s, p):
        rumpf = s.gruppe("rumpf", p)
        gesamt = rumpf
        for g in s.gruppen:
            if g != "rumpf":
                gesamt = np.minimum(gesamt, smin(rumpf, s.gruppe(g, p), 0.035))
        return gesamt


def gradient(f, p, e=0.002):
    g = [f(p + e * a) - f(p - e * a) for a in np.eye(3)]
    return norm(np.stack(g, -1))


def oberflaeche(f, lo, hi, zelle=ZELLE):
    """Netz der Nullfläche von f (Surface Nets), danach genau auf die Fläche geschoben."""
    n = np.ceil((hi - lo) / zelle).astype(int) + 1
    achsen = [lo[i] + zelle * np.arange(n[i]) for i in range(3)]
    d = np.empty(n, dtype=np.float32)
    for i in range(0, n[0], 24):
        g = np.stack(np.meshgrid(achsen[0][i : i + 24], achsen[1], achsen[2], indexing="ij"), -1)
        d[i : i + 24] = f(g.reshape(-1, 3)).reshape(g.shape[:3])
    innen = d < 0
    ecken = sum(innen[a : n[0] - 1 + a, b : n[1] - 1 + b, c : n[2] - 1 + c].astype(np.int8)
                for a in (0, 1) for b in (0, 1) for c in (0, 1))
    zellen = np.argwhere((ecken > 0) & (ecken < 8))
    if not len(zellen):
        return np.zeros((0, 3)), np.zeros((0, 4), int)
    nummer = np.full(n - 1, -1)
    nummer[tuple(zellen.T)] = np.arange(len(zellen))
    p = lo + zelle * (zellen + 0.5)
    for _ in range(4):
        p = p - np.clip(f(p), -zelle, zelle)[:, None] * 0.9 * gradient(f, p)
    flaechen = []
    for a in range(3):
        b, c = (a + 1) % 3, (a + 2) % 3
        s0 = [slice(None)] * 3
        s1 = [slice(None)] * 3
        s0[a], s1[a] = slice(0, -1), slice(1, None)
        i0, i1 = innen[tuple(s0)], innen[tuple(s1)]
        kanten = np.argwhere(i0 != i1)
        kanten = kanten[(kanten[:, b] > 0) & (kanten[:, c] > 0) & (kanten[:, b] < n[b] - 1) & (kanten[:, c] < n[c] - 1)]
        raus = i0[tuple(kanten.T)]
        eb, ec = np.eye(3, dtype=int)[b], np.eye(3, dtype=int)[c]
        q = np.stack([nummer[tuple((kanten - o).T)] for o in (eb + ec, ec, 0 * eb, eb)], 1)
        q[~raus] = q[~raus][:, ::-1]
        flaechen.append(q)
    return p, np.concatenate(flaechen)


class Netz:
    """Sammelt Punkte, Flächen, Farben und Schattennormalen. linie = Stärke der Kontur, 0 = keine."""

    def __init__(s):
        s.p, s.f, s.farbe, s.sn, s.n, s.linie, s.anzahl = [], [], [], [], [], [], 0

    def dazu(s, p, f, farbe, sn, n, linie):
        m = len(p)
        s.p.append(p)
        s.f.append(np.asarray(f) + s.anzahl)
        s.farbe.append(np.broadcast_to(farbe, (m, 3)))
        s.sn.append(np.broadcast_to(sn, (m, 3)))
        s.n.append(n)
        s.linie.append(np.broadcast_to(linie, m))
        s.anzahl += m

    def roehren(s, P, U, V, ru, rv, farbe, sn=None, linie=0.0, seiten=6):
        """P (T,N,3) Mittellinien, U/V Querachsen (T,N,3), ru/rv (T,N) Halbmesser. sn (T,3) Schattennormale."""
        T, N = ru.shape
        w = np.arange(seiten) * 2 * math.pi / seiten
        c, si = np.cos(w), np.sin(w)
        U, V = np.broadcast_to(U, P.shape), np.broadcast_to(V, P.shape)
        ring = P[:, :, None] + (ru[..., None] * c)[..., None] * U[:, :, None] + (rv[..., None] * si)[..., None] * V[:, :, None]
        n = norm(c[None, None, :, None] * U[:, :, None] * rv[..., None, None] + si[None, None, :, None] * V[:, :, None] * ru[..., None, None])
        k = np.arange(T * N * seiten).reshape(T, N, seiten)
        l = np.roll(k, -1, 2)
        f = np.stack([k[:, :-1], l[:, :-1], l[:, 1:], k[:, 1:]], -1).reshape(-1, 4)
        # Umlaufsinn hängt davon ab, wie U und V zur Mittellinie stehen
        laengs = P[:, 1:] - P[:, :-1]
        dreh = np.einsum("tni,tni->tn", np.cross(U[:, :-1], V[:, :-1]), laengs) < 0
        dreh = np.repeat(dreh.reshape(-1), seiten)
        f[dreh] = f[dreh][:, ::-1]
        fa = np.asarray(farbe)
        if fa.ndim == 2:
            fa = np.repeat(fa[:, None], N, 1)
        if fa.ndim == 3:
            fa = np.repeat(fa[:, :, None], seiten, 2)
        fa = np.broadcast_to(fa, ring.shape)
        s1 = n if sn is None else np.broadcast_to(np.asarray(sn)[:, None, None], ring.shape)
        li = np.repeat(np.broadcast_to(linie, (T, N))[:, :, None], seiten, 2)
        s.dazu(ring.reshape(-1, 3), f, fa.reshape(-1, 3), s1.reshape(-1, 3), n.reshape(-1, 3), li.reshape(-1))

    def kugel(s, c, R, r, farbe, linie=0.0, flach=False, m=20):
        """Ellipsoid. flach = immer hell, ohne Schatten."""
        t = np.linspace(0.001, math.pi - 0.001, m // 2 + 1)
        r = np.array(r, float)
        P = c + np.cos(t)[:, None] * r[0] * R[:, 0]
        ru, rv = np.sin(t) * r[1], np.sin(t) * r[2]
        U, V = np.broadcast_to(R[:, 1], P.shape), np.broadcast_to(R[:, 2], P.shape)
        alt = len(s.n)
        s.roehren(P[None], U[None], V[None], ru[None], rv[None], np.asarray(farbe)[None], None, linie, m)
        p = s.p[alt]
        n = norm(((p - c) @ R / r**2) @ R.T)
        s.n[alt] = n
        s.sn[alt] = np.broadcast_to(LICHT, n.shape) if flach else n

    def strich(s, p, n, dicke, farbe):
        """Dunkle Linie auf der Oberfläche."""
        t = norm(np.gradient(p, axis=0))
        q = norm(np.cross(n, t))
        enden = np.sin(np.linspace(0.25, math.pi - 0.25, len(p))) ** 0.5
        s.roehren(p[None], q[None], n[None], (dicke * enden)[None], (dicke * 0.6 * enden)[None], np.asarray(farbe)[None], LICHT[None], 0.0, 6)


# ---------- Posen ----------
def _grundpose():
    """Alle Werte einer Pose. Winkel in Grad, Längen in Einheiten (0.01 = 1 Weltpixel)."""
    return {
        "becken": (-0.15, 0.335),  # x, z
        "becken_w": 0.0,  # Neigung Becken, > 0 = vorn höher
        "brust_w": 2.0,  # Neigung Brust
        "ruecken": 0.0,  # Länge des Rückens dazu
        "hals": 52.0,  # Steigung des Halses
        "kopf": (-42.0, 2.0, 0.0),  # Drehung zur Kamera, Nicken, Neigen
        # Pfoten: x, z der Sohle, Neigung der Pfote; hinten dazu Neigung des Mittelfusses. _n = nahe der Kamera
        "vn": (0.17, 0.0, 0.0),
        "vf": (0.14, 0.0, 0.0),
        "hn": (-0.2, 0.0, 0.0, 12.0),
        "hf": (-0.16, 0.0, 0.0, 12.0),
        "spreiz_v": 0.0,  # Pfoten seitlich nach aussen
        "spreiz_h": 0.0,
        "schenkel": 1.0,  # Dicke der Oberschenkel
        "rute": (125.0, -115.0, 0.0),  # Richtung am Ansatz, Einrollung, seitlicher Ausschlag
        "ohr": (0.0, 0.0),  # Heben des nahen und fernen Ohrs, 1 = waagrecht
        "ohr_lang": 1.0,  # Streckung der Ohren
        "ohr_zurueck": 0.0,  # Ohren nach hinten angelegt, 0 bis 1
        "maul": 0.0,  # 0 zu bis 1 offen mit Zunge
        "augen": "offen",  # offen, zu, zugekniffen
        "blick": (0.0, 0.0),
        "wind": 0.0,  # Fell nach hinten
        "dreh": 0.0,  # zusätzliche Drehung des ganzen Tiers
        "flach": None,  # Drehung in Grad: alle Pfoten trotz schräger Kamera auf derselben Bildzeile (für Spielbilder)
    }


def _huepf(t, start, stand, vor, zurueck, heben, z0=0.0, eilig=1.0):
    """Pfotenbahn: am Boden von vorn nach hinten, dann im Bogen nach vorn. eilig < 1: früher vorn."""
    u = (t - start) % 1.0
    if u < stand:
        a = u / stand
        return vor + (zurueck - vor) * a, z0, 0.0 if a < 0.7 else -45 * (a - 0.7) / 0.3
    a = (u - stand) / (1 - stand)
    x = zurueck + (vor - zurueck) * (0.5 - 0.5 * math.cos(math.pi * a**eilig))
    x += 0.04 * (-math.sin(2 * math.pi * a))
    return x, z0 + heben * math.sin(math.pi * a) ** 1.1, -45 - 35 * math.sin(math.pi * min(1, a * 1.3)) if a < 0.75 else -45 * (1 - a) / 0.25


def pose(name, t):
    P = _grundpose()
    w = 2 * math.pi * t
    s, c = math.sin(w), math.cos(w)
    if name == "lauf":
        # 0: Vorderpfoten landen, 0.5: Hinterpfoten landen unter dem Bauch
        kruemm = math.cos(w - 2 * math.pi * 0.52)  # 1 = gesammelt, -1 = gestreckt
        P["becken"] = (-0.155 + 0.02 * kruemm, 0.335 + 0.022 * math.cos(w - 0.9))
        P["becken_w"] = -7 + 17 * kruemm * 0.8 + 3
        P["brust_w"] = 1 - 9 * kruemm + 5 * math.sin(w + 0.4)
        P["ruecken"] = -0.028 * kruemm + 0.01
        P["hals"] = 40 - 6 * s
        P["kopf"] = (-40, 2 + 4 * math.sin(w - 0.6), 0)
        for k, start in (("vf", 0.93), ("vn", 0.07)):
            x, z, n = _huepf(t, start, 0.36, 0.35, -0.02, 0.055, eilig=0.62)
            P[k] = (x, z, n * 0.7)
        for k, start in (("hf", 0.45), ("hn", 0.56)):
            x, z, n = _huepf(t, start, 0.4, 0.06, -0.38, 0.1)
            P[k] = (x, z, n, 14 + (-n) * 0.75)
        P["rute"] = (122 + 13 * math.sin(w - 1.2), -125 - 18 * math.sin(w - 2.0), 8 * s)
        P["ohr"] = (0.4 + 0.4 * math.sin(w + 2.4), 0.22 + 0.3 * math.sin(w + 2.1))
        P["maul"] = 0.75 + 0.15 * s
        P["wind"] = 0.5 + 0.12 * s
    elif name == "sprung":
        a = 1 - (1 - t) ** 2
        P["becken"] = (-0.15, 0.32 + 0.01 * a)
        P["becken_w"], P["brust_w"] = 22 - 8 * a, 26 - 12 * a
        P["ruecken"] = 0.03 - 0.01 * a
        P["hals"] = 52
        P["kopf"] = (-40, 14 - 6 * a, 0)
        P["vn"] = (0.30 - 0.02 * a, 0.21 - 0.03 * a, -30 - 25 * a)
        P["vf"] = (0.36 - 0.02 * a, 0.25 - 0.04 * a, -20 - 25 * a)
        P["hn"] = (-0.40 + 0.06 * a, 0.0 + 0.05 * a, -62, 58)
        P["hf"] = (-0.33 + 0.06 * a, 0.02 + 0.06 * a, -62, 55)
        P["rute"] = (165 - 25 * a, -70 - 40 * a, 0)
        P["ohr"] = (-0.12 + 0.3 * a, -0.12 + 0.3 * a)
        P["maul"], P["wind"] = 0.9, 0.35
    elif name == "fall":
        P["becken"] = (-0.15, 0.365)
        P["becken_w"], P["brust_w"] = -4, -12
        P["hals"] = 52
        P["kopf"] = (-42, -6 + 2 * s, 0)
        P["vn"] = (0.27 + 0.008 * s, 0.02, 8)
        P["vf"] = (0.22 - 0.008 * s, 0.035, 8)
        P["hn"] = (-0.16 + 0.01 * c, 0.12, -40, 42)
        P["hf"] = (-0.10 + 0.01 * s, 0.14, -40, 42)
        P["rute"] = (96 + 6 * s, -70 - 12 * c, 0)
        P["ohr"] = (1.15 + 0.14 * s, 1.15 + 0.14 * c)
        P["maul"], P["wind"] = 0.5, -0.4
    elif name == "pirouette":
        P["dreh"] = -360 * t
        P["becken"] = (-0.045, 0.27 + 0.012 * math.cos(2 * w))
        P["becken_w"], P["brust_w"] = 74, 84
        P["ruecken"] = -0.02
        P["hals"] = 88
        P["kopf"] = (-18, 6, 6 * s)
        P["vn"] = (0.20, 0.42 + 0.015 * s, -55)
        P["vf"] = (0.20, 0.42 - 0.015 * s, -55)
        P["hn"] = (0.0, 0.0, 0, 8)
        P["hf"] = (0.0, 0.0, 0, 8)
        P["spreiz_v"], P["spreiz_h"], P["schenkel"] = 0.05, 0.01, 0.85
        P["rute"] = (170, -60, 32)
        P["ohr"] = (0.5, 0.5)
        P["ohr_zurueck"] = 0.75
        P["maul"] = 0.8
    elif name in ("sitz", "schmusen", "fenster"):
        atem = math.sin(w)
        P["becken"] = (-0.11, 0.135)
        P["becken_w"], P["brust_w"] = 48, 62 + atem
        P["ruecken"] = -0.01
        P["hals"] = 74
        P["kopf"] = (-26, 3 + 1.5 * atem, 5 + 4 * math.sin(w))
        P["vn"] = (0.14, 0, 0)
        P["vf"] = (0.14, 0, 0)
        P["hn"] = (0.03, 0, 0, 76)
        P["hf"] = (0.03, 0, 0, 76)
        P["spreiz_v"], P["spreiz_h"] = 0.0, 0.075
        P["schenkel"] = 1.35
        P["rute"] = (168, -75, 42 * math.sin(2 * w))
        P["maul"] = 0.55
        P["ohr"] = (0.05 * atem, 0.05 * atem)
        if name == "sitz" and 0.62 < t < 0.7:
            P["augen"] = "zu"
        if name == "schmusen":
            P["augen"], P["maul"] = "zu", 0.0
            P["hals"] = 66
            P["kopf"] = (-30 + 9 * s, 10 + 4 * c, 15 + 7 * s)
            P["ohr"] = (-0.12, -0.12)
        if name == "fenster":
            P["kopf"] = (-22 + 30 * s, 4, 9 * c)
            P["ohr"] = (0.12, 0.12)
            P["maul"] = 0.0
            P["rute"] = (172, -80, 38 * math.sin(w))
    elif name == "treffer":
        a = math.sin(math.pi * (0.3 + 0.7 * t))
        P["becken"] = (-0.17, 0.30)
        P["becken_w"], P["brust_w"] = 6 + 6 * a, 16 + 14 * a
        P["ruecken"] = -0.03
        P["hals"] = 78
        P["kopf"] = (-48, 12 * a, -8 - 6 * a)
        P["vn"] = (0.27, 0.10 * a, 25)
        P["vf"] = (0.20, 0.17 * a, 25)
        P["hn"] = (-0.12, 0, 0, 30)
        P["hf"] = (-0.05, 0, 0, 30)
        P["rute"] = (205, 40, 0)
        P["ohr"] = (0.95 * a + 0.2, 0.95 * a + 0.2)
        P["augen"], P["maul"] = "zugekniffen", 0.6
        P["wind"] = -0.3
    elif name == "segeln":
        # Flach ausgestreckt wie ein Gleiter: Beine nach vorn und hinten, die Ohren sind die Flügel
        P["becken"] = (-0.17, 0.275 + 0.008 * s)
        P["becken_w"], P["brust_w"] = -3 + 2 * s, 3 + 2 * s
        P["ruecken"] = 0.035
        P["hals"] = 50
        P["kopf"] = (-62, 5 + 2 * c, 3 * s)
        P["vn"] = (0.45, 0.17 + 0.01 * s, -14)
        P["vf"] = (0.47, 0.235 + 0.01 * c, -14)
        P["hn"] = (-0.475, 0.17 + 0.012 * c, -82, 84)
        P["hf"] = (-0.455, 0.235 + 0.012 * s, -82, 84)
        P["schenkel"] = 0.85
        P["rute"] = (150 + 7 * s, -22 - 8 * c, 0)
        P["ohr"] = (1.08 + 0.26 * s, 1.08 + 0.26 * math.sin(w + 0.7))
        P["ohr_lang"] = 1.04
        P["maul"], P["wind"] = 0.85, 0.75
    elif name == "wand":
        # Die Wand steht rechts bei x = 0.30, alle vier Pfoten liegen daran, Ronja rutscht daran hinunter
        P["becken"] = (-0.02, 0.24 + 0.006 * s)
        P["becken_w"], P["brust_w"] = 74, 80 + s
        P["ruecken"] = -0.01
        P["hals"] = 92
        P["kopf"] = (-58, 12 + 2 * s, -8)
        P["vn"] = (0.255, 0.60 + 0.03 * s, 74)
        P["vf"] = (0.265, 0.70 - 0.03 * s, 74)
        P["hn"] = (0.235, 0.05 + 0.012 * c, 68, -20)
        P["hf"] = (0.245, 0.13 - 0.012 * c, 68, -20)
        P["spreiz_v"], P["schenkel"] = 0.01, 0.95
        P["rute"] = (150 + 8 * s, -75, 10 * c)
        P["ohr"] = (0.55 + 0.14 * s, 0.1 + 0.1 * c)
        P["maul"], P["wind"] = 0.6, -0.25
    elif name == "liegen":
        P["becken"] = (-0.17, 0.115)
        P["becken_w"], P["brust_w"] = 4, 10 + s
        P["hals"] = 48
        P["kopf"] = (-42, 0, 4 * s)
        P["vn"], P["vf"] = (0.33, 0, 0), (0.31, 0, 0)
        P["hn"], P["hf"] = (-0.02, 0, 0, 80), (-0.02, 0, 0, 80)
        P["spreiz_h"], P["schenkel"] = 0.05, 1.25
        P["rute"] = (172, -60, 25 * s)
    elif name == "steh":
        P["kopf"] = (-42, 2 + s, 0)
        P["rute"] = (122, -125, 22 * s)
        P["maul"] = 0.5
    else:
        raise ValueError(f"unbekannte Pose {name}")
    return P


# ---------- Skelett ----------
def _knick(a, ziel, l1, l2, richtung):
    """Zwei Knochen von a nach ziel. Reicht die Länge nicht, streckt sich das Bein comichaft."""
    u = ziel - a
    d = np.linalg.norm(u)
    lang = max(1.0, d / (0.985 * (l1 + l2)))
    l1, l2 = l1 * lang, l2 * lang
    d = max(d, abs(l1 - l2) + 1e-3)
    u = norm(u)
    q = np.asarray(richtung, float)
    q = norm(q - u * (q @ u))
    x = (l1 * l1 - l2 * l2 + d * d) / (2 * d)
    return a + u * x + q * math.sqrt(max(l1 * l1 - x * x, 0))


def skelett(D, P):
    """Baut aus Pose und Parametern die Grundkörper. Gibt (Körper, Rahmen) zurück."""
    m = D["masse"]
    B, dick, kg = m["bein"], m["rumpf"], m["kopf"]
    F = {}
    teile = []
    dz = (B - 1) * 0.2 if P["becken"][1] > 0.2 else 0.0
    b = v(P["becken"][0] * m["laenge"], 0, P["becken"][1] + dz)
    Rb, Rr = rot(0, P["becken_w"]), rot(0, P["brust_w"])
    mitte = rot(0, (P["becken_w"] + P["brust_w"]) / 2)
    r = b + mitte[:, 0] * (0.285 * m["laenge"] + P["ruecken"])
    if P["becken"][1] <= 0.2:
        r = r + v(0, 0, (B - 1) * 0.12)
    F["becken"], F["brust"] = (b, Rb), (r, Rr)
    teile += [
        Ell("brust", "rumpf", r, Rr, (0.135, 0.112 * dick, 0.128 * dick)),
        Ell("becken", "rumpf", b, Rb, (0.12, 0.098 * dick, 0.107 * dick), 0.07),
        Kegel("bauch", "rumpf", r + Rr @ v(-0.03, 0, 0.012), b + Rb @ v(0.03, 0, 0.012), 0.108 * dick, 0.098 * dick, 0.06, (0, 0, 1)),
    ]
    # Hals und Kopf
    ha = r + Rr @ v(0.075, 0, 0.055)
    hr = rot(0, P["hals"])[:, 0]
    kopfmitte = ha + hr * (0.135 * m["hals"] + 0.055 * kg)
    Rk = rot(*P["kopf"])
    teile.append(Kegel("hals", "rumpf", ha, kopfmitte - hr * 0.03 + Rk @ v(-0.035, 0, -0.02), 0.088 * dick, 0.078 * dick, 0.06))
    k = kopfmitte + Rk @ v(0.02, 0, 0.03) * kg
    F["kopf"] = (k, Rk)
    sl, sd = m["schnauze"], m["schnauze_dick"]
    K = lambda *a: k + Rk @ (v(*a) * kg)  # noqa: E731
    teile += [
        Ell("schaedel", "kopf", k, Rk, v(0.132, 0.134 * m["kopf_breit"], 0.122) * kg),
        Ell("backen", "kopf", K(0.045, 0, -0.045), Rk, v(0.098, 0.112 * m["kopf_breit"], 0.08) * kg, 0.04 * kg),
        Kegel("schnauze", "kopf", K(0.085, 0, -0.04), K(0.085 + sl, 0, -0.052), 0.07 * sd * kg, 0.047 * sd * kg, 0.045 * kg, Rk[:, 2]),
    ]
    auf = Rk @ rot(0, -26 * P["maul"] - 6)
    ka = K(0.05, 0, -0.082)
    teile.append(Kegel("kiefer", "kopf", ka, ka + auf @ v(sl * 0.8 + 0.035, 0, -0.012) * kg, 0.045 * sd * kg, 0.032 * sd * kg, 0.02 * kg, Rk[:, 2]))
    F["kiefer"] = (ka, auf)
    # Beine
    dv = m["beindick"]

    def eben(pf):
        if P["flach"] is not None:
            w = math.radians(P["flach"])
            pf[2] -= (pf[0] * math.sin(w) + pf[1] * math.cos(w)) * 0.176
        return pf

    def auf_zehen(pf, Rp, r):
        """Geneigte Pfoten so weit heben, dass die Zehen auf der verlangten Höhe stehen."""
        tief = pf[2] + (Rp @ v(0.014, 0, 0.029))[2] - np.linalg.norm(Rp[2] * r)
        return pf + v(0, 0, max(0.0, pf[2] - tief))

    for seite, y in (("n", -1), ("f", 1)):
        x, z, neig = P["v" + seite]
        s = r + Rr @ v(0.05, y * 0.068 * dick, -0.045)
        z = z * (1 + (B - 1) * 0.5)
        pf = v(x * m["laenge"], y * (0.072 * dick + P["spreiz_v"]), z)
        pf = eben(pf)
        Rp = rot(y * 6, neig)
        rv = v(0.05 * dv, 0.036 * dv, 0.029)
        pf = auf_zehen(pf, Rp, rv)
        gelenk = pf + Rp @ v(-0.012, 0, 0.05)
        ell = _knick(s, gelenk, 0.135 * B, 0.13 * B, Rr @ v(-1, 0, -0.1) if P["brust_w"] < 70 else v(0.0, 0, -1))
        boden = eben(v(ell[0], ell[1], 0.0))[2] + 0.044 * dv
        ell[2] = max(ell[2], boden)  # Ellbogen nie im Boden (liegen)
        g = "v" + seite
        teile += [
            Kegel(g + "_ober", g, s, ell, 0.062 * dick, 0.041 * dv, 0.03),
            Kegel(g + "_unter", g, ell, gelenk, 0.039 * dv, 0.031 * dv, 0.03),
            Ell(g + "_pfote", g, pf + Rp @ v(0.014, 0, 0.029), Rp, rv, 0.025),
        ]
        x, z, neig, mf = P["h" + seite]
        h = b + Rb @ v(-0.015, y * 0.06 * dick, -0.02)
        pf = v(x * m["laenge"], y * (0.07 * dick + P["spreiz_h"]), z * (1 + (B - 1) * 0.5))
        pf = eben(pf)
        Rp = rot(y * 8, neig)
        rh = v(0.052 * dv, 0.037 * dv, 0.029)
        pf = auf_zehen(pf, Rp, rh)
        ferse = pf + Rp @ v(-0.012, 0, 0.034)
        a = math.radians(mf)
        sprung = ferse + v(-math.sin(a), 0, math.cos(a)) * 0.09 * B
        knie = _knick(h, sprung, 0.13 * B, 0.12 * B, Rb @ v(1, y * 0.15, 0.1) if P["becken_w"] < 60 else v(1, y * 0.12, 0.1))
        g = "h" + seite
        sch = P["schenkel"]
        teile += [
            Kegel(g + "_ober", g, h, knie, 0.082 * dick * (0.5 + 0.5 * sch), 0.05 * dv * sch, 0.03),
            Kegel(g + "_unter", g, knie, sprung, 0.046 * dv * sch**0.5, 0.03 * dv, 0.03),
            Kegel(g + "_mitte", g, sprung, ferse, 0.029 * dv, 0.028 * dv, 0.03),
            Ell(g + "_pfote", g, pf + Rp @ v(0.014, 0, 0.029), Rp, rh, 0.025),
        ]
    # Rute
    w0, roll, seit = P["rute"]
    n, lang = m.get("rutenglieder", 7), m["rute"]
    p = b + Rb @ v(-0.095, 0, 0.05)
    kr, ke = 1.1, 0.03
    if "ringel_grad" in m:
        # Ringelrute: erst ein Stück gerade, dann eine feste Schlaufe
        roll, kr, ke = -m["ringel_grad"], 1.6, 0.008
        w0, seit = min(w0, 160), seit * 0.4 + 6  # wenig Ausschlag, sonst klappt der Ring im Bild um
    for i in range(n):
        u = (i + 0.5) / n
        w = math.radians(w0 + P["becken_w"] * (0.6 if P["becken_w"] < 30 else 0.0) + roll * u**kr)
        se = math.radians(seit * (0.35 + 0.65 * u))
        ri = v(math.cos(w) * math.cos(se), math.sin(se), math.sin(w))
        q = p + norm(ri) * lang / n
        q[2] = max(q[2], 0.045)
        br = lambda u: m["rutendick"] * (0.55 + 0.75 * math.sin(math.pi * min(1, u * 0.95 + 0.05)) ** 0.8)  # noqa: E731
        teile.append(Kegel(f"rute{i}", "rute", p, q, br(i / n), br((i + 1) / n), ke, (-math.sin(w), 0, math.cos(w))))
        p = q
    return Koerper(teile), F


# ---------- Farben ----------
def faerben(D, koerper, p):
    """Fellfarbe an den Punkten p, aus den Farbflächen der Grundkörper weich gemischt."""
    f = {k: farbe(h) for k, h in D["farben"].items()}
    ds = np.stack([t.d(p) for t in koerper.teile], 1)
    w = np.exp(-np.clip(ds - ds.min(1, keepdims=True), 0, 0.2) / 0.009)
    w /= w.sum(1, keepdims=True)
    aus = np.zeros((len(p), 3))
    for i, t in enumerate(koerper.teile):
        q = t.lokal(p)
        n = t.name
        if n in ("brust", "bauch", "becken"):
            if n == "bauch":
                q = q[:, [2, 1, 0]]
            c = mix(f["fell"], f["ruecken"], stufe(0.02, 0.075, q[:, 2]))
            c = mix(c, f["bauch"], stufe(-0.02, -0.07, q[:, 2]))
            if n == "brust":
                fleck = D["masse"].get("brustfleck", 1.0)
                c = mix(c, f["brust"], stufe(0.05, 0.1, q[:, 0] - 0.35 * q[:, 2]) * stufe(0.1 * fleck, 0.055 * fleck, np.abs(q[:, 1])))
        elif n == "hals":
            c = mix(f["brust"], f["fell"], stufe(0.02, -0.03, q[:, 0]))
            fleck = D["masse"].get("brustfleck", 1.0)
            c = mix(f["fell"], c, stufe(0.1 * fleck, 0.06 * fleck, np.abs(q[:, 1])))
        elif n == "schaedel":
            kg = D["masse"]["kopf"]
            q = q / kg
            c = mix(f["fell"], f["stirn"], stufe(-0.05, 0.03, q[:, 0] + 0.3 * q[:, 2]))
            aug = np.hypot(np.abs(q[:, 1]) - 0.075, (q[:, 2] - 0.008) * 0.9)
            c = mix(c, f["augenrand"], stufe(0.062, 0.035, aug) * (q[:, 0] > 0.03))
        elif n == "backen":
            q = q / D["masse"]["kopf"]
            c = mix(f["wangen"], f["schnauze"], stufe(0.04, 0.075, q[:, 0]))
        elif n in ("schnauze", "kiefer"):
            c = np.broadcast_to(f["schnauze"], (len(p), 3))
        elif n.startswith("rute"):
            u = (int(n[4:]) + np.clip(q[:, 2] / t.l, 0, 1)) / D["masse"].get("rutenglieder", 7)
            c = mix(mix(f["fell"], f["ruecken"], stufe(0.4, 0.1, u)), f["rutenspitze"], stufe(0.45, 0.8, u))
        elif n.endswith("pfote"):
            c = np.broadcast_to(f["pfoten"], (len(p), 3))
        elif n.endswith("ober"):
            c = mix(f["fell"], f["beine"], stufe(0.2, 1.0, q[:, 2] / t.l))
        else:
            c = mix(f["beine"], f["pfoten"], stufe(0.3, 1.0, q[:, 2] / t.l) * (0.0 if n.startswith("h") and n.endswith("unter") else 1.0))
        aus += w[:, i : i + 1] * c
    return aus


# ---------- Fell ----------
def _verteilen(n, zufall):
    """n gleichmässig verteilte Richtungen auf der Kugel."""
    i = np.arange(n) + 0.5
    z = 1 - 2 * i / n
    w = i * math.pi * (3 - math.sqrt(5)) + zufall.normal(0, 0.25, n)
    r = np.sqrt(1 - z * z)
    return np.stack([z, r * np.cos(w), r * np.sin(w)], 1)


@lru_cache(None)
def buescheliste(name):
    """Feste Ansatzstellen der Fellbüschel: {Grundkörper: (Stelle, Richtung, Länge, Breite, Ton)} in Knochenachsen.

    Stelle: bei Ellipsoiden Einheitsrichtung, bei Kegeln (Längsanteil, Winkel ab vorn, 0).
    """
    D = daten(name)
    fl = D["fell"]
    z = np.random.default_rng(7)
    aus = {}

    def dazu(teil, stelle, ri, laenge, breite):
        n = len(stelle)
        if not n:
            return
        laenge = np.broadcast_to(laenge, n) * z.uniform(0.72, 1.25, n)
        breite = np.broadcast_to(breite, n) * z.uniform(0.8, 1.2, n)
        ton = np.where(z.random(n) < 0.24, z.uniform(0.74, 0.88, n), z.uniform(0.98, 1.05, n))
        ri = norm(ri + z.normal(0, 0.16, (n, 3)))
        neu = (stelle, ri, laenge, breite, ton)
        aus[teil] = tuple(np.concatenate(p) for p in zip(aus[teil], neu)) if teil in aus else neu

    L, Lk, Lb, Lr = fl["koerper"], fl["kopf"], fl["beine"], fl["rute"]
    dichte = fl.get("dichte", 1.0)
    for teil, n in (("brust", 150), ("becken", 130)):
        u = _verteilen(int(n * dichte), z)
        heck = teil == "becken"
        ri = np.stack([-1 - 0 * u[:, 0], 0.15 * np.sign(u[:, 1]), -0.75 * np.sqrt(np.abs(u[:, 1])) - 0.35 * (u[:, 2] < 0)], 1)
        if not heck:
            vorn = u[:, 0] > 0.35
            ri[vorn] = np.stack([0 * u[vorn, 0] - 0.1, 0.25 * u[vorn, 1], -1 + 0 * u[vorn, 0]], 1)
        ri += u * v(0.42, 0.42, 0.75)
        lg = L * (1 + 0.35 * (u[:, 2] < -0.3) + (0.25 if not heck else 0.1) * (np.abs(u[:, 0]) > 0.6))
        dazu(teil, u, ri, lg, fl["breite"])
    n = int(110 * dichte)
    st = np.stack([z.permutation(n) / n, np.arange(n) * 2.39996, np.zeros(n)], 1)
    # bauch: Achse von der Brust zum Becken, Winkel 0 = Rücken
    dazu("bauch", st, np.stack([np.cos(st[:, 1]) * 0.8, np.sin(st[:, 1]) * 0.5, 1 + 0 * st[:, 0]], 1), L, fl["breite"])
    n = int(90 * dichte)
    st = np.stack([0.05 + 0.8 * z.permutation(n) / n, np.arange(n) * 2.39996, np.zeros(n)], 1)
    dazu("hals", st, np.stack([np.cos(st[:, 1]) * 0.42, np.sin(st[:, 1]) * 0.42, -1 + 0 * st[:, 0]], 1), fl["hals"], fl["breite"] * 1.05)
    # Kopf
    u = _verteilen(int(170 * dichte), z)
    frei = ~((u[:, 0] > 0.45) & (np.abs(u[:, 1]) < 0.85) & (u[:, 2] < 0.42))
    u = u[frei]
    schopf = stufe(0.3, 0.85, u[:, 2])[:, None]
    ri = u * 0.55 + v(-0.35, 0, 0.75) * schopf + v(-0.35, 0, -0.75) * (1 - schopf)
    ri[:, 1] += 0.55 * np.sign(u[:, 1]) * schopf[:, 0]
    dazu("schaedel", u, ri, Lk * (0.85 + fl["schopf"] * schopf[:, 0]), fl["breite"] * 0.85)
    u = _verteilen(int(110 * dichte), z)
    u = u[(np.abs(u[:, 1]) > 0.45) & (u[:, 0] < 0.75) & (u[:, 2] < 0.55)]
    dazu("backen", u, np.stack([-0.45 + 0 * u[:, 0], 0.5 * np.sign(u[:, 1]), -0.8 + 0 * u[:, 0]], 1) + u * 0.2, Lk * 1.15, fl["breite"] * 0.9)
    # Schnauze: Haare fallen vom Nasenrücken seitlich nach unten hinten
    n = int(34 * dichte)
    st = np.stack([0.15 + 0.8 * z.permutation(n) / n, np.linspace(0.9, 2 * math.pi - 0.9, n), np.zeros(n)], 1)
    ri = np.stack([-0.55 + 0 * st[:, 0], np.sin(st[:, 1]) * 0.75, -0.45 + 0 * st[:, 0]], 1)
    dazu("schnauze", st, ri, fl["bart"] * 0.75, fl["breite"] * 0.7)
    n = int(20 * dichte)
    st = np.stack([0.45 + 0.6 * z.permutation(n) / n, math.pi + np.linspace(-1.1, 1.1, n), np.zeros(n)], 1)
    dazu("kiefer", st, np.stack([-1 + 0 * st[:, 0], np.sin(st[:, 1]) * 0.45, 0.1 + 0 * st[:, 0]], 1), fl["bart"], fl["breite"] * 0.75)
    # Beine: kurz, hinten länger befedert
    for g in ("vn", "vf", "hn", "hf"):
        for teil, n in (("_ober", 40 if g[0] == "h" else 26), ("_unter", 24), ("_mitte", 6)):
            if teil == "_mitte" and g[0] == "v":
                continue
            n = int(n * dichte)
            st = np.stack([0.1 + 0.85 * z.permutation(n) / n, np.arange(n) * 2.39996, np.zeros(n)], 1)
            hinten = stufe(0.2, -0.8, np.cos(st[:, 1]))
            dazu(g + teil, st, np.stack([np.cos(st[:, 1]) * 0.55, np.sin(st[:, 1]) * 0.55, 1 + 0 * st[:, 0]], 1), Lb * (0.7 + 0.7 * hinten) * (0.45 if teil == "_mitte" else 1 - 0.55 * st[:, 0] * (teil == "_unter")), fl["breite"] * 0.72)
    glieder = D["masse"].get("rutenglieder", 7)
    for i in range(glieder):
        n = int((11 + 2 * i) * dichte)
        st = np.stack([z.permutation(n) / n, np.arange(n) * 2.39996, np.zeros(n)], 1)
        auf = 0.75 if i < glieder - 1 else 0.4
        dazu(f"rute{i}", st, np.stack([np.cos(st[:, 1]) * auf, np.sin(st[:, 1]) * auf, 1 + 0 * st[:, 0]], 1), Lr * (0.7 + 0.08 * i), fl["breite"])
    return aus


def fell(netz, name, D, koerper, P, bedeckt, frei):
    pos, ri, lg, br, ton, am_rumpf = [], [], [], [], [], []
    for t in koerper.teile:
        eintrag = buescheliste(name).get(t.name)
        if eintrag is None:
            continue
        st, r, l, b, o = eintrag
        if isinstance(t, Ell):
            q = t.c + (st * t.r) @ t.R.T
        else:
            u = st[:, 0]
            rad = t.ra + (t.rb - t.ra) * u
            q = t.a + (np.stack([np.cos(st[:, 1]) * rad, np.sin(st[:, 1]) * rad, u * t.l], 1)) @ t.R.T
        kopf = t.gruppe == "kopf"
        r = r @ t.R.T + v(-P["wind"] * (0.9 if not kopf else 0.4), 0, -0.12 if P["wind"] >= 0 else -P["wind"])
        pos.append(q)
        ri.append(r)
        lg.append(l)
        br.append(b)
        ton.append(o)
        am_rumpf.append(np.full(len(q), t.gruppe == "rumpf" or t.name in ("vn_ober", "vf_ober")))
    pos, ri = np.concatenate(pos), norm(np.concatenate(ri))
    lg, br, ton = np.concatenate(lg), np.concatenate(br), np.concatenate(ton)
    d = koerper.d(pos)
    n = gradient(koerper.d, pos)
    sichtbar = stufe(-0.056, -0.032, d) * stufe(0.03, 0.012, d) * bedeckt(pos)
    pos = pos - np.clip(d, -0.056, 0.03)[:, None] * n
    farben = faerben(D, koerper, pos) * ton[:, None] ** v(0.55, 1.0, 1.7)
    # Richtung nie in den Körper hinein, höchstens leicht abstehend
    nd = np.sum(ri * n, 1, keepdims=True)
    ri = norm(ri - n * nd + n * np.clip(nd, D["fell"].get("abstand", 0.3), 0.85))
    am_rumpf = np.concatenate(am_rumpf)
    for anteil, rest in ((0.95, 0.62), (0.6, 0.36), (0.32, 0.2)):
        spitze = pos + ri * (lg * anteil)[:, None] + v(0, 0, -0.2) * (lg * anteil**2)[:, None]
        kurz = rest + (1 - rest) * frei(spitze)
        lg = np.where(am_rumpf, np.minimum(lg, lg * kurz), lg)
    gut = sichtbar > 0.05
    pos, ri, n, lg, br, farben = pos[gut], ri[gut], n[gut], (lg * sichtbar)[gut], (br * sichtbar)[gut], farben[gut]
    s = np.array([0, 0.22, 0.45, 0.68, 0.86, 1.0])
    form = np.array([0.8, 1.0, 0.86, 0.58, 0.28, 0.02])
    fallen = v(0, 0, -0.22)
    P_ = pos[:, None] - 0.35 * br[:, None, None] * n[:, None] + ri[:, None] * (lg[:, None] * s)[..., None]
    P_ = P_ + (fallen - n * 0.18)[:, None] * (lg[:, None] * s**2)[..., None]
    P_[..., 2] = np.maximum(P_[..., 2], 0.006)
    U = norm(np.cross(ri, n))
    V = norm(np.cross(U, ri))
    ru = br[:, None] * form * 0.5
    sn = norm(n + 0.22 * V + 0.12 * U * np.sign(np.sin(1e4 * lg))[:, None])
    linie = 0.0145 * np.array([1, 1, 1, 0.95, 0.85, 0.7])
    netz.roehren(P_, U[:, None], V[:, None], ru, ru * 0.62, farben, sn, linie[None], 6)


# ---------- Ohren ----------
def ohren(netz, name, D, F, P):
    o, kg = D["ohr"], D["masse"]["kopf"]
    k, Rk = F["kopf"]
    aussen, spitze, innen = farbe(o["farbe"]), farbe(o["spitze"]), farbe(o["innen"])
    ansatz = farbe(o.get("ansatz", o["farbe"]))
    n = 14
    u = np.linspace(0, 1, n)
    for seite, heb in ((-1, P["ohr"][0]), (1, P["ohr"][1])):
        typ = o["typ"]
        lang = o["laenge"] * P["ohr_lang"] * kg / (n - 1)
        if typ == "haenge":
            # Winkel über der Waagrechten: erst hinaus, dann weich nach unten
            w = 28 - 100 * stufe(0.0, 0.42, u) + np.clip(heb, -0.3, 1.5) * 75 * stufe(0.05, 0.6, u)
            w = np.radians(w)
            ri = np.stack([0.12 * u - 1.3 * P["ohr_zurueck"] * u, np.cos(w) * seite, np.sin(w)], 1)
            quer = norm(v(1, 0.18 * seite, 0.05))
            start = v(-0.018, 0.098 * seite * D["masse"]["kopf_breit"], 0.078)
            breite = np.interp(u, [0, 0.15, 0.45, 0.75, 0.92, 1], [0.6, 0.8, 1.0, 0.92, 0.62, 0.15])
        else:
            sp = o.get("spreiz", 28)
            knick = o.get("knick", 0.0) * (1 - 0.35 * np.clip(heb, 0, 1))
            w = np.radians(90 - sp - 8 * heb)
            hoch = v(-0.12, math.cos(w) * seite, math.sin(w))
            vor = norm(v(0.75, 0.5 * seite, -0.35))
            a = np.radians(knick * stufe(o.get("knickstelle", 0.45) - 0.12, o.get("knickstelle", 0.45) + 0.3, u))
            ri = np.cos(a)[:, None] * hoch + np.sin(a)[:, None] * vor
            quer = norm(v(-0.5, 0.85 * seite, -0.35))
            start = v(-0.02, 0.072 * seite * D["masse"]["kopf_breit"], 0.085)
            breite = np.interp(u, [0, 0.2, 0.5, 0.75, 0.92, 1], [0.85, 1.0, 0.86, 0.56, 0.26, 0.02])
        ri = norm(ri) @ Rk.T
        q = k + Rk @ (start * kg) + np.concatenate([np.zeros((1, 3)), np.cumsum((ri[1:] + ri[:-1]) / 2, 0)]) * lang
        U = np.broadcast_to(Rk @ quer, q.shape)
        U = norm(U - ri * np.sum(U * ri, 1, keepdims=True))
        V = np.cross(U, ri)
        if typ == "haenge":
            aussenseite = V @ (Rk @ v(0, seite, 0.4))
        else:
            aussenseite = -(V @ (Rk @ v(1, 0.4 * seite, 0)))
        V = V * np.sign(aussenseite.sum() or 1)
        ru = breite * o["breite"] * kg / 2
        rv = np.full(n, 0.017 * kg) * np.interp(u, [0, 0.8, 1], [1.2, 0.85, 0.3])
        seiten = 16
        c = mix(mix(ansatz, aussen, stufe(0.0, 0.22, u)), spitze, stufe(o.get("spitze_ab", 0.55), o.get("spitze_ab", 0.55) + 0.3, u))
        alt = len(netz.p)
        netz.roehren(q[None], U[None], V[None], ru[None], rv[None], c[None], None, 0.015, seiten)
        # Innenseite heller; der Rand behält die Aussenfarbe
        th = np.arange(seiten) * 2 * math.pi / seiten
        drin = np.repeat((np.sin(th) < -0.35)[None], n, 0) & (u[:, None] < 0.9)
        fa = np.array(netz.farbe[alt])
        fa[drin.reshape(-1)] = innen
        netz.farbe[alt] = fa
        nn = np.array(netz.n[alt])
        netz.sn[alt] = norm(nn * 0.5 + np.repeat(V, seiten, 0) * np.sign(np.tile(np.sin(th), n) + 1e-6)[:, None])
        fr = o.get("fransen", 0.0)
        if fr:
            z = np.random.default_rng(3)
            m = 26
            a = np.linspace(-1, 1, m)
            uu = np.clip(1 - np.abs(a) ** 1.5 * 0.72, 0, 0.97)
            i = uu * (n - 1)
            at = lambda X: np.stack([np.interp(i, np.arange(n), X[:, j]) for j in range(3)], 1)  # noqa: E731
            r = np.interp(i, np.arange(n), ru)
            wurzel = at(q) + at(U) * (np.sign(a) * r * 0.72)[:, None]
            richt = norm(at(ri) + at(U) * (np.sign(a) * np.abs(a) ** 0.8 * 0.42)[:, None] + z.normal(0, 0.1, (m, 3)))
            l = fr * kg * z.uniform(0.7, 1.3, m) * (1 - 0.35 * np.abs(a))
            s = np.array([0, 0.3, 0.6, 0.85, 1.0])
            form = np.array([0.9, 1, 0.72, 0.34, 0.03]) * 0.017 * kg
            Pm = wurzel[:, None] + richt[:, None] * (l[:, None] * s)[..., None] + v(0, 0, -0.18) * (l[:, None] * s**2)[..., None]
            vq = at(V)
            uq = norm(np.cross(vq, richt))
            cf = np.stack([np.interp(np.clip(uu + 0.12, 0, 1), u, c[:, j]) for j in range(3)], 1) * z.uniform(0.85, 1.12, m)[:, None]
            netz.roehren(Pm, uq[:, None], vq[:, None], np.repeat(form[None], m, 0), np.repeat(form[None] * 0.6, m, 0), cf, norm(vq + 0.1), 0.0135, 6)
            # Haarsträhnen auf der Aussenseite
            m = 26
            uu, a = z.uniform(0.06, 0.7, m), z.uniform(-0.5, 0.5, m)
            i = uu * (n - 1)
            wurzel = at(q) + at(U) * (a * np.interp(i, np.arange(n), ru))[:, None] + at(V) * 0.009 * kg
            richt = norm(at(ri) + at(U) * (a * 0.1)[:, None] + z.normal(0, 0.05, (m, 3)))
            l = z.uniform(0.045, 0.075, m) * kg
            Pm = wurzel[:, None] + richt[:, None] * (l[:, None] * s)[..., None]
            vq = at(V)
            uq = norm(np.cross(vq, richt))
            hell = z.choice([0.62, 0.8, 1.18, 1.35], m)
            cf = np.stack([np.interp(np.clip(uu + 0.08, 0, 1), u, c[:, j]) for j in range(3)], 1) * hell[:, None]
            netz.roehren(Pm, uq[:, None], vq[:, None], np.repeat(form[None] * 0.75, m, 0), np.repeat(form[None] * 0.45, m, 0), cf, vq, 0.0, 6)


# ---------- Gesicht ----------
def gesicht(netz, D, koerper, F, P):
    kg = D["masse"]["kopf"]
    k, Rk = F["kopf"]
    kopf = lambda p: koerper.gruppe("kopf", p)  # noqa: E731

    def auf(q, ab=0.0):
        """Kopfkoordinaten auf die Oberfläche legen, von innen nach aussen."""
        q = np.atleast_2d(q)
        r = norm(q)
        a, b = np.zeros(len(q)), np.full(len(q), 0.4)
        for _ in range(24):
            m = (a + b) / 2
            d = kopf(k + (r * m[:, None]) @ Rk.T)
            a, b = np.where(d < 0, m, a), np.where(d < 0, b, m)
        p = k + (r * a[:, None]) @ Rk.T
        n = gradient(kopf, p)
        return p + n * ab, n

    schwarz, braun = farbe("#1c1210"), farbe(D["farben"].get("auge", "#5a3018"))
    ag = D["masse"]["auge"] * kg
    hell = Rk.T @ norm(v(-0.5, -0.55, 0.62))
    for y in (-1, 1):
        ort = v(0.115, y * 0.072 * D["masse"]["kopf_breit"], 0.012)
        if P["augen"] == "offen":
            p, n = auf(ort)
            p, n = p[0], norm(n[0] * 0.75 + Rk @ v(0.3, 0, 0.0))
            hoch = norm(Rk[:, 2] - n * (Rk[:, 2] @ n))
            R = np.stack([n, np.cross(hoch, n), hoch], 1)
            netz.kugel(p, R, (ag * 0.5, ag * 0.92, ag * 1.08), schwarz, 0.0, True, 28)
            b = R @ v(0, P["blick"][0], P["blick"][1])
            netz.kugel(p + n * ag * 0.13 + b - hoch * ag * 0.16, R, (ag * 0.42, ag * 0.62, ag * 0.72), braun, 0.0, True, 24)
            netz.kugel(p + n * ag * 0.2 + b - hoch * ag * 0.06, R, (ag * 0.4, ag * 0.5, ag * 0.6), schwarz, 0.0, True, 24)
            seit = R[:, 1] * np.sign((Rk @ hell) @ R[:, 1] or 1)
            netz.kugel(p + n * ag * 0.48 + hoch * ag * 0.36 + seit * ag * 0.28, R, (ag * 0.18, ag * 0.3, ag * 0.33), v(1, 1, 1), 0.0, True, 16)
            netz.kugel(p + n * ag * 0.5 - hoch * ag * 0.4 - seit * ag * 0.3, R, (ag * 0.12, ag * 0.13, ag * 0.13), v(1, 1, 1), 0.0, True, 12)
        else:
            a = np.linspace(-1, 1, 11)
            if P["augen"] == "zu":
                q = ort + np.stack([0 * a, a * 0.034, 0.02 * (1 - a * a) - 0.012], 1)
            else:
                q = ort + np.stack([0 * a, y * (0.026 - 0.05 * (1 - np.abs(a))), a * 0.024], 1)
            p, n = auf(q, 0.004)
            netz.strich(p, n, 0.0115 * kg, schwarz)
    # Nase
    sl, sd = D["masse"]["schnauze"], D["masse"]["schnauze_dick"]
    ng = D["masse"].get("nase", 1.0) * kg
    nf = farbe(D["farben"].get("nase", "#1b1718"))
    na = k + Rk @ (v(0.085 + sl + 0.036 * sd, 0, -0.036) * kg)
    netz.kugel(na, Rk @ rot(0, -14), v(0.026, 0.035, 0.027) * ng, nf, 0.006, True, 24)
    netz.kugel(na + Rk @ (v(0.008, 0, 0.0155) * ng) + v(-0.006, -0.014, 0.003) * ng, Rk, v(0.01, 0.012, 0.007) * ng, farbe("#a9a3a6"), 0.0, True, 12)
    # Mund
    x0 = 0.085 + sl
    if P["maul"] < 0.15:
        a = np.linspace(-1, 1, 21)
        q = np.stack([(x0 + 0.02) - 0.085 * np.abs(a) ** 1.3, 0.055 * a * sd, -0.088 - 0.012 * np.sin(np.abs(a) * math.pi) + 0.012 * np.abs(a) ** 3], 1)
        p, n = auf(q, 0.002)
        netz.strich(p, n, 0.0062 * kg, schwarz)
    else:
        ka, auf_ = F["kiefer"]
        m = P["maul"]
        halb = Rk @ rot(0, -16 * m - 5)
        mitte = k + Rk @ (v(0.105, 0, -0.082) * kg)
        netz.kugel(mitte + halb @ v(0.03 + sl * 0.18, 0, -0.004) * kg, halb, v(0.045 + sl * 0.3, 0.043 * sd, 0.012 + 0.016 * m) * kg, farbe("#5b1a20"), 0.0, True, 20)
        # Zunge hängt vorn über den Unterkiefer
        a = np.linspace(0, 1, 9)
        lz = (0.055 + 0.055 * m) * kg
        w = np.radians(-22 * m - 5 - 62 * stufe(0.3, 0.85, a))
        ri = np.stack([np.cos(w), 0.0 * a, np.sin(w)], 1) @ Rk.T
        q = k + Rk @ (v(0.08 + sl * 0.55, 0, -0.088 - 0.012 * m) * kg) + np.cumsum(ri, 0) * lz / 8
        U = np.broadcast_to(Rk[:, 1], q.shape)
        V = np.cross(ri, U)
        br = np.interp(a, [0, 0.6, 0.88, 1], [0.8, 1, 0.8, 0.15]) * 0.03 * kg
        netz.roehren(q[None], U[None], V[None], br[None], np.full((1, 9), 0.009 * kg), farbe("#ee8088")[None], None, 0.009, 14)


def zehen(netz, koerper, D):
    c = farbe(D["farben"]["zehen"])
    for t in koerper.teile:
        if t.name.endswith("pfote"):
            for y in (-0.36, 0.36):
                a = np.linspace(0, 1, 6)
                w = np.radians(np.interp(a, [0, 1], [52, 6]))
                q = np.stack([np.cos(w) * math.cos(y), np.full(6, math.sin(y)), np.sin(w)], 1)
                p = t.c + (q * t.r * 1.03) @ t.R.T
                netz.strich(p, norm((q / t.r) @ t.R.T), 0.0052, c)


# ---------- Kleidung ----------
def kleidung(stuecke, D, koerper, F):
    """Liste von (Dicke, Bereich(p) < 0, Farbe(p))."""
    r, Rr = F["brust"]
    b, Rb = F["becken"]
    k = F["kopf"][0]
    dick = D["masse"]["rumpf"]
    aus = []
    lok = lambda p: (p - r) @ Rr / v(1, dick, dick)  # noqa: E731
    laengs = norm(b - r)
    abst = np.linalg.norm(b - r)
    hals = norm(k - (r + Rr @ v(0.075, 0, 0.055)))
    ha = r + Rr @ v(0.075, 0, 0.055)
    for s in stuecke:
        g = D.get("geschirr", {})
        if s == "geschirr" and g:
            grund, rand = farbe(g["farbe"]), farbe(g.get("rand", g["farbe"]))
            br = g.get("breite", 1.0)

            def bereich(p, br=br):
                """Y-Geschirr: zwei Schultergurte treffen sich vorn an der Brust, schmaler Steg zum Bauchgurt."""
                q = lok(p)
                y = np.abs(q[:, 1])
                n, bauch = norm(v(0.72, 0, 0.7)), norm(v(0.7, 0, -0.72))
                unten = stufe(-0.02, 0.03, q @ bauch)
                gurt = np.abs(q[:, 0] + 0.052) - 0.023 * br
                hoehe = q @ n - 0.066 + 0.1 * unten * np.clip(1 - y / 0.092, 0, 1)
                schulter = np.maximum(np.abs(hoehe) - 0.019 * br * (1 + 0.4 * unten), -q[:, 0] - 0.06)
                steg = np.maximum(np.maximum(y - 0.019 * br, hoehe), np.maximum(-q[:, 0] - 0.052, -q @ bauch))
                ruecken = np.maximum(np.maximum(y - 0.024, -q[:, 2]), np.abs(q[:, 0] + 0.01) - 0.06)
                return np.minimum(np.minimum(gurt, schulter), np.minimum(steg, ruecken))

            def fb(p, bereich=bereich, grund=grund, rand=rand):
                c = mix(grund, rand, stufe(-0.009, -0.005, bereich(p)))
                return c

            aus.append((0.021, bereich, fb))
        elif s in ("weste", "mantel", "decke"):
            weste = s == "weste"
            ende = {"weste": abst * 0.8, "mantel": abst * 0.8, "decke": abst * 1.12}[s]

            def bereich(p, s=s, ende=ende):
                q = lok(p)
                x = (p - r) @ laengs
                vorn = (p - ha) @ hals - (0.03 if s != "decke" else -0.055)
                d = np.maximum(x - ende, vorn)
                if s == "mantel":
                    d = np.maximum(d, -q[:, 2] - 0.085 - 0.35 * np.maximum(q[:, 0], 0))
                if s == "decke":
                    d = np.maximum(d, -q[:, 2] - 0.045 - 0.02 * np.sin(x * 40))
                return d

            if weste:
                gelb, sw = farbe("#f2d21b"), farbe("#1e1d20")

                def fb(p, bereich=bereich):
                    x = (p - r) @ laengs
                    q = lok(p)
                    band = np.minimum(np.abs(x - 0.045), np.abs(x - 0.165)) - 0.017
                    c = mix(gelb, sw, stufe(0.004, -0.004, band))
                    c = mix(c, sw, stufe(-0.104, -0.112, q[:, 2]) * stufe(0.066, 0.058, np.abs(q[:, 1])))  # Bauchteil
                    c = mix(c, farbe("#c9ccd2"), stufe(-0.002, -0.006, band) * stufe(0.018, 0.011, np.abs(q[:, 2] + 0.02)))  # Schnallen
                    return mix(c, sw, stufe(-0.019, -0.011, bereich(p)))
            elif s == "mantel":
                m = D.get("mantel", {"farbe": "#38a9d6", "kragen": "#8d9299"})
                blau, kragen = farbe(m["farbe"]), farbe(m["kragen"])

                def fb(p, bereich=bereich):
                    c = mix(blau, blau * 0.72, stufe(-0.013, -0.008, bereich(p)))
                    return mix(c, kragen, stufe(-0.05, -0.045, (p - ha) @ hals - 0.03 + 0 * p[:, 0]))
            else:
                hb, st = farbe("#93bde6"), farbe("#c9def2")

                def fb(p, bereich=bereich):
                    return mix(hb, st, stufe(-0.03, -0.024, bereich(p)) * stufe(-0.012, -0.018, bereich(p)))

            aus.append((0.03 if s != "mantel" else 0.022, bereich, fb))
            if weste:
                aus[-1] = (0.03, lambda p, b=bereich: np.maximum(b(p), -lok(p)[:, 2] - 0.15), fb)
        elif s == "halstuch":
            grund, dunkel, weiss, rot_ = farbe("#8fa0bd"), farbe("#2f3850"), farbe("#f4f1ea"), farbe("#b3303c")

            vorn = Rr @ v(0.6, 0, -1)
            vorn = norm(vorn - hals * (vorn @ hals))

            def bereich(p):
                h = (p - ha) @ hals
                band = np.abs(h - 0.022) - 0.03
                zipfel = np.maximum(np.maximum(np.abs(p[:, 1] - ha[1]) - 0.135 - 0.9 * h, -(p - ha) @ vorn), h - 0.02)
                return np.minimum(band, zipfel)

            def fb(p):
                h, y, front = (p - ha) @ hals, p[:, 1] - ha[1], (p - ha) @ vorn > 0
                c = mix(grund, dunkel, stufe(0.0045, 0.002, np.abs((h + 0.2) % 0.045 - 0.022)))
                for y0, h0 in ((0, -0.066), (-0.055, -0.02), (0.055, -0.02), (0, -0.02)):
                    d, w = np.hypot(y - y0, h - h0), np.arctan2(h - h0, y - y0)
                    c = mix(c, weiss, stufe(0.002, -0.002, d - 0.017 * (0.72 + 0.28 * np.cos(6 * w))) * front)
                    c = mix(c, rot_, stufe(0.008, 0.005, d) * front)
                return mix(c, dunkel, stufe(-0.01, -0.004, bereich(p)))

            aus.append((0.024, bereich, fb))
    return aus


# ---------- Zusammenbau ----------
def _material():
    m = bpy.data.materials.get("hund_fell")
    if m:
        return m
    m = bpy.data.materials.new("hund_fell")
    m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    n.clear()
    aus, em = n.new("ShaderNodeOutputMaterial"), n.new("ShaderNodeEmission")
    fa, no = n.new("ShaderNodeAttribute"), n.new("ShaderNodeAttribute")
    fa.attribute_name, no.attribute_name = "farbe", "schatten_n"
    welt = n.new("ShaderNodeVectorTransform")
    welt.vector_type, welt.convert_from, welt.convert_to = "NORMAL", "OBJECT", "WORLD"
    punkt = n.new("ShaderNodeVectorMath")
    punkt.operation = "DOT_PRODUCT"
    punkt.inputs[1].default_value = stil.LICHT
    st = n.new("ShaderNodeValToRGB")
    st.color_ramp.interpolation = "CONSTANT"
    st.color_ramp.elements[0].color = (0.60, 0.49, 0.45, 1)
    st.color_ramp.elements[1].position = 0.2
    st.color_ramp.elements[1].color = (1, 1, 1, 1)
    mal = n.new("ShaderNodeVectorMath")
    mal.operation = "MULTIPLY"
    l.new(no.outputs["Vector"], welt.inputs[0])
    l.new(welt.outputs[0], punkt.inputs[0])
    l.new(punkt.outputs["Value"], st.inputs[0])
    l.new(fa.outputs["Color"], mal.inputs[0])
    l.new(st.outputs[0], mal.inputs[1])
    l.new(mal.outputs[0], em.inputs[0])
    l.new(em.outputs[0], aus.inputs[0])
    return m


def _objekt(name, p, f, material):
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(p))
    me.vertices.foreach_set("co", p.astype(np.float32).ravel())
    me.loops.add(f.size)
    me.loops.foreach_set("vertex_index", f.astype(np.int32).ravel())
    me.polygons.add(len(f))
    me.polygons.foreach_set("loop_start", np.arange(0, f.size, 4, dtype=np.int32))
    me.update(calc_edges=True)
    me.shade_smooth()
    me.materials.append(material)
    return bpy.data.objects.new(name, me)


def stelle(name, pose="sitz", phase=0.0, ort=(0, 0, 0), drehung=-20.0, groesse=1.0, zubehoer=None, ueber=None, sammlung=None):
    """Stellt den Hund in die aktuelle Szene. Beschreibung oben in der Datei."""
    D = daten(name)
    P = globals()["pose"](pose, phase)
    unbekannt = set(ueber or {}) - set(P)
    if unbekannt:
        raise ValueError(f"unbekannte Werte in ueber: {sorted(unbekannt)}. Erlaubt: {sorted(P)}")
    P.update(ueber or {})
    if pose == "liegen" and P["flach"] is None:
        P["flach"] = drehung
    if zubehoer is None:
        zubehoer = D.get("traegt", ["geschirr"])
    if "halstuch" in zubehoer:
        zubehoer = [z for z in zubehoer if z != "geschirr"]
    koerper, F = skelett(D, P)
    netz = Netz()
    ecken = np.concatenate([[t.c - 0.16, t.c + 0.16] if isinstance(t, Ell) else [t.a - 0.13, t.a + 0.13, t.b - 0.13, t.b + 0.13] for t in koerper.teile])
    lo, hi = ecken.min(0), ecken.max(0)
    p, f = oberflaeche(koerper.d, lo, hi)
    n = gradient(koerper.d, p)
    netz.dazu(p, f, faerben(D, koerper, p), n, n, 0.0155)
    stoff = kleidung(zubehoer, D, koerper, F)
    # Stoff und Gurte liegen über den Oberarmen, Mantel und Decke auch über den Oberschenkeln
    # (die Weste nur im Laufen und Springen, im Sitzen liegen die Knie davor)
    lang = "mantel" in zubehoer or "decke" in zubehoer or ("weste" in zubehoer and P["becken_w"] < 30)
    glieder = [t for t in koerper.teile if t.name in ("vn_ober", "vf_ober") or (lang and t.name in ("hn_ober", "hf_ober"))]

    def rumpf(p):
        d = koerper.gruppe("rumpf", p)
        for t in glieder:
            d = smin(d, t.d(p), 0.05)
        return d

    def bedeckt(p):
        s = np.ones(len(p))
        nah = stufe(0.03, 0.055, np.abs(rumpf(p)))
        for _, bereich, _ in stoff:
            s = np.minimum(s, np.maximum(stufe(-0.004, 0.012, bereich(p)), nah))
        return s

    def frei(p):
        """1 = kein Stoff an dieser Stelle; damit fallen lange Büschel nicht über schmale Gurte."""
        s = np.ones(len(p))
        for _, bereich, _ in stoff:
            s = np.minimum(s, stufe(-0.004, 0.01, bereich(p)))
        return s

    for dicke, bereich, fb in stoff:
        fl = lambda p, d=dicke, b=bereich: np.maximum(rumpf(p) - d, b(p))  # noqa: E731
        p, f = oberflaeche(fl, lo, hi, 0.0065)
        n = gradient(rumpf, p)
        netz.dazu(p, f, fb(p), n, gradient(fl, p, 0.004), 0.014)
    if "weste" in zubehoer:
        # Tragegriff auf dem Rücken
        (b, _), (o, Ro) = F["becken"], F["brust"]
        a = np.linspace(0, math.pi, 12)
        hoch = norm(np.cross(b - o, v(0, -1, 0)))
        hoch = hoch * np.sign(hoch @ Ro[:, 2])
        q = o + np.outer(0.38 - 0.24 * np.cos(a), b - o) + np.outer(0.128 * D["masse"]["rumpf"] + 0.018 + 0.036 * np.sin(a), hoch)
        U = np.broadcast_to(v(0, 1, 0), q.shape)
        V = np.cross(norm(np.gradient(q, axis=0)), U)
        netz.roehren(q[None], U[None], V[None], np.full((1, 12), 0.017), np.full((1, 12), 0.008), farbe("#1e1d20")[None], None, 0.012, 8)
    fell(netz, name, D, koerper, P, bedeckt, frei)
    ohren(netz, name, D, F, P)
    gesicht(netz, D, koerper, F, P)
    zehen(netz, koerper, D)

    pk, fk = np.concatenate(netz.p), np.concatenate(netz.f)
    fa, sn = np.concatenate(netz.farbe), np.concatenate(netz.sn)
    nn, li = np.concatenate(netz.n), np.concatenate(netz.linie)
    skala = groesse * D["groesse"]
    pk = pk * skala
    obj = _objekt(f"hund_{name}", pk, fk, _material())
    a = obj.data.attributes.new("farbe", "FLOAT_COLOR", "POINT")
    a.data.foreach_set("color", np.concatenate([np.clip(fa, 0, 1), np.ones((len(fa), 1))], 1).astype(np.float32).ravel())
    a = obj.data.attributes.new("schatten_n", "FLOAT_VECTOR", "POINT")
    a.data.foreach_set("vector", sn.astype(np.float32).ravel())
    # Kontur: nach aussen geschobene Rückseiten, leicht nach hinten versetzt, damit im Fell nur wenige Striche stehen
    winkel = math.radians(drehung + P["dreh"])
    weg = v(math.sin(winkel) * 0.985, math.cos(winkel) * 0.985, -0.174) * 0.055 * skala  # Blickrichtung von stil.kamera
    mit = li[fk].min(1) > 0
    kontur = _objekt(f"hund_{name}_kontur", pk + nn * li[:, None] * min(1.0, skala**0.5), fk[mit][:, ::-1], stil.tinte())
    kontur.parent = obj
    kontur.location = weg
    obj.location = ort
    obj.rotation_euler = (0, 0, winkel)
    ziel = sammlung or bpy.context.scene.collection
    ziel.objects.link(obj)
    ziel.objects.link(kontur)
    bpy.context.scene.cycles.transparent_max_bounces = max(48, bpy.context.scene.cycles.transparent_max_bounces)
    return obj


def kontur_ausrichten(obj):
    """Richtet die Kontur auf die Kamera der Szene aus. Aufrufen, wenn der Hund an seinem Platz steht."""
    bpy.context.view_layer.update()
    kam = bpy.context.scene.camera
    m = obj.matrix_world
    blick = kam.matrix_world.to_3x3() @ Vector((0, 0, -1))
    if kam.data.type == "PERSP":
        blick = m @ Vector((0, 0, 0.35)) - kam.matrix_world.translation
    for k in obj.children:
        if "_kontur" in k.name:
            k.location = (m.to_3x3().inverted() @ blick).normalized() * k.location.length


# ---------- Bilder ----------
def bild(pfad, name, anim, phase, zubehoer=None, drehung=None, massstab=1):
    """Ein Animationsbild im Massstab des Spiels."""
    sc = stil.leer()
    sc.cycles.samples = 24
    stil.kamera((BILD, BILD))
    x, z = LAGE.get(anim, (-0.03, 0.0))
    if drehung is None:
        drehung = ANIMS.get(anim, (0, 0, 0, -16))[3]
    flach = None if anim in ("pirouette", "fenster", "wand") else drehung
    stelle(name, anim, phase, ort=(x, 0.2 if anim == "fenster" else 0, z), drehung=drehung, zubehoer=zubehoer, ueber={"flach": flach})
    stil.rendern(str(pfad), (BILD * massstab, BILD * massstab))


def rendern(ziel, name, praefix, anims, zubehoer=None, bilder=None, drehung=None, massstab=1, anzahl=None):
    """Rendert Animationen als <praefix>_<anim>_<nr>.png. Gibt {anim: [Pfad]} zurück."""
    aus = {}
    for anim in anims:
        n, _, schleife, _ = ANIMS.get(anim, (8, 8, True, 0))
        n = anzahl or n
        aus[anim] = []
        for i in bilder or range(n):
            pfad = Path(ziel) / f"{praefix}_{anim}_{i:02d}.png"
            bild(pfad, name, anim, i / n if schleife else i / (n - 1), zubehoer, drehung, massstab)
            aus[anim].append(pfad)
    return aus


def sauber(im, pfad):
    """PNG ohne Textblöcke speichern: Blender schreibt sonst Dateipfade hinein."""
    from PIL import Image

    neu = Image.frombytes(im.mode, im.size, im.tobytes())
    Path(pfad).parent.mkdir(parents=True, exist_ok=True)
    neu.save(pfad, "PNG", optimize=True)


def kontrollblatt(pfad, reihen, hoehe=216):
    """reihen: Liste von Bildlisten, je Reihe eine Animation, mit eingezeichneter Standlinie."""
    from PIL import Image, ImageDraw

    b = max(len(r) for r in reihen)
    blatt = Image.new("RGB", (b * BILD, len(reihen) * hoehe), "#9cc3ae")
    stift = ImageDraw.Draw(blatt)
    for y, reihe in enumerate(reihen):
        linie = (y + 1) * hoehe - stil.STANDLINIE_PX
        stift.line((0, linie, len(reihe) * BILD, linie), "#6f9a84")
        for x, p in enumerate(reihe):
            im = Image.open(p).convert("RGBA").crop((0, BILD - hoehe, BILD, BILD))
            blatt.paste(im, (x * BILD, y * hoehe), im)
    sauber(blatt, pfad)


def ronja_packen(ziel, praefix, zubehoer, anims=tuple(ANIMS)):
    """Rendert und packt jede Atlasseite, zu der eine der Animationen gehört. Die übrigen Seiten bleiben, wie sie sind."""
    import packen

    pfad = packen.ASSETS / "teile" / "ronja.json"
    alt = json.loads(pfad.read_text()).get(praefix, {}) if pfad.exists() else {}
    fertig, seiten = dict(alt.get("anims", {})), set(alt.get("atlas", []))
    alle = {}
    for nr, namen in enumerate(SEITEN):
        if not set(namen) & set(anims):
            continue
        neu = rendern(ziel, "ronja", praefix, namen, zubehoer)
        blatt = packen.atlas(praefix, {p.stem: p for ps in neu.values() for p in ps}, 86, ab=nr)
        if len(blatt) != 1:
            raise SystemExit(f"{praefix}: {', '.join(namen)} brauchen mehr als eine Atlasseite")
        seiten.update(blatt)
        fertig |= {a: {"frames": [p.stem for p in ps], "fps": ANIMS[a][1], "loop": ANIMS[a][2]} for a, ps in neu.items()}
        alle |= neu
    packen.teil_schreiben("ronja", {praefix: {"atlas": sorted(seiten), "frameSize": BILD, "anims": fertig}})
    if len(alle) == len(ANIMS):
        kontrollblatt(HIER.parent / "docs/referenz" / f"{'ronja' if praefix == 'ronja' else 'ronja-weste'}-blatt.png", list(alle.values()))


def familie_packen(ziel, namen):
    import packen

    for n in namen:
        # Yuki sitzt im Spiel nur am Bach, dort trägt sie die Schwimmweste
        ps = rendern(ziel, n, f"hund_{n}", ["sitz"], ["weste"] if n == "yuki" else None, anzahl=8)["sitz"]
        seiten = packen.atlas(f"hund_{n}", {p.stem: p for p in ps}, 86)
        packen.teil_schreiben("ronja", {"sprites": {f"hund_{n}": {"atlas": seiten[0], "frames": [p.stem for p in ps], "fps": 10}}})
    alle = [sorted(Path(ziel).glob(f"hund_{n}_sitz_*.png")) for n in FAMILIE]
    if all(alle):
        kontrollblatt(HIER.parent / "docs/referenz/familie-blatt.png", alle, BILD)


def zubehoer_blatt(ziel):
    """Ronja mit jedem Kleidungsstück, zur Kontrolle."""
    reihen = [
        [rendern(ziel, "ronja", f"z_{z}", [a], [z], [0])[a][0] for a in ("steh", "sitz", "liegen", "lauf")]
        for z in ("geschirr", "halstuch", "weste", "decke")
    ]
    kontrollblatt(HIER.parent / "docs/referenz/zubehoer-blatt.png", reihen)
    # Geschirre von vorn und von der Seite
    reihen = [[rendern(ziel, n, f"g{w}_{n}", [a], ["geschirr"], [0], w)[a][0] for n in ("ronja", "yuki", "gaius", "hera", "tschiggi", "ava")] for a, w in (("sitz", -88), ("steh", -16))]
    kontrollblatt(HIER.parent / "docs/referenz/geschirr-blatt.png", reihen, BILD)


def standbild(ziel):
    """Ronja gross, daneben klein Yuki."""
    from PIL import Image

    roh = Path(ziel) / "standbild.png"
    sc = stil.leer()
    sc.cycles.samples = 48
    stil.kamera((384, 256), standlinie=24)
    stelle("ronja", "steh", 0.0, ort=(-0.22, 0, 0), drehung=-16, groesse=1.4)
    stelle("yuki", "sitz", 0.0, ort=(0.66, 0, 0), drehung=-38, groesse=0.75)
    stil.rendern(str(roh), (1440, 960))
    im = Image.open(roh).convert("RGBA")
    grund = Image.new("RGBA", im.size, "#a9cdb9")
    grund.alpha_composite(im)
    sauber(grund.convert("RGB"), HIER.parent / "docs/referenz/ronja-standbild.png")


def main():
    ap = argparse.ArgumentParser(description="Rendert Ronja und ihre Familie")
    ap.add_argument("name", help="ronja, ein Familienhund, standbild, zubehoer oder alle")
    ap.add_argument("--zubehoer", help="Komma-Liste, sonst das Übliche des Hundes")
    ap.add_argument("--anim", default=",".join(ANIMS))
    ap.add_argument("--bilder", help="nur diese Bildnummern, z. B. 0,3")
    ap.add_argument("--ziel", default=os.environ.get("RONJA_BILDER") or os.path.join(tempfile.gettempdir(), "ronja-bilder"))
    ap.add_argument("--gross", type=int, default=1, help="Vergrösserung zum Prüfen")
    ap.add_argument("--drehung", type=float)
    ap.add_argument("--packen", action="store_true", help="ganzes Tier rendern und Atlas samt Manifest-Teil schreiben")
    a = ap.parse_args()
    if a.name == "standbild":
        standbild(a.ziel)
    elif a.name == "zubehoer":
        zubehoer_blatt(a.ziel)
    elif a.name == "alle" or a.packen:
        if a.name in ("alle", "ronja"):
            if a.zubehoer != "weste":
                ronja_packen(a.ziel, "ronja", None, a.anim.split(","))
            if a.name == "alle" or a.zubehoer == "weste":
                ronja_packen(a.ziel, "ronjaWeste", ["weste"], a.anim.split(","))
        if a.name != "ronja":
            familie_packen(a.ziel, FAMILIE if a.name == "alle" else [a.name])
    else:
        nr = [int(x) for x in a.bilder.split(",")] if a.bilder else None
        rendern(a.ziel, a.name, a.name, a.anim.split(","), a.zubehoer.split(",") if a.zubehoer else None, nr, a.drehung, a.gross)


if __name__ == "__main__":
    main()
