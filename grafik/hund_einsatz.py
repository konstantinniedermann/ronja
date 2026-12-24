"""Setzt die Hunde aus hund.py in die Szenen von menschen.py, geschichte.py und symbole.py."""
import math

import bpy

import hund
from formen import _eltern

# Pose im Bild -> (Pose und Phase in hund.py, abweichende Werte)
POSEN = {
    "lauf": ("lauf", 0.97, {}),
    "sitz": ("sitz", 0.1, {}),
    "steh": ("steh", 0.2, {}),
    "sprung": ("sprung", 0.6, {}),
    "fenster": ("fenster", 0.55, {}),
    # Im Arm nach links gedreht, darum kippt der Kopf mit umgekehrtem Vorzeichen zur Kamera.
    "arm": ("liegen", 0.0, {"kopf": (44, 6, -6), "augen": "zu", "maul": 0.0, "hals": 60}),
    "schoss": ("schmusen", 0.0, {"kopf": (24, 6, -8)}),
}


def hund_einsetzen(name, pose, ort, drehung=0.0, groesse=1.0, phase=None, zubehoer=None, **ueber):
    """Stellt einen Hund auf `ort`, bei `arm` und `schoss` ist das die Unterlage. Hängt in der offenen `gruppe`.

    drehung in Grad um die Hochachse, 0 schaut nach rechts (+x), -90 zur Kamera. groesse 1 = Ronja im Spiel.
    Die Kamera muss schon stehen, die Kontur richtet sich nach ihr.
    """
    art, standard, werte = POSEN[pose]
    z = standard if phase is None else phase
    werte = dict(werte)
    if pose in ("arm", "schoss"):
        s = math.sin(math.tau * z)
        gier, nick, roll = werte["kopf"]
        werte["kopf"] = (gier + 5 * s, nick + 3 * math.cos(math.tau * z), roll - 5 * s)
    werte.update(ueber)
    # hund.stelle rechnet mit der Drehung in der Welt: Drehungen der umgebenden Gruppen gehören dazu.
    rahmen = sum(math.degrees(e.rotation_euler.z) for e in _eltern)
    o = hund.stelle(name, art, z, (0, 0, 0), drehung + rahmen, min(1.0, groesse), zubehoer, werte)
    o.rotation_euler.z -= math.radians(rahmen)
    o.location = ort
    # Vergrössern über das Objekt, damit die Kontur mitwächst wie bei den Geräten.
    o.scale = (max(1.0, groesse),) * 3
    if _eltern:
        o.parent = _eltern[-1]
    hund.kontur_ausrichten(o)
    return o
