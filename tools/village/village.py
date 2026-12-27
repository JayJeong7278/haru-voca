# 단어의숲 마을 그림. 블렌더(pip install bpy)로 빚는다.
import bpy,math,random,json,sys
from mathutils import Vector,Matrix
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
def land():
    # 땅
    blob((0,0,-.45),5.3,6.2,1.0,m('b98a5e'),.05,1); blob((0,0,0),5.45,6.35,.5,m('8fcf6a'),.05,1); blob((.4,2.9,.55),3.9,2.7,.6,m('9fda78'),.07,4)
    # 길
    for i in range(34):
        t=i/33; x=-.3+1.5*math.sin(t*5.2); y=-5.6+t*8.0; z=.02 if y<.35 else .57
        if abs(y-.35)<.35: continue
        cyl((x+random.uniform(-.1,.1),y,z+.0),random.uniform(.17,.24),.09+.002*i,m(random.choice(['f0dcb0','e6cf9f'])),.03)
    for i in range(3): box((1.05,.72-.3*i,.44-.17*i),(1.1,.36,.2),m('e3c793'),.05)
    # 연못과 다리
    blob((-3.2,-1.6,.03),1.65,1.25,.06,m('f3e3ba'),.08,9); blob((-3.2,-1.6,.055),1.45,1.05,.06,m('58c7e8',.08),.08,9)
    for a in (.5,2.4,4.2): ball((-3.2+1.5*math.cos(a),-1.6+1.15*math.sin(a),.08),.2,m('b9bec7'),(1.2,1,.7))
    for x,y in((-3.6,-1.9),(-2.7,-1.35)): cyl((x,y,.08),.24,.03,m('4fae58'),.01); ball((x+.05,y,.14),.09,m('ff9db5'))
    # 모닥불 (연속 학습)
    for k in range(9): a=k*2*math.pi/9; ball((.15+.62*math.cos(a),-2.3+.62*math.sin(a),.1),.19,m('a9afb9'),(1,1,.8))
    for k in range(3): cyl((.15,-2.3,.2),.09,.95,m('7a5236'),.03,rot=(math.pi/2,0,k*math.pi/3))
    # 통나무 의자
    for x,y,r in((1.5,-3.0,.9),(-1.2,-3.0,-.9)): cyl((x,y,.17),.19,1.0,m('a87449'),.05,rot=(math.pi/2,0,r))
    # 새싹 밭 (새 단어)
    box((-2.2,-4.35,.03),(2.3,1.35,.12),m('9a6b45'),.06)
    for i in range(4):
        for j in range(2):
            x,y=-3.0+i*.53,-4.65+j*.6; cyl((x,y,.2),.03,.25,m('5cba5f'),.005); 
            for k in(-1,1): ball((x+k*.1,y,.34),.11,m('6fd06a'),(1.1,.6,.45))
    # 표지판, 꽃, 울타리
    cyl((2.5,-4.35,.45),.07,.95,m('8a5d3b'),.01); box((2.5,-4.42,.85),(1.15,.12,.52),m('d9a566'),.05,(0,.05,0))
    for i in range(5): cyl((2.0+i*.55,-5.05+abs(i-1)*.18,.28),.07,.6,m('fff4d6'),.02)
    for i in range(46):
        a=random.uniform(0,6.28); q=random.uniform(.25,.93); x,y=5.0*q*math.cos(a),5.9*q*math.sin(a)
        if abs(x)<1.9 and y<2.5 or (y>.2 and y<5.7): continue
        if (x+3.2)**2<3.4 and (y+1.6)**2<2.6 or (x+2.2)**2<1.9 and (y+4.35)**2<.9: continue
        ball((x,y,.1),.09,m(random.choice(['ffffff','ffd45c','ff9db5','c4a8ff']),.5)); 
