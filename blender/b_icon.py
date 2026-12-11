import bpy, math
from mathutils import Vector
bpy.ops.wm.open_mainfile(filepath='/home/claude/proto/assets/avatar.blend')
sc=bpy.context.scene; D=bpy.data.objects
def emis(name, col, s):
    m=bpy.data.materials.new(name); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=(0.01,0.01,0.01,1); b.inputs['Emission Color'].default_value=(*col,1); b.inputs['Emission Strength'].default_value=s; return m
v=D['visor']; v.data.materials.clear(); v.data.materials.append(emis('org',(1.0,0.30,0.03),1.5)); v.data.materials.append(emis('cyn',(0.03,0.62,1.0),1.5))
M=v.matrix_world
for p in v.data.polygons: p.material_index = 0 if (M@p.center).x>0 else 1
zc=sum(x.co.z for x in v.data.vertices)/len(v.data.vertices)
for x in v.data.vertices: x.co.z=zc+(x.co.z-zc)*1.7; x.co.x*=1.01; x.co.y=x.co.y*1.0+0.002
body=bpy.data.materials['mannequin']; b=body.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(0.16,0.165,0.17,1); b.inputs['Roughness'].default_value=0.42
HC=Vector((0,-0.5636,1.1916))
cam=bpy.data.objects.new('cam',bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera=cam
cam.location=(0,0.40,1.225); cam.data.lens=88
d=(HC+Vector((0,0,-0.012)))-cam.location; cam.rotation_euler=d.to_track_quat('-Z','Y').to_euler()
def area(name, loc, target, energy, color, size):
    l=bpy.data.lights.new(name,'AREA'); l.energy=energy; l.color=color; l.size=size; o=bpy.data.objects.new(name,l); sc.collection.objects.link(o); o.location=loc
    o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); return o
area('key',(0,-0.3,2.0),HC,7,(1.0,0.85,0.68),0.5)
area('rimO',(0.7,-0.95,1.3),HC,16,(1.0,0.36,0.06),0.3)
area('rimC',(-0.7,-0.95,1.3),HC,16,(0.06,0.6,1.0),0.3)
area('fill',(0,0.6,0.9),HC,1.2,(0.6,0.75,0.8),0.8)
# backdrop
bpy.ops.mesh.primitive_plane_add(size=8, location=(0,-2.2,1.2), rotation=(math.radians(90),0,0)); bg=bpy.context.active_object
bm=bpy.data.materials.new('bg'); bm.use_nodes=True; bb=bm.node_tree.nodes['Principled BSDF']; bb.inputs['Base Color'].default_value=(0.02,0.035,0.04,1); bb.inputs['Roughness'].default_value=0.9; bg.data.materials.append(bm)
area('back',(0,-1.3,2.3),(0,-2.2,1.25),5,(0.3,0.6,0.7),1.2)
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(0.004,0.008,0.01,1)
sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=72
try: sc.cycles.use_denoising=True
except Exception as e: print(e)
sc.render.resolution_x=1024; sc.render.resolution_y=1024; sc.render.film_transparent=False
sc.view_settings.view_transform='Filmic' if 'Filmic' in [i.identifier for i in type(sc.view_settings).bl_rna.properties['view_transform'].enum_items] else sc.view_settings.view_transform
sc.render.filepath='/home/claude/icon/raw.png'; bpy.ops.render.render(write_still=True)
