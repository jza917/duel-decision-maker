import bpy, bmesh, math, random
from mathutils import Vector, Matrix, Euler
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene; col=sc.collection
def mat(name, color, rough=0.6, metal=0.0, emit=None, es=0):
    m=bpy.data.materials.new(name); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=(*color,1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    if emit: b.inputs['Emission Color'].default_value=(*emit,1); b.inputs['Emission Strength'].default_value=es
    return m
class B:
    def __init__(s): s.bm=bmesh.new()
    def box(s, size, loc, rot=(0,0,0), bevel=0.0, seg=2):
        r=bmesh.ops.create_cube(s.bm,size=1.0); vs=r['verts']
        bmesh.ops.scale(s.bm, vec=size, verts=vs)
        if bevel>0:
            es=list({e for v in vs for e in v.link_edges}); rb=bmesh.ops.bevel(s.bm, geom=es, offset=bevel, segments=seg, affect='EDGES'); vs=list({v for f in rb['faces'] for v in f.verts}|set(v for v in vs if v.is_valid))
        vs=[v for v in vs if v.is_valid]
        bmesh.ops.rotate(s.bm, cent=(0,0,0), matrix=Euler(rot).to_matrix(), verts=vs); bmesh.ops.translate(s.bm, vec=loc, verts=vs); return vs
    def cyl(s, r1, r2, depth, loc, rot=(0,0,0), seg=24, caps=True):
        r=bmesh.ops.create_cone(s.bm, segments=seg, radius1=r1, radius2=r2, depth=depth, cap_ends=caps, cap_tris=False); vs=r['verts']
        bmesh.ops.rotate(s.bm, cent=(0,0,0), matrix=Euler(rot).to_matrix(), verts=vs); bmesh.ops.translate(s.bm, vec=loc, verts=vs); return vs
    def sph(s, scale, loc, rot=(0,0,0), u=24, v=14):
        r=bmesh.ops.create_uvsphere(s.bm, u_segments=u, v_segments=v, radius=1.0); vs=r['verts']
        bmesh.ops.scale(s.bm, vec=scale, verts=vs); bmesh.ops.rotate(s.bm, cent=(0,0,0), matrix=Euler(rot).to_matrix(), verts=vs); bmesh.ops.translate(s.bm, vec=loc, verts=vs); return vs
    def capsule(s, r, a, b, seg=14):
        a=Vector(a); b=Vector(b); d=b-a; L=d.length; q=Vector((0,0,1)).rotation_difference(d.normalized()).to_euler()
        s.cyl(r,r,L,(a+b)/2,q,seg,False); s.sph((r,r,r),a,q,seg,8); s.sph((r,r,r),b,q,seg,8)
    def obj(s, name, material, smooth=True, origin=None, autosmooth=None):
        bmesh.ops.recalc_face_normals(s.bm, faces=s.bm.faces)
        me=bpy.data.meshes.new(name); s.bm.to_mesh(me); s.bm.free(); o=bpy.data.objects.new(name,me); col.objects.link(o); me.materials.append(material)
        for p in me.polygons: p.use_smooth=smooth
        if origin is not None:
            o.data.transform(Matrix.Translation(-Vector(origin))); o.location=origin
        return o
def smooth_by_angle(o, ang=40):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o
    try: bpy.ops.object.shade_auto_smooth(angle=math.radians(ang))
    except Exception as e: print('autosmooth', e)

def export(objs, path):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True, export_apply=True, export_materials='EXPORT', export_tangents=False)
# =====================================================================  MANNEQUIN (segments, facing +Y, seated at y=-0.80)
body=mat('mannequin',(0.42,0.42,0.40),0.5,0.0); joint=mat('joint',(0.06,0.06,0.06),0.45,0.3); vis=mat('visor',(0.02,0.02,0.02),0.3,0,(1,1,1),4)
HIP=Vector((0,-0.80,0.52)); lean=math.radians(21)
up=Vector((0,math.sin(lean),math.cos(lean)))    # torso axis (leaning toward +Y)
def P(d, f=0, x=0): return HIP+up*d+Vector((0,math.cos(lean),-math.sin(lean)))*f+Vector((x,0,0))
# lower body (static)
b=B(); b.sph((0.165,0.125,0.10),HIP+Vector((0,0,-0.02)))
for sx in (-1,1):
    b.capsule(0.068,(sx*0.095,-0.78,0.50),(sx*0.11,-0.40,0.50)); b.sph((0.058,0.058,0.058),(sx*0.11,-0.39,0.50))
    b.capsule(0.05,(sx*0.11,-0.39,0.46),(sx*0.11,-0.36,0.11)); b.box((0.085,0.23,0.06),(sx*0.11,-0.30,0.03),bevel=0.02)