def flames():
    for r,h,c,e in((.36,1.25,'ff7a2f',2.2),(.23,.85,'ffc23d',3.5)): cone((.15,-2.3,.25+h/2),r,.01,h,m(c,.5,e),.1); ball((.15,-2.3,.36),r,m(c,.5,e))
# 빛, 카메라
def light(t,p,e,s,c=(1,1,1)): bpy.ops.object.light_add(type=t,location=p); o=C.object; o.data.energy=e; o.data.color=c; (setattr(o.data,'size',s) if t=='AREA' else setattr(o.data,'angle',s)); o.rotation_euler=(Vector((0,0,0))-Vector(p)).to_track_quat('-Z','Y').to_euler()
light('SUN',(-5,-6,10),3.3,.25,(1,.95,.86)); light('AREA',(8,-6,9),500,9,(.85,.92,1))
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.75,.87,1,1); w.node_tree.nodes['Background'].inputs[1].default_value=.65
bpy.ops.object.camera_add(location=(0,-15,14.5)); cam=C.object; cam.data.type='ORTHO'; cam.data.ortho_scale=13.4; cam.rotation_euler=(Vector((0,.15,.5))-cam.location).to_track_quat('-Z','Y').to_euler(); sc.camera=cam

# 겹칠 조각: python village.py 표본수 순번 묶음수  →  out/*.png, out/*.json. 그다음 pack.py
TREES=[(-.9,5.2,.55,.95,'4fae58',None),(2.0,4.9,.55,1.05,'3f9d55','ff7d6e'),(-4.15,3.1,0,1.25,'3f9d55','ff7d6e'),(-4.3,1.5,0,1.15,'4fae58','ffcf4a'),(4.45,1.2,0,1.2,'5cba5f','ffcf4a'),(4.5,-3.0,0,1.0,'4fae58',None),(-4.4,-3.4,0,.95,'5cba5f','ffcf4a')]
HOUSES=[(-1.9,3.4,.55,'fff1d6','ff8a65',1.02,.2),(2.9,3.0,.55,'e6f4ff','5b9df0',.86,-.25),(3.35,-1.1,0,'fbeefb','a98be8',.8,-.35)]
GR={}
def grp(n,f): 
    a=set(bpy.data.objects); f(); GR[n]=[o for o in bpy.data.objects if o not in a]
def mill(): cone((.55,4.75,1.75),.72,.42,2.4,m('fffaf0'),.06); ball((.55,4.75,3.0),.5,m('4bb58c'),(1,1,.75)); cyl((.55,4.4,1.0),.2,.5,m('8a5d3b'),.03,rot=(math.pi/2,0,0)); cyl((.55,4.4,1.75),.13,.35,m('ffdf80',.4,1.3),.02,rot=(math.pi/2,0,0))
def sail():
    for k in range(4):
        a=k*math.pi/2; box((.55+math.cos(a)*.72,4.12,3.0+math.sin(a)*.72),(1.2,.06,.34),m('ffffff'),.03,(0,-a,0)); box((.55+math.cos(a)*.72,4.08,3.0+math.sin(a)*.72),(1.25,.07,.07),m('b98a5e'),.02,(0,-a,0))
    ball((.55,4.05,3.0),.15,m('ffd45c'))
