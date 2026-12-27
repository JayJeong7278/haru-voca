import bpy, math, sys, os, random
import numpy as np
from mathutils import Vector, Matrix, Euler
R=math.radians
def hexc(h):
    h=h.lstrip('#'); c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return tuple(((x+.055)/1.055)**2.4 if x>.04045 else x/12.92 for x in c)
OBJ=[]            # 캐릭터를 이루는 물체
ROOT=None
def link(o,wear=False):
    if o.name not in bpy.context.scene.collection.objects: bpy.context.scene.collection.objects.link(o)
    o.parent=ROOT; OBJ.append(o) if not wear else None
    return o
MATS={}
def mat(name,color=None,rough=.42,metal=0,emit=0,vcol=False,coat=.35,sss=.0):
    k=(name,color,rough,metal,emit,vcol)
    if k in MATS: return MATS[k]
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; b=n['Principled BSDF']
    b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    b.inputs['Coat Weight'].default_value=coat; b.inputs['Coat Roughness'].default_value=.18
    if vcol:
        a=n.new('ShaderNodeVertexColor'); a.layer_name='Col'; m.node_tree.links.new(a.outputs['Color'],b.inputs['Base Color'])
        if emit: m.node_tree.links.new(a.outputs['Color'],b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=emit
    else:
        c=hexc(color)+(1,); b.inputs['Base Color'].default_value=c
        if emit: b.inputs['Emission Color'].default_value=c; b.inputs['Emission Strength'].default_value=emit
    MATS[k]=m; return m
def smooth(o):
    for p in o.data.polygons: p.use_smooth=True
    return o
def mesh(name,v,f,m,wear=False,sm=True):
    d=bpy.data.meshes.new(name); d.from_pydata([tuple(x) for x in v],[],f); d.update()
    o=bpy.data.objects.new(name,d); d.materials.append(m); link(o,wear)
    if sm: smooth(o)
    return o
def ball_data(c,r,rot=None,nu=40,nv=24):
    v=[];f=[]
    M=Euler(rot).to_matrix() if rot else Matrix.Identity(3)
    for j in range(nv+1):
        t=math.pi*j/nv
        for i in range(nu):
            p=2*math.pi*i/nu; q=M@Vector((r[0]*math.sin(t)*math.cos(p),r[1]*math.sin(t)*math.sin(p),r[2]*math.cos(t))); v.append((q.x+c[0],q.y+c[1],q.z+c[2]))
    for j in range(nv):
        for i in range(nu):
            a=j*nu+i;b=j*nu+(i+1)%nu; f.append((a,a+nu,b+nu,b))
    return v,f
def ball(c,r,m,rot=None,wear=False):
    r=(r,r,r) if not hasattr(r,'__len__') else r
    v,f=ball_data(c,r,rot); return mesh('ball',v,f,m,wear)
def bez(ps,n=24):
    ps=[Vector(p) for p in ps]; out=[]
    for i in range(n+1):
        t=i/n; q=ps[:]
        while len(q)>1: q=[q[k].lerp(q[k+1],t) for k in range(len(q)-1)]
        out.append(q[0])
    return out
def tube(ps,rs,m,wear=False,flat=1.0,n=20):
    """ps를 지나는 관. rs: 굵기 함수(0~1) 또는 수. flat: 한쪽으로 납작하게"""
    rf=rs if callable(rs) else (lambda t:rs)
    v=[];f=[];N=len(ps); prev=None
    for i,p in enumerate(ps):
        d=(ps[min(i+1,N-1)]-ps[max(i-1,0)]).normalized()
        if prev is None: u=d.orthogonal().normalized() if flat==1 else Vector((1,0,0)); 
        else: u=prev
        u=(u-d*u.dot(d)).normalized(); w=d.cross(u); prev=u; r=max(rf(i/(N-1)),.004)
        for k in range(n):
            a=2*math.pi*k/n; v.append(p+u*math.cos(a)*r*flat+w*math.sin(a)*r)
    for i in range(N-1):
        for k in range(n):
            a=i*n+k;b=i*n+(k+1)%n; f.append((a,b,b+n,a+n))
    f.append(tuple(range(n))[::-1]); f.append(tuple((N-1)*n+k for k in range(n)))
    return mesh('tube',v,f,m,wear)
def taper(r0,r1=0.02,p=1.0): return lambda t:(r0+(r1-r0)*t**p)*(1 if t<.97 else .75)
def capdata(a,b,ra,rb,n=9):
    a=Vector(a);b=Vector(b); return [(a.lerp(b,i/n),ra+(rb-ra)*i/n) for i in range(n+1)]
def fuse(parts,voxel=.045,sm=14):
    """공과 관을 하나로 붙여 매끈하게 만든다. parts: (중심, 반지름[, 회전])"""
    V=[];F=[]
    for p in parts:
        c,r=p[0],p[1]; r=(r,r,r) if not hasattr(r,'__len__') else r
        v,f=ball_data(c,r,p[2] if len(p)>2 else None,28,16); k=len(V); V+=v; F+=[tuple(i+k for i in x) for x in f]
    o=mesh('skin',V,F,None)
    md=o.modifiers.new('r','REMESH'); md.mode='VOXEL'; md.voxel_size=voxel; md.use_smooth_shade=True
    s=o.modifiers.new('s','SMOOTH'); s.factor=.5; s.iterations=sm
    dg=bpy.context.evaluated_depsgraph_get(); me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data=me
    return smooth(o)
def paint(o,fn,m):
    me=o.data; n=len(me.vertices); co=np.empty(n*3); me.vertices.foreach_get('co',co); co=co.reshape(-1,3); no=np.empty(n*3); me.vertices.foreach_get('normal',no); no=no.reshape(-1,3)
    c=np.ones((n,4)); c[:,:3]=fn(co,no); a=me.color_attributes.new('Col','FLOAT_COLOR','POINT'); a.data.foreach_set('color',c.astype(np.float32).ravel())
    me.materials.clear(); me.materials.append(m); return o
def step(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def mix(a,b,t): t=t[:,None]; return np.array(a)*(1-t)+np.array(b)*t
def caster(o):
    from mathutils.bvhtree import BVHTree
    t=BVHTree.FromObject(o,bpy.context.evaluated_depsgraph_get())
    def front(x,z,lift=0,y0=-6):
        h=t.ray_cast(Vector((x,y0,z)),Vector((0,1,0)))
        if h[0] is None: return Vector((x,0,z)),Vector((0,-1,0))
        return h[0]+h[1]*lift,h[1]
    front.tree=t; return front
def outline(pts,m,th=.06,wear=False,mat4=None,bevel=.03,sub=0,colorfn=None):
    """평평한 도형(x,z)을 두께 있는 판으로"""
    n=len(pts); v=[(x,-th/2,z) for x,z in pts]+[(x,th/2,z) for x,z in pts]
    f=[tuple(range(n)),tuple(range(2*n-1,n-1,-1))]+[(i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n)]
    o=mesh('plate',v,f,m,wear,False)
    b=o.modifiers.new('b','BEVEL'); b.width=min(bevel,th*.48); b.segments=4; b.limit_method='ANGLE'; b.angle_limit=R(40)
    dg=bpy.context.evaluated_depsgraph_get(); me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data=me; smooth(o)
    if mat4 is not None: o.data.transform(mat4)
    return o
def star2(r,k=.55,n=5,rot=90): return [((r if i%2==0 else r*k)*math.cos(R(rot+i*180/n)),(r if i%2==0 else r*k)*math.sin(R(rot+i*180/n))) for i in range(2*n)]
def place(loc,rot=(0,0,0),s=1): return Matrix.Translation(loc)@Euler([R(a) for a in rot],'XYZ').to_matrix().to_4x4()@Matrix.Scale(s,4)
def puff(base,axis,length,wid,thick,m,colorfn=None,bend=0,normal=None):
    """잎·불꽃처럼 가운데가 통통하고 끝이 뾰족한 모양"""
    base=Vector(base);ax=Vector(axis).normalized(); nx=Vector(normal) if normal else Vector((1,0,0)); nx=(nx-ax*nx.dot(ax)).normalized(); sd=ax.cross(nx)
    v=[];f=[];N=22;K=20;tt=[]
    for i in range(N+1):
        t=i/N; w=wid*(math.sin(math.pi*min(1,t**.62))**.9 if t<1 else 0)+.004; c=base+ax*length*t+sd*bend*length*t*t
        for k in range(K):
            a=2*math.pi*k/K; v.append(c+sd*math.cos(a)*w+nx*math.sin(a)*w*thick); tt.append(t)
    for i in range(N):
        for k in range(K): a=i*K+k;b=i*K+(k+1)%K; f.append((a,b,b+K,a+K))
    o=mesh('puff',v,f,m)
    if colorfn: tt=np.array(tt); paint(o,lambda c,n:colorfn(tt),m)
    return o
def scene(res=(400,425),spp=40):
    global ROOT
    bpy.ops.wm.read_factory_settings(use_empty=True); MATS.clear(); OBJ.clear()
    s=bpy.context.scene; s.render.engine='CYCLES'; c=s.cycles; c.device='CPU'; c.samples=spp; c.use_denoising=True; c.max_bounces=5; c.caustics_reflective=False; c.caustics_refractive=False
    s.render.resolution_x,s.render.resolution_y=res; s.render.film_transparent=True; s.render.use_persistent_data=True
    s.view_settings.view_transform='Standard'; s.view_settings.look='None'; s.view_settings.exposure=0
    s.render.image_settings.file_format='PNG'; s.render.image_settings.color_mode='RGBA'
    w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.80,.88,1,1); w.node_tree.nodes['Background'].inputs[1].default_value=.55
    def area(loc,size,e,col):
        l=bpy.data.lights.new('a','AREA'); l.size=size; l.energy=e; l.color=col; o=bpy.data.objects.new('a',l); s.collection.objects.link(o); o.location=loc; o.rotation_euler=(Vector((0,0,1.4))-Vector(loc)).to_track_quat('-Z','Y').to_euler()
    area((-4,-5,7),4,520,(1,.95,.88)); area((5,-4,3),5,150,(.8,.88,1)); area((2,5,5),3,420,(1,.9,.95))
    cd=bpy.data.cameras.new('c'); cd.lens=75; co=bpy.data.objects.new('c',cd); s.collection.objects.link(co); s.camera=co
    ROOT=bpy.data.objects.new('root',None); s.collection.objects.link(ROOT)
def frame(size,cx,cz):
    """size: 화면 세로에 담을 높이"""
    co=bpy.context.scene.camera; d=size/2/math.tan(co.data.angle_y/2) if False else size*2.35
    co.data.sensor_fit='VERTICAL'; co.data.angle=2*math.atan(size/2/d)
    el=R(9); co.location=(cx,-d*math.cos(el),cz+d*math.sin(el)); co.rotation_euler=(Vector((cx,0,cz))-co.location).to_track_quat('-Z','Y').to_euler()
def shoot(path): s=bpy.context.scene; s.render.filepath=path; bpy.ops.render.render(write_still=True)

def shoot_item(path,items,spp=28):
    """옷만 뽑는다. 옷이 있는 네모만 그려서 빠르다. 몸은 미리 is_holdout으로 둔다."""
    from bpy_extras.object_utils import world_to_camera_view as wc
    s=bpy.context.scene; bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get(); X=[];Y=[]
    for o in items:
        e=o.evaluated_get(dg)
        for c in e.bound_box: q=wc(s,s.camera,o.matrix_world@Vector(c)); X.append(q.x); Y.append(q.y)
    r=s.render; r.use_border=True; r.use_crop_to_border=False; m=.02
    r.border_min_x,r.border_max_x,r.border_min_y,r.border_max_y=max(0,min(X)-m),min(1,max(X)+m),max(0,min(Y)-m),min(1,max(Y)+m)
    k=(s.cycles.samples,s.cycles.use_denoising); s.cycles.samples=spp; s.cycles.use_denoising=False; shoot(path); s.cycles.samples,s.cycles.use_denoising=k; r.use_border=False
