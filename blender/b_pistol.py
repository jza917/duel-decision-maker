import bpy, bmesh, math, mathutils
from mathutils import Vector, Matrix
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath='/home/claude/proto/dl/pistol_9mm.glb')
S=0.0075
D=bpy.data.objects
# drop the second (exploded) copy
for o in list(D):
    if '_2' in o.name or o.name=='HIpistol_1': bpy.data.objects.remove(o, do_unlink=True)
keep={'base_HIpistol_0':'frame','slide_HIpistol_0':'slide','mag_HIpistol_0':'mag','bullet_HIpistol_0':'round','hammer_HIpistol_0':'hammer','trigger_HIpistol_0':'trigger'}
mw={n:D[n].matrix_world.copy() for n in keep}
for n,new in keep.items():
    o=D[n]; o.parent=None; o.matrix_world=Matrix.Scale(S,4)@mw[n]
for o in list(D):
    if o.type!='MESH': bpy.data.objects.remove(o, do_unlink=True)
for n,new in keep.items():
    o=D[n]; o.name=new; o.data.name=new
bpy.context.view_layer.update()
def apply_scale(o):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
for o in D: apply_scale(o)
# ---- split the barrel tube off the frame
fr=D['frame']; M=fr.matrix_world
bpy.ops.object.select_all(action='DESELECT'); fr.select_set(True); bpy.context.view_layer.objects.active=fr
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='DESELECT'); bpy.ops.object.mode_set(mode='OBJECT')
for p in fr.data.polygons:
    c=M@p.center
    p.select = (c.y < -9.0*S and abs(c.x)<0.9*S and 6.2*S<c.z<8.0*S)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.separate(type='SELECTED'); bpy.ops.object.mode_set(mode='OBJECT')
bar=[o for o in bpy.context.selected_objects if o!=fr][0]; bar.name='barrel'; bar.data.name='barrel'
steel=bpy.data.materials.new('steel'); steel.use_nodes=True
b=steel.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(0.30,0.31,0.33,1); b.inputs['Metallic'].default_value=1.0; b.inputs['Roughness'].default_value=0.38
def new_obj(name, bmsh, mat):
    me=bpy.data.meshes.new(name); bmsh.to_mesh(me); bmsh.free(); o=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(o); me.materials.append(mat)
    for p in me.polygons: p.use_smooth=True
    return o
# chamber block joined to barrel (gives it a readable breech end)
bmc=bmesh.new(); bmesh.ops.create_cube(bmc,size=1.0)
bmesh.ops.scale(bmc, vec=(1.5*S,4.6*S,1.75*S), verts=bmc.verts); bmesh.ops.translate(bmc, vec=(0,-6.9*S,7.0*S), verts=bmc.verts)
bmesh.ops.bevel(bmc, geom=bmc.edges[:], offset=0.18*S, segments=2, affect='EDGES')
ch=new_obj('chamber', bmc, steel)
for p in ch.data.polygons: p.use_smooth=False
# inner tube extension so the barrel reads as one long part
bmt=bmesh.new(); bmesh.ops.create_cone(bmt, segments=20, radius1=0.78*S, radius2=0.78*S, depth=1.0*S, cap_ends=True)
bmesh.ops.rotate(bmt, cent=(0,0,0), matrix=Matrix.Rotation(math.pi/2,3,'X'), verts=bmt.verts); bmesh.ops.translate(bmt, vec=(0,-9.1*S,7.08*S), verts=bmt.verts)
tb=new_obj('tubeext', bmt, steel)
bar.data.materials.append(steel)
bpy.ops.object.select_all(action='DESELECT'); ch.select_set(True); tb.select_set(True); bar.select_set(True); bpy.context.view_layer.objects.active=bar; bpy.ops.object.join()
# ---- recoil spring + guide rod (new asset)
bms=bmesh.new(); turns=15; L=9.6*S; R=0.46*S; r=0.075*S; segs=turns*14; ring=6
prev=None
for i in range(segs+1):
    t=i/segs; a=t*turns*2*math.pi; c=Vector((R*math.cos(a), -t*L, R*math.sin(a))); tan=Vector((-R*math.sin(a)*turns*2*math.pi, -L, R*math.cos(a)*turns*2*math.pi)).normalized()
    n1=Vector((math.cos(a),0,math.sin(a))); n2=tan.cross(n1).normalized()
    vs=[bms.verts.new(c+r*(math.cos(k/ring*2*math.pi)*n1+math.sin(k/ring*2*math.pi)*n2)) for k in range(ring)]
    if prev:
        for k in range(ring): bms.faces.new((prev[k],prev[(k+1)%ring],vs[(k+1)%ring],vs[k]))
    prev=vs
rod=bmesh.ops.create_cone(bms, segments=12, radius1=0.2*S, radius2=0.2*S, depth=10.4*S, cap_ends=True, matrix=Matrix.Translation((0,-4.8*S,0))@Matrix.Rotation(math.pi/2,4,'X'))
head=bmesh.ops.create_cone(bms, segments=16, radius1=0.62*S, radius2=0.62*S, depth=0.35*S, cap_ends=True, matrix=Matrix.Translation((0,0.25*S,0))@Matrix.Rotation(math.pi/2,4,'X'))
bmesh.ops.recalc_face_normals(bms, faces=bms.faces)
sp=new_obj('spring', bms, steel); sp.location=(0,-10.0*S,5.05*S)
# origins: barrel at its seated centre
bpy.ops.object.select_all(action='DESELECT'); bar.select_set(True); bpy.context.view_layer.objects.active=bar
bpy.context.scene.cursor.location=(0,-12.0*S,7.08*S); bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
# round stays a child of the magazine
rd=D['round']; mg=D['mag']; w=rd.matrix_world.copy(); rd.parent=mg; rd.matrix_world=w
# textures to 1024
for im in bpy.data.images:
    if im.size[0]>1024: im.scale(1024,1024)
for o in D: print(o.name, [round(x,4) for x in o.matrix_world.translation], [round(x,3) for x in o.matrix_world.to_euler()], len(o.data.polygons), [round(d,4) for d in o.dimensions])
bpy.ops.wm.save_as_mainfile(filepath='/home/claude/proto/assets/pistol_parts.blend')
bpy.ops.export_scene.gltf(filepath='/home/claude/proto/assets/pistol.glb', export_format='GLB', export_image_format='WEBP', export_image_quality=82, export_apply=False, export_yup=True, export_tangents=False)
