# 행동 그림 뽑기. python act.py steel0 0 4 [base 또는 scarf,bow] → out/act/. 줄은 행동, 칸은 순간이고 모두 화면 왼쪽을 본다.
import sys,time,bpy,json
from dino import *
import mon,dino
FORM,a,b=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); BASE=sys.argv[4:]==['base']; SOME=sys.argv[4].split(',') if len(sys.argv)>4 and not BASE else None; K,N=FORM[:-1],int(FORM[-1]); D='out/act/'+FORM+'/'; os.makedirs(D,exist_ok=True)
ITEMS='scarf glasses cap bow shades phones star grad cape starry crown'.split(); CELL,ZOOM=240,1.3
if SOME: ITEMS=SOME # 이 옷들만 다시 뽑는다
def P(hand,mood='calm',pitch=0,roll=0,sq=1,yaw=-45,**k): return dict(hand=hand,mood=mood,pitch=pitch,roll=roll,sq=sq,yaw=yaw,**k)
F=-27
def eat(c): return [P('chest','happy',prop=(c,1)),P('mouth','happy',-4,prop=(c,1),head=(0,.03)),P('mouth','blink',3,prop=(c,.80),head=(-.05,-.03)),P(('chest','mouth',.55),'blink',0,sq=.97,prop=(c,.80)),P('mouth','happy',-3,prop=(c,.80),head=(0,.03)),P('mouth','blink',3,prop=(c,.5),head=(-.05,-.03)),P(('chest','mouth',.55),'blink',0,sq=.97,prop=(c,.5)),P('cheek','happy',0,3)]
ROWS=dict(
 throw=[P('chest','calm',prop=('log',1)),P(('low','chest',.4),'calm',5,sq=.94,prop=('log',1)),P('high','happy',-11,sq=1.03,prop=('log',1),head=(.04,.02)),P('push','wow',13,head=(-.05,0)),P('low','happy',9,sq=.97),P('rest','happy'),P('up','wow',-3,-3,1.03),P('up','happy',0,3,.98)],
 warm=[P('fwd','happy',3),P(('fwd','push',.25),'happy',4,1),P({-1:'fwd',1:('fwd','chest',.35)},'blink',3,sq=.985),P({-1:('fwd','chest',.35),1:'fwd'},'blink',3,-1)]+[P('hug','sad',4,s,.97,head=(0,-.04)) for s in(-2.5,2.5,-1.5,1.5)],
 tree=[P('push','calm',2),P('push','blink',14,sq=.98,head=(-.04,0)),P('push','wow',-5),P('push','blink',12,sq=.98),P(('chest','fwd',.6),'wow',-10,head=(.08,.04)),P(('fwd','push',.5),'wow',-7,head=(.06,.04)),P('chest','wow',3,sq=.95),P('chest','happy')],
 red=eat('red'),yellow=eat('yellow'),
 water=[P('chest','calm',prop=('can',1,0)),P(('chest','push',.4),'happy',-2,prop=('can',1,.08)),P(('chest','push',.45),'happy',2,prop=('can',1,.30)),P(('chest','push',.45),'happy',5,prop=('can',1,.58))]+[P(('chest','push',.42+.06*(i%2)),'happy' if i%4<2 else 'blink',5,r,prop=('can',1,.58+.07*(i%2))) for i,r in enumerate((-2,0,2,0))],
 nap=[P('up','happy',-7,0,1.03,F,head=(.05,.05)),P('rest','blink',0,0,.95,F,foot=.15),P('belly','blink',3,2,.90,F,foot=.30,head=(-.04,-.07)),P('belly','blink',7,5,.89,F,foot=.32,head=(-.09,-.12))]+[P('belly','blink',7,5+r,q,F,foot=.32,head=(-.09,-.13+z)) for r,q,z in((0,.885,0),(.6,.905,.02),(1,.925,.04),(.6,.905,.02))],
 joy=[P('low','happy',5,0,.88,F),P('up','wow',-3,0,1.08,F),P('up','wow',-6,0,1.05,F,foot=.12),P(('up','side',.5),'happy',0,0,1.02,F),P('side','happy',3,0,.88,F),P('up','happy',0,0,1.0,F),P({-1:'up',1:'side'},'happy',0,-9,.98,F),P({-1:'side',1:'up'},'happy',0,9,.98,F)],
 look=[P('low','wow',13,sq=.95,head=(-.08,0)),P({-1:'fwd',1:'low'},'wow',8),P('chest','happy',2),P({-1:('fwd','push',.5),1:'low'},'happy',9,sq=.97)]+[P('side','blink',-4,r,1,F,head=(.04,.04)) for r in(-3,0,3,0)])
