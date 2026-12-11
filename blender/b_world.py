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

# =====================================================================  ROOM (baked)
RX, RY, RH = 3.3, 3.7, 3.0
conc=bpy.data.materials.new('concrete'); conc.use_nodes=True; nt=conc.node_tree; bs=nt.nodes['Principled BSDF']
tc=nt.nodes.new('ShaderNodeTexCoord'); n1=nt.nodes.new('ShaderNodeTexNoise'); n1.inputs['Scale'].default_value=1.3; n1.inputs['Detail'].default_value=9; n1.inputs['Roughness'].default_value=0.62
n2=nt.nodes.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value=22; n2.inputs['Detail'].default_value=5
mp=nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(1,1,0.18)   # vertical streaks
n3=nt.nodes.new('ShaderNodeTexNoise'); n3.inputs['Scale'].default_value=5; n3.inputs['Detail'].default_value=6
ramp=nt.nodes.new('ShaderNodeValToRGB'); ramp.color_ramp.elements[0].position=0.30; ramp.color_ramp.elements[0].color=(0.035,0.045,0.047,1); ramp.color_ramp.elements[1].position=0.75; ramp.color_ramp.elements[1].color=(0.17,0.185,0.18,1)
mix=nt.nodes.new('ShaderNodeMixRGB'); mix.blend_type='MULTIPLY'; mix.inputs['Fac'].default_value=0.75
ramp2=nt.nodes.new('ShaderNodeValToRGB'); ramp2.color_ramp.elements[0].position=0.35; ramp2.color_ramp.elements[0].color=(0.45,0.45,0.45,1); ramp2.color_ramp.elements[1].position=0.7
bump=nt.nodes.new('ShaderNodeBump'); bump.inputs['Strength'].default_value=0.35; bump.inputs['Distance'].default_value=0.02
L=nt.links.new
L(tc.outputs['Object'], n1.inputs['Vector']); L(tc.outputs['Object'], n2.inputs['Vector']); L(tc.outputs['Object'], mp.inputs['Vector']); L(mp.outputs['Vector'], n3.inputs['Vector'])
L(n1.outputs['Fac'], ramp.inputs['Fac']); L(n3.outputs['Fac'], ramp2.inputs['Fac']); L(ramp.outputs['Color'], mix.inputs['Color1']); L(ramp2.outputs['Color'], mix.inputs['Color2'])
L(mix.outputs['Color'], bs.inputs['Base Color']); L(n2.outputs['Fac'], bump.inputs['Height']); L(bump.outputs['Normal'], bs.inputs['Normal']); bs.inputs['Roughness'].default_value=0.88
b=B()
t=0.2
b.box((2*RX+2*t,2*RY+2*t,t),(0,0,-t/2))                      # floor
b.box((2*RX+2*t,2*RY+2*t,t),(0,0,RH+t/2))                    # ceiling
b.box((t,2*RY,RH),(-RX-t/2,0,RH/2)); b.box((t,2*RY,RH),(RX+t/2,0,RH/2))
b.box((2*RX,t,RH),(0,-RY-t/2,RH/2)); b.box((2*RX,t,RH),(0,RY+t/2,RH/2))
for sy in (-1,1):                                              # pilasters on the walls each player faces
    for x in (-2.35,-0.95,0.95,2.35): b.box((0.42,0.26,RH),(x,sy*(RY-0.13),RH/2),bevel=0.015,seg=1)
    for x in (-1.65,0,1.65): b.box((0.9,0.03,2.2),(x,sy*(RY-0.015),1.25),bevel=0.006,seg=1)   # formwork panels
    b.cyl(0.035,0.035,2*RX,(0,sy*(RY-0.33),2.42),(0,math.pi/2,0),12); b.cyl(0.022,0.022,2*RX,(0,sy*(RY-0.33),2.30),(0,math.pi/2,0),10)
    b.cyl(0.03,0.03,RH,(sy*2.72,sy*(RY-0.31),RH/2),(0,0,0),10)
for sx in (-1,1):
    for y in (-2.2,0,2.2): b.box((0.26,0.5,RH),(sx*(RX-0.13),y,RH/2),bevel=0.015,seg=1)
