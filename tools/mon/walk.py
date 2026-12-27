# 걷는 그림 뽑기. python walk.py steel0 0 4 [base] (0 4 = 몇 번째 / 몇 묶음, base면 옷과 색은 빼고) → out/walk/
# 줄은 방향(앞, 비스듬히 앞, 옆, 비스듬히 뒤, 뒤 - 모두 화면 왼쪽을 본다), 칸은 걸음 여덟 순간
import sys,time,bpy
from dino import *
import mon,dino
from PIL import Image
FORM,a,b=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); BASE=len(sys.argv)>4; K,N=FORM[:-1],int(FORM[-1]); D='out/walk/'+FORM+'/'; os.makedirs(D,exist_ok=True)
ITEMS='scarf glasses cap bow shades phones star grad cape starry crown'.split(); YAW=(0,-45,-90,-135,-180); CELL,ZOOM=240,1.3
def fresh(paint_=None):
    scene((CELL,CELL),14); r=bpy.context.scene.render; r.threads_mode='FIXED'; r.threads=1; dino.ROOT=mon.ROOT; return build(K,N,paint_)
dino.POSE=None; g=fresh(); face(g,'calm'); size=fit(g,FILL[N]); cam=bpy.context.scene.camera; cz=(cam.location.z-size*2.35*math.sin(R(9))); by=g.body[1]*(.7 if g.quad else 1)
def aim(yaw,bob,roll):
    s=bpy.context.scene; r=mon.ROOT; M=Matrix.Rotation(R(yaw),4,'Z'); c=M@Vector((0,by,0)); r.rotation_euler=(0,R(roll),R(yaw)); r.rotation_mode='XYZ'; r.location=(-c.x,-c.y,bob)
    frame(size,0,cz); co=s.camera; co.data.angle=2*math.atan(math.tan(co.data.angle/2)*ZOOM)
def out(n): p=D+n+'.png'; shoot(p)
for f in range(a,8,b):
    t=time.time(); dino.POSE=2*math.pi*f/8; bob=.05*(1+.4*N)*abs(math.sin(dino.POSE)); roll=3.2*math.cos(dino.POSE)
    for pt in (None,) if BASE else (None,'blue','violet'):
        g=fresh(pt); face(g,'calm')
        for d,y in enumerate(YAW): aim(y,bob,roll); out(f'{pt or "base"}-{d}{f}')
        if pt is None and not BASE:
            for o in OBJ: o.is_holdout=True
            for it in ITEMS:
                w=wear(g,it)
                for d,y in enumerate(YAW): aim(y,bob,roll); shoot_item(D+f'{it}-{d}{f}.png',w)
                [bpy.data.objects.remove(o,do_unlink=True) for o in w]
    print('T',FORM,f,round(time.time()-t,1),flush=True)
