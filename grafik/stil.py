"""Gemeinsamer Comic-Stil: zwei Helligkeitsstufen, dunkle Kontur, feste Kamera.

Massstab: 1 Blender-Einheit = 100 Weltpixel = 200 Bildpixel (siehe Manifest-Vertrag in src/shared/types.ts).
Achsen: x = nach rechts im Bild, z = nach oben, die Kamera schaut von -y. Boden bei z = 0, y = 0.
"""
import math
import os

import bpy
from mathutils import Vector

PX_PRO_EINHEIT = 200
STANDLINIE_PX = 16
LICHT = Vector((-0.4, -0.6, 0.75)).normalized()
TINTE = (0.03, 0.02, 0.02)
_tinte = None


def leer():
    """Leere Szene mit passenden Render-Einstellungen. Vor allem anderen aufrufen."""
    global _tinte
    _tinte = None
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.samples = 16
    sc.cycles.use_denoising = False
    sc.render.film_transparent = True
    sc.view_settings.view_transform = "Standard"
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"
    return sc


def _material(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.node_tree.nodes.clear()
    return m, m.node_tree.nodes, m.node_tree.links


def toon(name, rgb, schatten=0.62, grenze=0.15):
    """Flächiges Material mit einer Schattenstufe. rgb linear, 0 bis 1."""
    m, n, l = _material(name)
    aus = n.new("ShaderNodeOutputMaterial")
    emission = n.new("ShaderNodeEmission")
    stufen = n.new("ShaderNodeValToRGB")
    geo = n.new("ShaderNodeNewGeometry")
    licht = n.new("ShaderNodeVectorMath")
    licht.operation = "DOT_PRODUCT"
    licht.inputs[1].default_value = LICHT
    r = stufen.color_ramp
    r.interpolation = "CONSTANT"
    r.elements[0].color = (*[c * schatten for c in rgb], 1)
    r.elements[1].position = grenze
    r.elements[1].color = (*rgb, 1)
    l.new(geo.outputs["Normal"], licht.inputs[0])
    l.new(licht.outputs["Value"], stufen.inputs[0])
    l.new(stufen.outputs[0], emission.inputs[0])
    l.new(emission.outputs[0], aus.inputs[0])
    return m


def tinte():
    """Konturfarbe, nur von der Rückseite sichtbar."""
    global _tinte
    if _tinte:
        return _tinte
    m, n, l = _material("tinte")
    m.use_backface_culling = True
    aus = n.new("ShaderNodeOutputMaterial")
    mix = n.new("ShaderNodeMixShader")
    durch = n.new("ShaderNodeBsdfTransparent")
    emission = n.new("ShaderNodeEmission")
    emission.inputs[0].default_value = (*TINTE, 1)
    geo = n.new("ShaderNodeNewGeometry")
    l.new(geo.outputs["Backfacing"], mix.inputs[0])
    l.new(emission.outputs[0], mix.inputs[1])
    l.new(durch.outputs[0], mix.inputs[2])
    l.new(mix.outputs[0], aus.inputs[0])
    _tinte = m
    return m


def kontur(obj, dicke=0.02):
    """Dunkle Umrisslinie. Erst aufrufen, wenn alle Farbmaterialien am Objekt hängen."""
    plaetze = len(obj.data.materials)
    obj.data.materials.append(tinte())
    k = obj.modifiers.new("kontur", "SOLIDIFY")
    k.thickness = dicke
    k.offset = 1
    k.use_flip_normals = True
    k.material_offset = plaetze
    return k


def kamera(groesse, neigung=10.0, drehung=0.0, mitte_x=0.0, standlinie=STANDLINIE_PX):
    """Orthografische Kamera für ein Bild von groesse = (breite, hoehe) px im festen Massstab.

    z = 0 liegt genau `standlinie` px über dem unteren Bildrand, mitte_x waagrecht in der Bildmitte.
    neigung: Blick von oben in Grad, drehung: Blick um die Hochachse in Grad.
    """
    b, h = groesse
    sc = bpy.context.scene
    cam = bpy.data.cameras.new("kamera")
    obj = bpy.data.objects.new("kamera", cam)
    sc.collection.objects.link(obj)
    sc.camera = obj
    cam.type = "ORTHO"
    cam.ortho_scale = max(b, h) / PX_PRO_EINHEIT
    cam.clip_end = 1000
    n, d = math.radians(neigung), math.radians(drehung)
    obj.rotation_euler = (math.pi / 2 - n, 0, d)
    vorwaerts = obj.rotation_euler.to_matrix() @ Vector((0, 0, -1))
    oben = obj.rotation_euler.to_matrix() @ Vector((0, 1, 0))
    boden = Vector((mitte_x, 0, 0))
    mitte = boden + oben * ((h / 2 - standlinie) / PX_PRO_EINHEIT)
    obj.location = mitte - vorwaerts * 50
    return obj


def rendern(pfad, groesse):
    """Rendert die Szene als PNG mit transparentem Hintergrund."""
    sc = bpy.context.scene
    sc.render.resolution_x, sc.render.resolution_y = groesse
    sc.render.resolution_percentage = 100
    os.makedirs(os.path.dirname(os.path.abspath(pfad)), exist_ok=True)
    sc.render.filepath = os.path.abspath(pfad)
    bpy.ops.render.render(write_still=True)
