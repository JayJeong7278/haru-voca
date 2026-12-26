# 단어 숲의 나무. 옆에서 본 모습이라 줄기가 보인다. python wood.py → out/wood/*.png → pack.py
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


import os; D=os.path.dirname(os.path.abspath(sys.argv[0]))+'/out/wood/'; os.makedirs(D,exist_ok=True)
cam.location=(0,-15,5.2); cam.rotation_euler=(Vector((0,0,.78))-cam.location).to_track_quat('-Z','Y').to_euler(); cam.data.ortho_scale=1.9
sc.render.engine='CYCLES'; sc.cycles.samples=48; sc.cycles.use_denoising=True; sc.render.film_transparent=True; sc.render.resolution_x=sc.render.resolution_y=320; sc.view_settings.view_transform='Standard'
def bush(c,fruit=None,k=1):
    cyl((0,0,.32),.12,.75,m('8a5d3b'),.02); cone((0,0,.06),.2,.11,.2,m('8a5d3b'),.02)
    for dx,dy,dz,r in((0,.05,1.1,.5),(-.36,0,.86,.37),(.37,-.03,.9,.38),(.02,-.2,.8,.36),(-.17,-.1,1.28,.3),(.22,0,1.27,.29)): ball((dx,dy,dz),r*k,m(c,.7))
    for dx,dz in((-.36,.9),(.3,1.08),(-.02,.74),(.5,.8),(-.1,1.2)) if fruit else (): ball((dx,-.46 if abs(dx)<.4 else -.32,dz),.085,m(fruit,.3))
def young(): cyl((0,0,.3),.09,.7,m('8a5d3b'),.02); ball((0,0,.92),.44,m('6cc862',.7),(1,1,1.08)); ball((-.25,-.1,.72),.26,m('6cc862',.7)); ball((.26,-.08,.76),.25,m('6cc862',.7))
def bare(): 
    bush('d8a24c',None,.93)
    for x,z in((-.62,.05),(.45,.04),(.7,.12)): ball((x,-.25,z),.09,m('c98a35',.6),(1.3,1,.35))
def bud(c='6fd06a',s='5cba5f'): 
    ball((0,0,.12),.46,m('9a6b45'),(1,1,.42)); cyl((0,0,.48),.05,.6,m(s),.01)
    for k in(-1,1): o=ball((k*.24,0,.8),.27,m(c),(1.1,.6,.42)); o.rotation_euler=(0,-k*.45,0)
def shy(): 
    ball((0,0,.12),.46,m('9a6b45'),(1,1,.42)); cyl((0,0,.4),.045,.45,m('b9a05a'),.01)
    for k in(-1,1): o=ball((k*.22,0,.5),.25,m('d3b15c'),(1.1,.6,.36)); o.rotation_euler=(0,k*.65,0)
for n,f in dict(bud=bud,young=young,big0=lambda:bush('4fae58','ffcf4a'),big1=lambda:bush('3f9d55','ff7d6e'),dry=bare,drybud=shy).items():
    f(); sc.render.filepath=D+n+'.png'; bpy.ops.render.render(write_still=True)
    for o in list(bpy.data.objects):
        if o.type=='MESH': bpy.data.objects.remove(o,do_unlink=True)
