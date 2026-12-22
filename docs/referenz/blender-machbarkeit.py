import bpy, sys, time, math
from mathutils import Vector
eng=sys.argv[1]; out=sys.argv[2]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
def toon(name,col):
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; n.clear()
    o=n.new('ShaderNodeOutputMaterial'); e=n.new('ShaderNodeEmission'); r=n.new('ShaderNodeValToRGB'); g=n.new('ShaderNodeNewGeometry'); d=n.new('ShaderNodeVectorMath'); d.operation='DOT_PRODUCT'
    d.inputs[1].default_value=Vector((-.4,-.6,.75)).normalized()
    r.color_ramp.interpolation='CONSTANT'; r.color_ramp.elements[0].color=(*[c*.55 for c in col],1); r.color_ramp.elements[1].position=.15; r.color_ramp.elements[1].color=(*col,1)
    l.new(g.outputs['Normal'],d.inputs[0]); l.new(d.outputs['Value'],r.inputs[0]); l.new(r.outputs[0],e.inputs[0]); l.new(e.outputs[0],o.inputs[0]); return m
ink=bpy.data.materials.new('ink'); ink.use_nodes=True; ink.use_backface_culling=True
n=ink.node_tree.nodes; l=ink.node_tree.links; n.clear()
o=n.new('ShaderNodeOutputMaterial'); mx=n.new('ShaderNodeMixShader'); t=n.new('ShaderNodeBsdfTransparent'); e=n.new('ShaderNodeEmission'); e.inputs[0].default_value=(.03,.02,.02,1); g=n.new('ShaderNodeNewGeometry')
l.new(g.outputs['Backfacing'],mx.inputs[0]); l.new(e.outputs[0],mx.inputs[1]); l.new(t.outputs[0],mx.inputs[2]); l.new(mx.outputs[0],o.inputs[0])
fur=toon('fur',(.62,.33,.13)); cream=toon('cream',(.9,.75,.52)); dark=toon('dark',(.05,.03,.03)); red=toon('red',(.8,.07,.07))
def ball(p,s,m,rot=(0,0,0),line=.035):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=16,location=p,rotation=rot); a=bpy.context.object; a.scale=s
    bpy.ops.object.transform_apply(location=False,rotation=False); bpy.ops.object.shade_smooth()
    a.data.materials.append(m); a.data.materials.append(ink)
    if line:
        k=a.modifiers.new('ink','SOLIDIFY'); k.thickness=line; k.offset=1; k.use_flip_normals=True; k.material_offset=1
    return a
ball((0,0,1.1),(.85,.42,.45),fur); ball((.55,0,1.1),(.42,.4,.47),cream)
ball((1.05,0,1.75),(.45,.4,.42),fur); ball((1.42,0,1.6),(.27,.2,.18),cream); ball((1.67,0,1.68),(.09,.09,.08),dark)
for y in(-.2,.2): ball((1.36,y*1.25,1.86),(.07,.06,.1),dark,line=0)
for y in(-1,1): ball((.88,y*.36,1.75),(.17,.09,.36),fur,(y*.3,.3,0))
for x,y,r in((.6,-.22,.5),(.5,.22,-.4),(-.6,-.22,-.5),(-.5,.22,.4)):
    ball((x+r*.35,y,.5),(.14,.14,.48),fur,(0,-r,0)); ball((x+r*.7,y,.1),(.2,.15,.1),cream)
ball((-1.0,0,1.6),(.13,.13,.45),fur,(0,-.6,0)); ball((.78,0,1.38),(.36,.36,.08),red,(0,.6,0))
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); sc.camera=co; cam.type='ORTHO'; cam.ortho_scale=3.6
co.location=(2.2,-8,2.6); co.rotation_euler=(Vector((.25,0,1.15))-co.location).to_track_quat('-Z','Y').to_euler()
sc.render.engine=eng; sc.render.film_transparent=True; sc.view_settings.view_transform='Standard'
sc.render.resolution_x=sc.render.resolution_y=512
if eng=='CYCLES': sc.cycles.samples=16; sc.cycles.use_denoising=False
for i in range(2):
    sc.render.filepath=f'{out}_{i}.png'; t0=time.time(); bpy.ops.render.render(write_still=True); print(bpy.app.version_string,eng,i,round(time.time()-t0,2),'s')
