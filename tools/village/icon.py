# 앱 아이콘 그림
# 단어의숲 마을 그림. 블렌더(pip install bpy)로 빚는다.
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
def house(x,y,z,c,roof,s=1,r=0):
    # 공룡 알 집: 무늬 있는 알에 문과 창문, 꼭대기에 새잎
    H=1.42; ball((x,y,z+1.12*s),1.0*s,m(c,.4),(1,1,1.32))
    def on(a,h): 
        t=(h-1.12)/1.32; k=math.sqrt(max(0,1-t*t)); return x+math.sin(r+a)*k*s,y-math.cos(r+a)*k*s,z+h*s
    for a,h,q in((-.62,1.95,.26),(.55,2.1,.2),(.05,2.28,.15),(1.15,1.35,.24),(-1.25,1.2,.25),(.0,1.62,.12),(1.0,.55,.17),(-1.0,.5,.16)):
        p=on(a,h); n=Vector((p[0]-x,p[1]-y,(p[2]-z-1.12*s)/1.74)).normalized(); o=ball((p[0]-n.x*.02,p[1]-n.y*.02,p[2]-n.z*.02),q*s,m(roof,.45),(1,1,.18)); o.rotation_euler=n.to_track_quat('Z','Y').to_euler()
    dx,dy=math.sin(r),-math.cos(r)
    for R0,d,col in((.42,.78,'fff4d6'),(.34,.84,'8a5d3b')):
        cyl((x+dx*d*s,y+dy*d*s,z+.5*s),R0*s,.24*s,m(col),.03,rot=(math.pi/2,0,r)); box((x+dx*d*s,y+dy*d*s,z+.25*s),(R0*1.97*s,.225*s,.5*s),m(col),.03,(0,0,r))
    ball((x+dx*.98*s+math.cos(r)*.18*s,y+dy*.98*s+math.sin(r)*.18*s,z+.45*s),.05*s,m('ffd45c'))
    for k in(-1,1):
        a=k*.52; p=on(a,1.34); q=r+a
        cyl((x+math.sin(q)*.93*s,y-math.cos(q)*.93*s,p[2]),.2*s,.16*s,m('fff4d6'),.03,rot=(math.pi/2,0,q)); cyl((x+math.sin(q)*.96*s,y-math.cos(q)*.96*s,p[2]),.14*s,.17*s,m('ffdf80',.4,1.3),.02,rot=(math.pi/2,0,q))
    for k in range(3):
        a=k*2.1+.4; o=ball((x+.2*s*math.cos(a),y+.2*s*math.sin(a),z+2.6*s),.27*s,m('5cba5f',.5),(1,.5,.2)); o.rotation_euler=(0,-.5,a)
def tree(x,y,z,s,c,fruit=None):
    cyl((x,y,z+.35*s),.12*s,.8*s,m('8a5d3b'),.02)
    for dx,dy,dz,r in((0,0,1.05,.55),(-.32,.05,.85,.4),(.33,-.05,.88,.42),(.05,-.2,.8,.4)): ball((x+dx*s,y+dy*s,z+dz*s),r*s,m(c,.7))
    if fruit:
        for dx,dy,dz in((-.3,-.42,.95),(.25,-.5,1.1),(.0,-.55,.72),(.5,-.32,.8)): ball((x+dx*s,y+dy*s,z+dz*s),.09*s,m(fruit,.3))
import os
blob((0,1.2,0),7,4.2,1.2,m('8fcf6a'),.03,2); blob((1.2,3.4,.5),5,2.2,.7,m('9fda78'),.05,4)
house(0,0,0,'fff1d6','ff8a65',1.25,0)
tree(-2.1,1.6,0,1.9,'4fae58','ffcf4a'); tree(2.2,1.9,.2,2.0,'3f9d55','ff7d6e')
# 빛, 카메라
def light(t,p,e,s,c=(1,1,1)): bpy.ops.object.light_add(type=t,location=p); o=C.object; o.data.energy=e; o.data.color=c; (setattr(o.data,'size',s) if t=='AREA' else setattr(o.data,'angle',s)); o.rotation_euler=(Vector((0,0,0))-Vector(p)).to_track_quat('-Z','Y').to_euler()
light('SUN',(-5,-6,10),3.3,.25,(1,.95,.86)); light('AREA',(8,-6,9),500,9,(.85,.92,1))
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.75,.87,1,1); w.node_tree.nodes['Background'].inputs[1].default_value=.65
bpy.ops.object.camera_add(location=(0,-15,14.5)); cam=C.object; cam.data.type='ORTHO'; cam.data.ortho_scale=13.4; cam.rotation_euler=(Vector((0,.15,.5))-cam.location).to_track_quat('-Z','Y').to_euler(); sc.camera=cam


cam.location=(0,-16,7.4); cam.rotation_euler=(Vector((0,0,1.72))-cam.location).to_track_quat('-Z','Y').to_euler(); cam.data.ortho_scale=5.6
sc.render.engine='CYCLES'; sc.cycles.samples=48; sc.cycles.use_denoising=True; sc.render.film_transparent=True; sc.render.resolution_x=sc.render.resolution_y=640; sc.view_settings.view_transform='Standard'
sc.render.filepath=os.path.dirname(os.path.abspath(sys.argv[0]))+'/out/icon/icon.png'; bpy.ops.render.render(write_still=True)