for y in (-1.5,1.5): b.box((2*RX,0.3,0.32),(0,y,RH-0.16),bevel=0.01,seg=1)   # ceiling beams
room=b.obj('room',conc,smooth=False)
# chairs + lamp (own materials, baked into the same atlas)
dark=mat('darkmetal',(0.02,0.022,0.022),0.5,0.9)
b=B()
for sy in (-1,1):
    y0=sy*0.86
    b.box((0.44,0.42,0.03),(0,y0,0.45),bevel=0.008,seg=1)
    b.box((0.44,0.03,0.42),(0,y0+sy*0.215,0.74),rot=(sy*-0.14,0,0),bevel=0.008,seg=1)
    for sx in (-1,1):
        for dy in (-0.19,0.19): b.cyl(0.014,0.014,0.45,(sx*0.2,y0+dy,0.225),(0,0,0),8)
    for sx in (-1,1): b.cyl(0.014,0.014,0.56,(sx*0.2,y0+sy*0.2,0.71),(sy*-0.14,0,0),8)
chairs=b.obj('chairs',dark,smooth=False)
LZ=1.52   # shade rim height above floor
shade_out=mat('shade',(0.03,0.035,0.03),0.45,0.8)
b=B(); b.cyl(0.24,0.07,0.15,(0,0,LZ+0.075),(0,0,0),40,False); b.cyl(0.07,0.045,0.07,(0,0,LZ+0.185),(0,0,0),24,True); b.cyl(0.006,0.006,RH-LZ-0.2,(0,0,(RH+LZ+0.2)/2),(0,0,0),6)
shade=b.obj('shade',shade_out,smooth=True)
sm=shade.modifiers.new('sol','SOLIDIFY'); sm.thickness=0.004
bulbm=mat('bulb',(1,0.9,0.7),0.4,0,(1,0.78,0.5),60)
b=B(); b.sph((0.036,0.036,0.045),(0,0,LZ+0.07)); bulb=b.obj('bulb',bulbm)
innerm=mat('shadeinner',(0.75,0.7,0.6),0.6,0)
b=B(); b.cyl(0.236,0.066,0.148,(0,0,LZ+0.075),(0,0,0),40,False); inner=b.obj('shadeinner',innerm)
for f in inner.data.polygons: f.flip() if hasattr(f,'flip') else None
# table proxy for shadows in the bake
steelp=mat('steelproxy',(0.25,0.25,0.25),0.4,0.9)
TW,TD,TH=1.64,1.14,0.75
def table_mesh():
    b=B(); b.box((TW,TD,0.035),(0,0,TH-0.0175),bevel=0.004,seg=1); b.box((TW-0.06,TD-0.06,0.05),(0,0,TH-0.06))
    for sx in (-1,1):
        for sy in (-1,1): b.box((0.05,0.05,TH-0.06),(sx*(TW/2-0.07),sy*(TD/2-0.07),(TH-0.06)/2))
    for sy in (-1,1): b.box((TW-0.14,0.03,0.03),(0,sy*(TD/2-0.07),0.16))
    return b
table=table_mesh().obj('table',steelp,smooth=False)
# lights
ld=bpy.data.lights.new('lamp','POINT'); ld.energy=260; ld.color=(1.0,0.80,0.56); ld.shadow_soft_size=0.04
lo=bpy.data.objects.new('lamp',ld); col.objects.link(lo); lo.location=(0,0,LZ+0.06)
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; bg=w.node_tree.nodes['Background']; bg.inputs[0].default_value=(0.010,0.020,0.024,1); bg.inputs[1].default_value=1.0
# join room pieces and bake
bpy.context.view_layer.update()
for o in (shade,):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o; bpy.ops.object.modifier_apply(modifier='sol')
bpy.ops.object.select_all(action='DESELECT')
for o in (room,chairs,shade,bulb,inner): o.select_set(True)
bpy.context.view_layer.objects.active=room; bpy.ops.object.join()
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.004); bpy.ops.object.mode_set(mode='OBJECT')
img=bpy.data.images.new('roombake',2048,2048,alpha=False,float_buffer=True)
for m in room.data.materials:
    n=m.node_tree.nodes.new('ShaderNodeTexImage'); n.image=img; m.node_tree.nodes.active=n
sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=40; sc.cycles.max_bounces=3; sc.cycles.use_denoising=False
sc.render.bake.margin=6; sc.cycles.bake_type='COMBINED'
import time; t0=time.time()
bpy.ops.object.bake(type='COMBINED')
print('room bake s', time.time()-t0)
img.filepath_raw='/home/claude/proto/assets/roombake.exr'; img.file_format='OPEN_EXR'; img.save()
# strip materials -> export room geometry with uv only
bpy.ops.wm.save_as_mainfile(filepath='/home/claude/proto/assets/world.blend')
room.data.materials.clear(); room.data.materials.append(mat('roommat',(1,1,1)))
def export(objs, path):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True, export_apply=True, export_materials='EXPORT', export_tangents=False)
export([room],'/home/claude/proto/assets/room.glb')
# =====================================================================  TABLE + MAT (lit in real time)
bpy.data.objects.remove(table, do_unlink=True)
tb=table_mesh().obj('table',mat('steel',(0.3,0.3,0.3),0.4,1.0),smooth=False)
uv=tb.data.uv_layers.new(name='UVMap')
for poly in tb.data.polygons:
    for li in poly.loop_indices:
        v=tb.data.vertices[tb.data.loops[li].vertex_index].co
        if abs(poly.normal.z)>0.5: uv.data[li].uv=(v.x/TW+0.5, v.y/TD+0.5)
        elif abs(poly.normal.x)>0.5: uv.data[li].uv=(v.y/TW+0.5, v.z/TD)
        else: uv.data[li].uv=(v.x/TW+0.5, v.z/TD)
MW,MD=0.66,0.38
b=B(); h=0.005
b.box((MW,MD,h),(0,0,h/2),bevel=0.0015,seg=1)
rw,rh=0.006,0.0035
def ridge(x0,y0,x1,y1):
    b.box((abs(x1-x0)+rw,abs(y1-y0)+rw,rh),((x0+x1)/2,(y0+y1)/2,h+rh/2),bevel=0.001,seg=1)
ex,ey=MW/2-0.006,MD/2-0.006
for (x0,y0,x1,y1) in [(-ex,-ey,ex,-ey),(-ex,ey,ex,ey),(-ex,-ey,-ex,ey),(ex,-ey,ex,ey),            # outer lip
                      (-ex+0.085,-ey+0.012,-ex+0.085,ey-0.065),(ex-0.085,-ey+0.012,ex-0.085,ey-0.065),   # side pockets
                      (-ex+0.012,ey-0.055,ex-0.012,ey-0.055),(-0.11,ey-0.055,-0.11,ey-0.012),(0.11,ey-0.055,0.11,ey-0.012)]: ridge(x0,y0,x1,y1)
matm=mat('rubber',(0.022,0.021,0.019),0.82,0.0)
mt=b.obj('mat',matm,smooth=False)
export([tb,mt],'/home/claude/proto/assets/table.glb')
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
        dz=(0.018+zz)/0.128; rr=math.sqrt(max(0,1-dz*dz))*1.012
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
    for k in range(4):
        yy=-0.030+k*0.020; base=Vector((0,yy,-0.108)); ln=(0.036,0.042,0.040,0.031)[k]
        p1=base+Vector((px*0.004,0,-ln)); p2=p1+Vector((px*0.012,0,-ln*0.72)); p3=p2+Vector((px*0.014,0,-ln*0.5))
        b.capsule(0.0098,base,p1,8); b.capsule(0.0092,p1,p2,8); b.capsule(0.0086,p2,p3,8)
    t0=Vector((px*0.004,0.040,-0.045)); t1=t0+Vector((px*0.014,0.026,-0.030)); t2=t1+Vector((px*0.012,0.006,-0.030))
    b.capsule(0.012,t0,t1,8); b.capsule(0.0105,t1,t2,8)
    hd=b.obj('hand_'+side,body); hd.location=fa.location+Vector((0,0,-FA))
    return [ua,ej,fa,hd]
arms=arm('R',1)+arm('L',-1)
for o in [lower,torso,head]+arms: smooth_by_angle(o,60)
print('SHOULDERS',[tuple(round(c,4) for c in s) for s in SH],'HIP',tuple(HIP),'NECK',tuple(round(c,4) for c in NECK),'HC',tuple(round(c,4) for c in HC))
export([lower,torso,tj,head,visor]+arms,'/home/claude/proto/assets/avatar.glb')
bpy.ops.wm.save_as_mainfile(filepath='/home/claude/proto/assets/world_final.blend')