grp('land',land); grp('fire',flames); grp('mill',mill); grp('sail',sail)
for i,a in enumerate(HOUSES): grp(f'house{i}',lambda:house(*a))
for i,a in enumerate(TREES): grp(f'tree{i}',lambda:tree(*a))
grp('bud',lambda:(ball((0,-.2,.05),.34,m('9a6b45'),(1,1,.4)),cyl((0,-.2,.35),.04,.5,m('5cba5f'),.01),[ball((k*.17,-.2,.62),.19,m('6fd06a'),(1.1,.6,.45)) for k in(-1,1)]))
sc.render.engine='CYCLES'; sc.cycles.use_denoising=True; sc.render.film_transparent=True; sc.render.resolution_x=1100; sc.render.resolution_y=1200; sc.view_settings.view_transform='Standard'
sc.cycles.samples=int(sys.argv[-3]); sc.render.threads_mode='FIXED'; sc.render.threads=2
import os; D=os.path.dirname(os.path.abspath(sys.argv[0]))+'/out/'; os.makedirs(D,exist_ok=True)
home=(cam.location.copy(),cam.rotation_euler.copy()); C.view_layer.update()
at=lambda p:(lambda v:[round(v.x,4),round(1-v.y,4)])(W2C(sc,cam,Vector(p)))
pts=dict(fire=(.15,-2.3,.25),hub=(.55,4.05,3.0),**{f'tree{i}':a[:3] for i,a in enumerate(TREES)},**{f'house{i}':a[:3] for i,a in enumerate(HOUSES)},bud=(0,-.2,0),
  r0=(1.35,-1.75,0),r1=(-3.0,-2.75,0),r2=(1.6,2.0,.55),r3=(-.75,-4.45,0),r4=(-.3,1.7,.55),r5=(3.9,-3.9,0),r6=(-1.35,-1.3,0),field=(-2.2,-5.05,0),pond=(-3.2,-.5,0),mill=(.55,4.75,3.7))
json.dump({k:at(p) for k,p in pts.items()},open(D+'at.json','w'))
if os.environ.get('BIG'): # 축하 화면용: 바닥과 그림자 없이 하나씩 크게. 풍차는 날개까지 단다 → out/big/*.png
    os.makedirs(D+'big',exist_ok=True); sc.render.resolution_x*=3; sc.render.resolution_y*=3; L=[k for k in GR if k=='mill' or (k[:4] in('tree','hous') and k!='house0')]
    T=Matrix.Translation((.55,0,3.0))@Matrix.Rotation(.45,4,'Y')@Matrix.Translation((-.55,0,-3.0))
    for o in GR['sail']: o.matrix_world=T@o.matrix_world
    C.view_layer.update()
    for n in L[int(sys.argv[-2])::int(sys.argv[-1])]:
        on=GR[n]+(GR['sail'] if n=='mill' else [])
        for os_ in GR.values():
            for o in os_: o.hide_render=o not in on
        P=[W2C(sc,cam,o.matrix_world@Vector(c)) for o in on for c in o.bound_box]; r=sc.render; r.use_border=r.use_crop_to_border=True; r.border_min_x=max(0,min(p.x for p in P)-.01); r.border_max_x=min(1,max(p.x for p in P)+.01); r.border_min_y=max(0,min(p.y for p in P)-.01); r.border_max_y=min(1,max(p.y for p in P)+.01)
        r.filepath=D+'big/'+n+'.png'; bpy.ops.render.render(write_still=True)
    sys.exit()
ONLY=os.environ.get('ONLY','').split(',') if os.environ.get('ONLY') else list(GR)
for n in ONLY[int(sys.argv[-2])::int(sys.argv[-1])]:
    for k,os_ in GR.items():
        for o in os_: o.hide_render=not(k==n or (k=='land' and n not in('fire','sail','bud'))); o.is_shadow_catcher=k=='land' and n!='land'
    if n=='sail': cam.location=(.55,-15,3); cam.rotation_euler=(math.pi/2,0,0)
    else: cam.location,cam.rotation_euler=home
    C.view_layer.update()
    if n!='land':
        P=[W2C(sc,cam,o.matrix_world@Vector(c)) for o in GR[n] for c in o.bound_box]; r=sc.render; r.use_border=True; r.border_min_x=max(0,min(p.x for p in P)-.02); r.border_max_x=min(1,max(p.x for p in P)+(.02 if n in('fire','sail','bud') else .16)); r.border_min_y=max(0,min(p.y for p in P)-.03); r.border_max_y=min(1,max(p.y for p in P)+.05)
    else: sc.render.use_border=False
    sc.render.filepath=D+n+'.png'; bpy.ops.render.render(write_still=True)
