# 공룡알 세 가지. python egg.py → out/egg/*.png → pack.py
import bpy,math,random,json,sys
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view as W2C
bpy.ops.wm.read_factory_settings(use_empty=True); C=bpy.context; sc=C.scene; random.seed(7)
def hx(h): 
    c=[int(h[i:i+2],16)/255 for i in (0,2,4)]; return tuple(((x+.055)/1.055)**2.4 if x>.04 else x/12.92 for x in c)+(1,)
M={}
def m(h,rough=.6,emit=0):
    k=(h,rough,emit)
    if k in M: return M[k]
    a=bpy.data.materials.new(h); a.use_nodes=True; b=a.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=hx(h); b.inputs['Roughness'].default_value=rough
    if emit: b.inputs['Emission Color'].default_value=hx(h); b.inputs['Emission Strength'].default_value=emit
    M[k]=a; return a
def fin(mt,bev=0,sm=True,s=None):
    o=C.object; o.data.materials.append(mt)
    if s: o.scale=s
    if bev: x=o.modifiers.new('b','BEVEL'); x.width=bev; x.segments=4
    if sm: bpy.ops.object.shade_smooth()
    return o
def ball(p,r,mt,s=None): bpy.ops.mesh.primitive_uv_sphere_add(segments=40,ring_count=24,radius=r,location=p); return fin(mt,s=s)
def cyl(p,r,h,mt,bev=.04,v=48,rot=(0,0,0)): bpy.ops.mesh.primitive_cylinder_add(vertices=v,radius=r,depth=h,location=p,rotation=rot); return fin(mt,bev,False)
def cone(p,r,r2,h,mt,bev=.05,v=48,rot=(0,0,0)): bpy.ops.mesh.primitive_cone_add(vertices=v,radius1=r,radius2=r2,depth=h,location=p,rotation=rot); return fin(mt,bev,v>12)
def box(p,s,mt,bev=.04,rot=(0,0,0)): bpy.ops.mesh.primitive_cube_add(size=1,location=p,rotation=rot); o=fin(mt,0,False,s); bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); x=o.modifiers.new('b','BEVEL'); x.width=bev; x.segments=3; return o
def blob(p,rx,ry,h,mt,wob=.06,seed=0,top=True):
    n=96; v=[]; rnd=random.Random(seed); ph=[rnd.random()*6 for _ in range(3)]
    f=lambda a:1+wob*math.sin(3*a+ph[0])+wob*.6*math.sin(5*a+ph[1])
    for z in (0,-h):
        for i in range(n): a=2*math.pi*i/n; k=f(a)*(1 if z==0 else .93); v.append((p[0]+rx*k*math.cos(a),p[1]+ry*k*math.sin(a),p[2]+z))
    F=[tuple(range(n)),tuple(range(2*n-1,n-1,-1))]+[(i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n)]
    d=bpy.data.meshes.new('b'); d.from_pydata(v,[],F); o=bpy.data.objects.new('b',d); sc.collection.objects.link(o); d.materials.append(mt); x=o.modifiers.new('b','BEVEL'); x.width=min(.12,h*.45); x.segments=5; x.limit_method='ANGLE'; return o
def tree(x,y,z,s,c,fruit=None):
    cyl((x,y,z+.35*s),.12*s,.8*s,m('8a5d3b'),.02)
    for dx,dy,dz,r in((0,0,1.05,.55),(-.32,.05,.85,.4),(.33,-.05,.88,.42),(.05,-.2,.8,.4)): ball((x+dx*s,y+dy*s,z+dz*s),r*s,m(c,.7))
    if fruit:
        for dx,dy,dz in((-.3,-.42,.95),(.25,-.5,1.1),(.0,-.55,.72),(.5,-.32,.8)): ball((x+dx*s,y+dy*s,z+dz*s),.09*s,m(fruit,.3))
# 빛, 카메라
def light(t,p,e,s,c=(1,1,1)): bpy.ops.object.light_add(type=t,location=p); o=C.object; o.data.energy=e; o.data.color=c; (setattr(o.data,'size',s) if t=='AREA' else setattr(o.data,'angle',s)); o.rotation_euler=(Vector((0,0,0))-Vector(p)).to_track_quat('-Z','Y').to_euler()
light('SUN',(-5,-6,10),3.3,.25,(1,.95,.86)); light('AREA',(8,-6,9),500,9,(.85,.92,1))
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.75,.87,1,1); w.node_tree.nodes['Background'].inputs[1].default_value=.65
bpy.ops.object.camera_add(location=(0,-15,14.5)); cam=C.object; cam.data.type='ORTHO'; cam.data.ortho_scale=13.4; cam.rotation_euler=(Vector((0,.15,.5))-cam.location).to_track_quat('-Z','Y').to_euler(); sc.camera=cam


import os; D=os.path.dirname(os.path.abspath(sys.argv[0]))+'/out/egg/'; os.makedirs(D,exist_ok=True)
cam.location=(0,-15,2.4); cam.rotation_euler=(Vector((0,0,0))-cam.location).to_track_quat('-Z','Y').to_euler(); cam.data.ortho_scale=2.8
sc.render.engine='CYCLES'; sc.cycles.samples=64; sc.cycles.use_denoising=True; sc.render.film_transparent=True; sc.render.resolution_x=360; sc.render.resolution_y=440; sc.view_settings.view_transform='Standard'
H=1.32; wide=lambda t: 1-.17*t-.05*t*t # 위로 갈수록 좁아지는 알 모양. t는 -1(바닥)~1(꼭대기)
def egg(base,spot):
    o=ball((0,0,0),1,m(base,.38))
    for q in o.data.vertices: k=wide(q.co.z); q.co=(q.co.x*k,q.co.y*k,q.co.z*H)
    for a,t,r in((-.62,.5,.25),(.42,.68,.17),(.62,.12,.27),(-.12,.1,.15),(-.75,-.28,.21),(.02,-.42,.25),(.85,-.45,.17),(-.35,-.78,.16),(-.1,.88,.13),(1.35,.4,.2),(-1.35,.1,.2)):
        r0=math.sqrt(1-t*t)*wide(t); p=Vector((math.sin(a)*r0,-math.cos(a)*r0,t*H)); n=Vector((p.x,p.y,p.z/H/H+.17*r0*.6)).normalized(); s=ball(p-n*.03,r,m(spot,.42),(1,1,.24)); s.rotation_euler=n.to_track_quat('Z','Y').to_euler()
for n,c in dict(warm=('ffe6c4','f2643c'),cool=('e6f4ff','4b93e0'),earth=('f6efcf','7dab4e')).items():
    egg(*c); sc.render.filepath=D+n+'.png'; bpy.ops.render.render(write_still=True)
    for o in list(bpy.data.objects):
        if o.type=='MESH': bpy.data.objects.remove(o,do_unlink=True)