lower=b.obj('lower',body)
# torso (origin at hips)
b=B()
b.sph((0.150,0.105,0.15),P(0.14,0.0)); b.sph((0.185,0.118,0.17),P(0.36,0.01)); b.sph((0.205,0.105,0.075),P(0.475,0.0))
for sx in (-1,1): b.sph((0.085,0.05,0.07),P(0.40,0.085,sx*0.085))      # chest plates
b.cyl(0.052,0.046,0.09,P(0.565,0.005),(-lean,0,0),18)
torso=b.obj('torso',body,origin=HIP)
b=B(); b.sph((0.13,0.10,0.03),P(0.235,0.0)); b.cyl(0.058,0.058,0.03,P(0.535,0.005),(-lean,0,0),18)
for sx in (-1,1): b.sph((0.062,0.062,0.062),P(0.47,0.0,sx*0.215))
tj=b.obj('torso_joint',joint,origin=HIP)
SH=[P(0.47,0.0,sx*0.215) for sx in (1,-1)]
# head (origin at neck top), faces +Y, tilted slightly down
NECK=P(0.60,0.01); HC=NECK+Vector((0,0.012,0.115))
b=B(); vs=b.sph((0.092,0.108,0.128),HC,u=32,v=20)
for v in vs:                                   # narrow the jaw, flatten the face a touch
    dz=(v.co.z-HC.z)/0.128
    if dz<0: v.co.x=HC.x+(v.co.x-HC.x)*(1+0.22*dz); v.co.y=HC.y+(v.co.y-HC.y)*(1+0.12*dz)
head=b.obj('head',body,origin=NECK)
b=B()                                          # visor strip: band on the front of the head
bm=b.bm; rings=[]
for i in range(15):
    a=math.radians(-62+124*i/14); row=[]
    for zz in (-0.012,0.012):
        dz=(0.018+zz)/0.128; rr=math.sqrt(max(0,1-dz*dz))*1.03
        row.append(bm.verts.new((HC.x+0.092*rr*math.sin(a), HC.y+0.108*rr*math.cos(a), HC.z+0.018+zz)))
    rings.append(row)
for i in range(14): bm.faces.new((rings[i][0],rings[i+1][0],rings[i+1][1],rings[i][1]))
visor=b.obj('visor',vis,origin=NECK)
# arms: origin at the joint, limb hangs along -Z
UA,FA=0.30,0.275
def arm(side, sx):
    b=B(); b.capsule(0.047,(0,0,-0.03),(0,0,-UA+0.04)); b.sph((0.052,0.052,0.045),(0,0,-0.01))
    ua=b.obj('uarm_'+side,body); ua.location=SH[0 if sx>0 else 1]
    b=B(); b.sph((0.05,0.05,0.05),(0,0,0)); ej=b.obj('elbow_'+side,joint); ej.location=ua.location+Vector((0,0,-UA))
    b=B(); b.capsule(0.043,(0,0,-0.03),(0,0,-FA*0.5)); b.capsule(0.036,(0,0,-FA*0.5),(0,0,-FA+0.035)); b.sph((0.036,0.036,0.036),(0,0,-FA))
    fa=b.obj('farm_'+side,body); fa.location=ej.location
    # hand: fingers along -Z, palm faces -X for the right hand (toward the body), thumb toward +Y
    b=B(); px=-sx
    b.box((0.03,0.082,0.095),(0,0,-0.062),bevel=0.011)
    def dr(deg): a=math.radians(deg); return Vector((px*math.sin(a),0,-math.cos(a)))
    for k in range(4):
        yy=-0.030+k*0.020; base=Vector((0,yy,-0.108)); ln=(0.034,0.040,0.038,0.030)[k]; c=(1.0,1.0,1.06,1.15)[k]
        p1=base+dr(22*c)*ln; p2=p1+dr(68*c)*ln*0.72; p3=p2+dr(112*c)*ln*0.55
        b.capsule(0.0098,base,p1,8); b.capsule(0.0092,p1,p2,8); b.capsule(0.0086,p2,p3,8)
    t0=Vector((px*0.004,0.040,-0.045)); t1=t0+Vector((px*0.020,0.022,-0.026)); t2=t1+Vector((px*0.024,-0.004,-0.022))
    b.capsule(0.012,t0,t1,8); b.capsule(0.0105,t1,t2,8)
    hd=b.obj('hand_'+side,body); hd.location=fa.location+Vector((0,0,-FA))
    return [ua,ej,fa,hd]
arms=arm('R',1)+arm('L',-1)
for o in [lower,torso,head]+arms: smooth_by_angle(o,60)
print('SHOULDERS',[tuple(round(c,4) for c in s) for s in SH],'HIP',tuple(HIP),'NECK',tuple(round(c,4) for c in NECK),'HC',tuple(round(c,4) for c in HC))
export([lower,torso,tj,head,visor]+arms,'/home/claude/proto/assets/avatar.glb')
bpy.ops.wm.save_as_mainfile(filepath='/home/claude/proto/assets/avatar.blend')
