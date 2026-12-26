# 캐릭터 그림 뽑기. pip install bpy pillow 후: python render.py 0 1 [fire2,bean0]  (0 1 = 몇 번째 / 몇 묶음)
import sys,time,bpy
from dino import *
import mon,dino
from PIL import Image
OUT='out/'; os.makedirs(OUT,exist_ok=True)
ITEMS='scarf glasses cap bow shades phones star grad cape starry crown'.split()
forms=[(k,n) for n in (2,1,0) for k in PAL]+[(k,0) for k in PALS]
a,b=int(sys.argv[1]),int(sys.argv[2])
only=sys.argv[3].split(',') if len(sys.argv)>3 else None
if only: forms=[x for x in forms if f'{x[0]}{x[1]}' in only]; pass
def out(name,q=84):
    p=f'out/tmp{a}{'x' if only else ''}.png'; shoot(p); im=Image.open(p); im.save(OUT+name+'.webp',quality=q,method=6,alpha_quality=90)
def fresh(k,n,paint_=None):
    scene((400,425),32); r=bpy.context.scene.render; r.threads_mode='FIXED'; r.threads=1; dino.ROOT=mon.ROOT
    return build(k,n,paint_) if k in PAL else pal(k,paint_)
def drop(os_):
    for o in os_:
        if o in OBJ: OBJ.remove(o)
        bpy.data.objects.remove(o,do_unlink=True)
for k,n in forms[a::b]:
    t=time.time(); nm=f'{k}{n}'; fill=FILL[n] if k in PAL else .72; size=None
    for pt in (None,'blue','violet'):
        if os.path.exists(f'{OUT}{nm}{"-"+pt if pt else ""}-happy.webp') and pt: continue
        g=fresh(k,n,pt); f=face(g,'calm')
        if size is None: fit(g,fill); cam=bpy.context.scene.camera; keep=(cam.location.copy(),cam.rotation_euler.copy(),cam.data.angle); size=1
        else: setup(g); cam=bpy.context.scene.camera; cam.data.sensor_fit='VERTICAL'; cam.location,cam.rotation_euler=keep[0],keep[1]; cam.data.angle=keep[2]
        tag=nm+('-'+pt if pt else ''); out(tag+'-calm')
        if pt is None:
            for o in OBJ: o.is_holdout=True
            for it in ITEMS: w=wear(g,it); out(f'{nm}_{it}',80); [bpy.data.objects.remove(o,do_unlink=True) for o in w]
            for o in OBJ: o.is_holdout=False
        
        for m in ('happy','wow','sad','blink'): drop(f); f=face(g,m); out(tag+'-'+m)
    print('T',nm,round(time.time()-t,1),flush=True)