if K in QUAD: # 네 발 공룡: 입으로 물고, 머리로 밀고, 앞발을 든다
    def P(mood='calm',pitch=0,roll=0,sq=1,yaw=-45,**k): return dict(mood=mood,pitch=pitch,roll=roll,sq=sq,yaw=yaw,**k)
    F=-36; UP={-1:(-.18,.30),1:(-.10,.20)}
    def eat(c): return [P('happy',4,prop=(c,1),head=(-.04,-.06),wag=.3),P('happy',9,prop=(c,1),head=(-.10,-.26),down=.25),P('blink',11,prop=(c,.80),head=(-.10,-.32),down=.3,wag=.4),P('blink',7,sq=.98,prop=(c,.80),head=(-.05,-.18),down=.2,wag=-.4),P('happy',9,prop=(c,.80),head=(-.10,-.26),down=.25),P('blink',11,prop=(c,.5),head=(-.10,-.34),down=.35,wag=.4),P('blink',7,sq=.98,prop=(c,.5),head=(-.05,-.20),down=.2,wag=-.4),P('happy',-3,3,head=(0,.05),wag=.6)]
    ROWS=dict(
     throw=[P('calm',prop=('log',1)),P('calm',8,sq=.96,prop=('log',1),head=(-.06,-.18),down=.3),P('happy',-17,rear=1,paw=UP,prop=('log',1),head=(.05,.05)),P('wow',9,head=(-.14,-.06),down=.15),P('happy',6,sq=.97,head=(-.04,-.08),down=.2),P('happy'),P('wow',-17,-3,rear=1,paw=UP,wag=.6),P('happy',-13,3,rear=1,paw={-1:(-.10,.20),1:(-.18,.30)},wag=-.6)],
     warm=[P('happy',-2,paw={-1:(-.30,.26)},wag=.3),P('happy',-2,1,paw={-1:(-.34,.34)}),P('blink',1,sq=.985,down=.12,wag=-.3),P('blink',-2,-1,paw={1:(-.30,.28)})]+[P('sad',4,z,.97,head=(.04,-.10),down=.35) for z in(-2.5,2.5,-1.5,1.5)],
     tree=[P('calm',-5,head=(.08,.02)),P('blink',11,sq=.98,head=(-.20,-.10),down=.1,hind=(.10,0)),P('wow',-6,head=(.10,.05)),P('blink',10,sq=.98,head=(-.18,-.08),down=.1,hind=(.10,0)),P('wow',-11,head=(.05,.12),wag=.4),P('wow',-8,head=(.03,.10),wag=-.4),P('wow',4,sq=.95,head=(-.02,-.08),down=.2),P('happy')],
     red=eat('red'),yellow=eat('yellow'),
     water=[P('calm',prop=('can',1,0)),P('happy',-4,prop=('can',1,.08),head=(0,.04)),P('happy',2,prop=('can',1,.26)),P('happy',6,prop=('can',1,.46),head=(-.05,0))]+[P('happy' if i%4<2 else 'blink',6,z,prop=('can',1,.46+.07*(i%2)),head=(-.05,-.02*(i%2)),wag=.4-.8*(i%2)) for i,z in enumerate((-2,0,2,0))],
     nap=[P('happy',13,yaw=F,head=(0,.12),paw=(-.28,0),down=.15,hind=(.08,0),wag=.5),P('blink',2,yaw=F,sq=.97,down=.45,head=(-.02,-.08)),P('blink',3,1,.95,F,down=.85,head=(-.05,-.20),paw=(-.22,0),hind=(-.12,0),splay=.08),P('blink',4,2,.93,F,down=1.0,head=(-.08,-.34),paw=(-.28,0),hind=(-.16,0),splay=.12)]+[P('blink',4,2+z*.5,t,F,down=1.0,head=(-.08,-.35+z*.05),paw=(-.28,0),hind=(-.16,0),splay=.12) for z,t in((0,.925),(.6,.945),(1,.965),(.6,.945))],
     joy=[P('happy',4,0,.88,F,down=.4,head=(0,-.05)),P('wow',-18,0,1.06,F,rear=1,paw=UP),P('wow',-6,0,1.04,F,paw=(-.30,.24),hind=(.26,.18),wag=.5),P('happy',-10,0,1.02,F,rear=1,paw=(-.12,.18)),P('happy',5,0,.88,F,down=.35,head=(0,-.06)),P('happy',0,0,1.0,F),P('happy',-3,-8,.98,F,paw={1:(-.12,.32)},wag=.9),P('happy',-3,8,.98,F,paw={-1:(-.12,.32)},wag=-.9)],
     look=[P('wow',12,sq=.96,head=(-.14,-.16),down=.2),P('wow',5,head=(-.06,-.05),paw={-1:(-.34,.22)}),P('happy',2,wag=.5),P('happy',9,sq=.97,head=(-.08,-.10),down=.12,paw={-1:(-.38,.08)},wag=-.5)]+[P('blink',-6,z,1,F,head=(.03,.10),wag=w) for z,w in((-2.5,.5),(0,0),(2.5,-.5),(0,0))])
def fresh(paint_=None):
    scene((CELL,CELL),14); r=bpy.context.scene.render; r.threads_mode='FIXED'; r.threads=1; dino.ROOT=mon.ROOT; return build(K,N,paint_)
dino.ACT=None; g=fresh(); face(g,'calm'); size=fit(g,FILL[N]); cam=bpy.context.scene.camera; cz=(cam.location.z-size*2.35*math.sin(R(9))); by=g.body[1]*(.7 if g.quad else 1)
def aim(p):
    r=mon.ROOT; c=Matrix.Rotation(R(p['yaw']),4,'Z')@Vector((0,by,0)); r.rotation_mode='XYZ'; r.rotation_euler=(R(p['pitch']),R(p['roll']),R(p['yaw'])); q=p['sq']; r.scale=(1/math.sqrt(q),1/math.sqrt(q),q); r.location=Vector((-c.x,-c.y,0))+(Matrix.Rotation(R(p['yaw']),4,'Z')@g.shift if g.quad else Vector())
    frame(size,0,cz); co=bpy.context.scene.camera; co.data.angle=2*math.atan(math.tan(co.data.angle/2)*ZOOM); bpy.context.view_layer.update()
def at(v): # 그림 칸 안에서의 자리(0~1)
    from bpy_extras.object_utils import world_to_camera_view as w; q=w(bpy.context.scene,bpy.context.scene.camera,mon.ROOT.matrix_world@v); return [round(q.x,3),round(1-q.y,3)]
def out(n): shoot(D+n+'.png')
cells=[(r,f) for r in range(len(ROWS)) for f in range(8)]; info={}
if os.environ.get('CELLS'): cells=[(int(x[0]),int(x[1])) for x in os.environ['CELLS'].split(',')]
for r,f in cells[a::b]:
    p=list(ROWS.values())[r][f]; dino.ACT=p
    for pt in (None,) if BASE or SOME else (None,'blue','violet'):
        g=fresh(pt); face(g,p['mood'])
        if 'prop' in p: prop(g,*p['prop'])
        aim(p); SOME or out(f'{pt or "base"}-{r}{f}')
        if pt is None:
            info[f'{r}{f}']=dict(hand=at((g.hand[-1]+g.hand[1])/2),**({'prop':at(g.prop)} if 'prop' in p else {}),**({'spout':at(g.spout)} if hasattr(g,'spout') else {}))
        if pt is None and not BASE:
            for o in OBJ: o.is_holdout=True
            for it in ITEMS: w=wear(g,it); aim(p); shoot_item(D+f'{it}-{r}{f}.png',w); [bpy.data.objects.remove(o,do_unlink=True) for o in w]
    print('T',r,f,flush=True)
if not SOME: json.dump(info,open(D+f'../{FORM}-{a}.json','w'))
