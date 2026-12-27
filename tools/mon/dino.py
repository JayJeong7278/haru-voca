from mon import *
PAL={ # 등, 배, 포인트, 포인트 끝, 눈빛
 'fire':('#f0563f','#ffe3b8','#ff7a1a','#ffd84a','#ff9d2e'), 'leaf':('#8fcf62','#fbf6cf','#3fae52','#b8ec7a','#4fbf6a'),
 'water':('#46cdbf','#fff4e2','#8d7bf0','#d3c8ff','#7f6bf0'), 'stone':('#d9a873','#fff0d6','#b9774a','#f3c78f','#2fb5a5'),
 'lava':('#8a4a58','#ffc98a','#3a2b3a','#5b4152','#ff7a2a'), 'wind':('#8fb4ff','#fffbe8','#ffc93c','#fff0a8','#3f7be0'),
 'steel':('#5d7bb0','#eef3fa','#f0bb45','#ffe08a','#3aa0e8')}
PAINT={'blue':('#3f86f5','#dff0ff'),'violet':('#9a63f0','#f1e4ff')}
QUAD=('leaf','stone','lava')
class M: pass
POSE=None # 걷는 동작의 한 순간(0~2π). None이면 가만히 선 자세
ACT=None # 두 발 공룡의 행동 자세. hand: {-1: 자리 이름이나 두 자리 사이, 1: ...}, foot: 발을 앞으로 내민 정도, head: 머리 (앞뒤, 위아래)
def hands(g,hs):
    """손이 가는 자리들. 오른쪽(+x) 손 기준이고 왼손은 뒤집는다."""
    bx,by,bz,bw,bl,bh=g.body; hx,hy,hz=g.head[:3]; f=by-bl
    return {'rest':(bw*.96+.02,-.56,bz+bh*.05),'chest':(.33,f-.45,bz+bh*.36),'mouth':(.31,hy-1.16*hs,hz-.60*hs),'up':(1.10*hs,-.42,hz-.12*hs),'high':(.40,hy-1.12*hs,hz-.18*hs),
            'fwd':(.36,f-.82,bz+bh*.50),'push':(.34,f-.92,bz+bh*.92),'low':(bw*.62,f-.40,bz-bh*.05),'side':(bw+.80,-.18,bz+bh*.78),'hug':(.16,f-.26,bz+bh*.42),'belly':(.30,f-.20,bz+bh*.05),'cheek':(.62*hs,hy-.92*hs,hz-.52*hs)}
def spot(g,hs,w):
    P=hands(g,hs)
    if isinstance(w,str): return Vector(P[w])
    a,b,t=w; return Vector(P[a]).lerp(Vector(P[b]),t)
def gait(n,s,off=0):
    """발 하나의 (앞뒤, 위아래) 움직임과 0~1 앞뒤 비율. s: 왼쪽 -1, 오른쪽 1"""
    if POSE is None: return 0,0,0
    a=POSE+(math.pi if s<0 else 0)+off; k=[.24,.30,.40][n]
    return k*math.cos(a), k*.72*max(0,math.sin(a)), math.cos(a)
def sway(n,ps):
    if POSE is None: return ps
    return [(p[0]+[.0,.05,.16,.26][i]*(1+.3*n)*math.sin(POSE),p[1],p[2]+[.0,.0,.03,.06][i]*math.cos(2*POSE)) for i,p in enumerate(ps)]
def build(kind,n,paint_=None):
    p=PAL[kind]; back,belly=p[0],p[1]
    if paint_: back,belly=PAINT[paint_]
    g=M(); g.kind=kind; g.n=n; g.quad=kind in QUAD; g.feet=[]
    skin=mat('skin',vcol=True,rough=.5,coat=.25); A=mat('acc',vcol=True,rough=.45,emit=.25 if kind=='fire' else 0)
    ca,cb=np.array(hexc(p[2])),np.array(hexc(p[3])); grad=lambda t:mix(ca,cb,step(.15,.95,t))
    parts=[]; cap=lambda *a:parts.extend(capdata(*a))
    def path(ps,r0,r1,N=16):
        for i,q in enumerate(bez(ps,N)): parts.append((q,r0+(r1-r0)*(i/N)**1.1))
    hs=[1.0,.98,.96][n]
    if g.quad:
        bw=[.56,.74,.95][n]; bl=[.72,1.0,1.32][n]; bh=[.5,.66,.86][n]; leg=[.2,.36,.5][n]; bz=leg+bh*.85; by=[.72,.95,1.2][n]
        act=ACT or {}; u=[.72,1,1.3][n]; bz-=act.get('down',0)*leg # 네 발 공룡의 자세: 몸이 기울어도 디딘 발은 땅에 붙어 있다
        dy,dz=act.get('head',(0,0)); hz=bz+[.62,.68,.72][n]+dz*u; hy=-.18+dy*u; g.body=(0,by,bz,bw,bl,bh)
        pit=R(act.get('pitch',0)); yp=by+bl*.55 if act.get('rear') else by; Rx=Matrix.Rotation(pit,3,'X'); g.shift=Vector((0,yp*(1-math.cos(pit)),-yp*math.sin(pit))); g.ground=lambda v:Rx.transposed()@(Vector(v)-g.shift)
        parts+=[((0,by,bz),(bw,bl,bh)),((0,by-bl*.55,bz+.12),(bw*.85,.6,bh*.85))]
        lr=[.21,.27,.34][n]
        for s in (-1,1):
            for q,y in enumerate((by-bl*.58,by+bl*.55)):
                fy,fz,_=gait(n,s,math.pi*q); off=act.get('hind' if q else 'paw'); off=off.get(s) if isinstance(off,dict) else off; free=off is not None and off[1]>0; ox,oy,oz=(act.get('splay',0)*u,)+((off[0]*u,off[1]*u) if off else (0,0))
                ft=Vector((s*(bw*.68+ox),y-.1+fy+oy,lr*.62+fz+oz)); ft=ft if free or not ACT or (n==0 and act.get('rear')) else g.ground(ft); fz=ft.z-lr*.62
                cap((s*bw*.62,y,bz-.05),ft+Vector((0,.06,lr*.18)),lr*1.15,lr); parts.append((tuple(ft),(lr*1.12,lr*1.25,lr*.66))); g.feet.append((ft.x,ft.y-lr*1.2,lr,fz))
        e=by+bl; tl=[.55,.85,1.15][n]
        g.tail=[(0,e-.25,bz+.05),(.15,e+tl*.55,bz-.1),(.5,e+tl*.95,bz+tl*.35),(.55,e+tl*.9,bz+tl*.85)]; g.tail=[(x+act.get('wag',0)*w,y,z) for (x,y,z),w in zip(sway(n,g.tail),(0,.05,.3,.5))]
        path(g.tail,[.3,.38,.48][n],.09)
        g.neck=(0,hy+.42,hz-.62,[.56,.66,.76][n]); g.yaw=-36
    else:
        slim=.86 if kind=='wind' else 1
        bw=[.6,.72,.92][n]*slim; bh=[.52,.76,1.06][n]; leg=[.16,.24,.36][n]; bz=leg+bh*.9; by=.12
        hz=bz+bh*.62+.66; hy=-.12; dy,dz=(ACT or {}).get('head',(0,0)); hy+=dy; hz+=dz; g.head=(0,hy,hz); g.body=(0,by,bz,bw,bw*.88,bh)
        parts+=[((0,by,bz),(bw,bw*.88,bh)),((0,by+.02,bz-bh*.32),(bw*1.1,bw*.98,bh*.62)),((0,.02,bz+bh*.7),(bw*.62,.5*slim,.4))]
        lr=[.25,.31,.4][n]*(.9 if kind=='wind' else 1)
        for s in (-1,1):
            fy,fz,sw=gait(n,s); fy-=(ACT or {}).get('foot',0); parts.append(((s*bw*.78,by-.1+fy*.45,leg+lr*.75+fz*.5),(lr*1.05,lr*1.25,lr*1.35))); parts.append(((s*bw*.86,by-.42+fy,lr*.5+fz),(lr*.92,lr*1.35,lr*.55))); g.feet.append((s*bw*.86,by-.42-lr*1.3+fy,lr*.8,fz)); ay=-sw*[.13,.17,.22][n]; az=abs(sw)*.03
            if kind=='wind' and ACT and 'hand' in ACT: q=spot(g,hs,ACT['hand'][s] if isinstance(ACT['hand'],dict) else ACT['hand']); q.x*=s; g.__dict__.setdefault('hand',{})[s]=q
            if kind!='wind':
                ar=[.125,.15,.19][n]
                if ACT and 'hand' in ACT:
                    q=spot(g,hs,ACT['hand'][s] if isinstance(ACT['hand'],dict) else ACT['hand']); q.x*=s; k0=len(parts); a0=Vector((s*bw*.72,-.12,bz+bh*.42)); mid=a0.lerp(q,.5)+Vector((s*.10,0,-.06)); path([a0,mid,q],ar*1.25,ar,10); g.__dict__.setdefault('arms',[]).extend(bez([a0,mid,q],20)[4:]); g.ar=ar; parts.append((q,ar*1.14)); g.__dict__.setdefault('hand',{})[s]=q; g.__dict__.setdefault('skip',set()).update(range(k0,len(parts))); continue
                cap((s*bw*.72,-.12,bz+bh*.42),(s*(bw*.98+.04),-.46+ay*.8,bz+bh*.08+az),ar*1.25,ar); parts.append(((s*(bw*.96+.02),-.56+ay,bz+bh*.05+az),ar*1.12))
        tl=[.6,.85,1.15][n]
        g.tail=[(0,by+bw*.6,bz-bh*.35),(.25,by+bw+tl*.6,bz-bh*.62),(.9,by+bw+tl*.8,bz-bh*.4),(1.0+tl*.35,by+bw+tl*.35,bz+tl*.45)]; g.tail=sway(n,g.tail)
        path(g.tail,[.34,.42,.54][n],.08)
        g.neck=(0,.0,hz-.72,[.5,.56,.64][n]*slim); g.yaw=-27
    g.lr=lr
    # 머리
    hr=(1.0*hs,.92*hs,.84*hs); g.head=(0,hy,hz)+hr
    parts+=[((0,hy,hz),hr),((0,hy-.12,hz-.2),(.94*hs,.84*hs,.6*hs))]
    mz=(0,hy-.66*hs,hz-.27*hs); parts+=[(mz,(.52*hs,[.4,.46,.52][n]*hs,.32*hs)),((0,hy-.78*hs,hz-.12*hs),(.32*hs,[.24,.3,.36][n]*hs,.22*hs))]
    if hasattr(g,'skip'): # 목에 두르는 것은 팔을 뺀 몸에 맞춘다
        o=fuse([p for i,p in enumerate(parts) if i not in g.skip],.06); g.ringtree=caster(o).tree; OBJ.remove(o); bpy.data.objects.remove(o,do_unlink=True)
        rest=[p for i,p in enumerate(parts) if i not in g.skip]; ar=[.125,.15,.19][n] # 목걸이와 망토는 팔을 내린 몸에 맞춰야 서 있을 때와 자리가 같다
        for s in (-1,1): rest+=capdata((s*bw*.72,-.12,bz+bh*.42),(s*(bw*.98+.04),-.46,bz+bh*.08),ar*1.25,ar)+[((s*(bw*.96+.02),-.56,bz+bh*.05),ar*1.12)]
        o=fuse(rest,.06); g.resttree=caster(o).tree; OBJ.remove(o); bpy.data.objects.remove(o,do_unlink=True)
    body=fuse(parts,[.04,.045,.05][n])
    b0,b1=np.array(hexc(back)),np.array(hexc(belly)); bc=g.body
    def col(c,nn):
        # 배와 주둥이는 밝게, 등은 살짝 진하게
        muz=1-step(.86,1.04,np.sqrt(((c[:,0])/(.62*hs))**2+((c[:,1]-mz[1]+.05)/(.62*hs))**2+((c[:,2]-mz[2]+.05)/(.36*hs))**2))
        if g.quad: bel=step(-.30,-.52,(c[:,2]-bc[2])/bc[5])*step(.72,.5,np.abs(c[:,0])/bc[3])*(c[:,2]>g.lr*1.3)*step(-.2,-.5,nn[:,2])
        else: bel=(1-step(.62,.74,np.sqrt((c[:,0]/bc[3])**2+((c[:,2]-bc[2]+.05*bc[5])/(bc[5]*1.18))**2)))*step(-.05,-.25,c[:,1]-bc[1])*step(-.2,-.45,nn[:,1])
        w=np.clip(np.maximum(muz,bel),0,1)
        if hasattr(g,'arms'): w=w*step(1.3*g.ar,1.6*g.ar,np.min(np.linalg.norm(c[:,None]-np.array(g.arms)[None],axis=2),1)) # 앞으로 뻗은 팔은 배 색이 묻지 않는다
        base=mix(b0,b0*.72,step(.2,.95,nn[:,2]*.6+.4*step(.3,1.2,c[:,1]))*.45)
        if kind=='lava': pass
        return base*(1-w[:,None])+b1*w[:,None]
    paint(body,col,skin); g.front=caster(body); g.skin=back
    claw=mat('claw','#fff7ea',.3)
    for x,y,r,fz in g.feet:
        for k in (-1,0,1): ball((x+k*r*.52,y+.05+abs(k)*.05,r*.26+fz),(r*.2,r*.3,r*.2),claw)
    globals()['f_'+kind](g,A,grad)
    if n==0: eggshell(g)
    if g.quad: p,_=g.front(0,hz-.33*hs); g.hand={-1:p,1:p} # 물건은 입으로 문다
    return g
def prop(g,kind,k=1,tilt=0):
    """두 손 사이에 든 물건. 몸과 함께 그려서 손과 겹치는 순서가 맞다."""
    u=[1,1.12,1.35][g.n]; c=(g.hand[-1]+g.hand[1])/2; k0=len(OBJ)
    if kind in('red','yellow'):
        z=.36*u*k; c=g.ground((0,c.y-.10*u,z*.9)) if g.quad else c+Vector((0,-.10*u,.10*u)); # 네 발 공룡은 바닥에 놓고 먹는다
        ball(c,(z*.95,z*.95,z*.9),mat('fruit'+kind,'#ff6f60' if kind=='red' else '#ffc93c',.28)); q=[c+Vector((.02,0,z*.8)),c+Vector((.06*k,0,z*1.35))]; tube(bez([q[0],q[1]],4),.035*u*k,mat('stem','#8a5d3b',.5)); ball(c+Vector((.17*u*k,0,z*1.25)),(.15*u*k,.08*u*k,.05*u*k),mat('leafy','#4fae58',.4),(0,-.35,0))
    if kind=='log':
        c=c+(Vector((0,-.10*u,0)) if g.quad else Vector((0,-.12*u,.12*u))); T=Matrix.Translation(c)@Matrix.Rotation(tilt,4,'Y')
        o=tube([Vector((x*u,0,0)) for x in(-.62,-.3,0,.3,.62)],.2*u,mat('bark','#8a5d3b',.7)); o.data.transform(T)
        for s in(-1,1): o=ball((s*.63*u,0,0),(.03*u,.17*u,.17*u),mat('ring','#e8c48f',.7)); o.data.transform(T)
    if kind=='can':
        b=mat('canb','#35b3a4',.35); y=mat('cany','#ffcf4a',.35); w=u*.46; c=c+Vector((0,-.30*u,-.02)); T=Matrix.Translation(c)@Matrix.Rotation(tilt,4,'X')@Matrix.Scale(w,4)
        if g.quad: T=Matrix.Translation((g.hand[-1]+g.hand[1])/2+Vector((0,-.05*u,0)))@Matrix.Rotation(tilt,4,'X')@Matrix.Scale(w,4)@Matrix.Translation((0,.05,-.98)); c=T@Vector((0,0,0)) # 위쪽 손잡이를 문다
        A=[tube([Vector((0,0,-.62)),Vector((0,0,-.55)),Vector((0,0,.40)),Vector((0,0,.46))],lambda t:.60 if .01<t<.99 else .54,b,n=36), tube([Vector((0,-.45,-.25)),Vector((0,-.95,.25)),Vector((0,-1.15,.48))],taper(.15,.10),b), tube([Vector((0,-1.10,.42)),Vector((0,-1.28,.60))],lambda t:.13+.15*t,y), tube(bez([(0,.5,.32),(0,1.15,.55),(0,1.1,-.45),(0,.52,-.35)],20),.085,y), tube(bez([(0,.42,.4),(0,.2,.98),(0,-.3,.98),(0,-.42,.4)],20),.085,y)]
        for o in A: o.data.transform(T)
        g.spout=T@Vector((0,-1.35,.62))
    g.prop=c; return OBJ[k0:]
def eggshell(g):
    bx,by,bz,bw,bl,bh=g.body; w=bw*1.28+.1; l=(bl if not g.quad else bl*1.02)*1.22+.12; cz=.72; N=60;K=14;v=[];f=[]
    for j in range(K+1):
        for i in range(N):
            a=2*math.pi*i/N; rim=.02+.13*(abs(((i/N*10)%1)*2-1)-.5)*2; t=R(180)-(R(90)+rim)*j/K; 
            v.append((math.sin(t)*math.cos(a)*w,by-.02+math.sin(t)*math.sin(a)*l,max(.0,cz+math.cos(t)*.74)))
    for j in range(K):
        for i in range(N): a=j*N+i;b=j*N+(i+1)%N; f.append((a,b,b+N,a+N))
    o=mesh('shell',v,f,mat('shell',vcol=True,rough=.35))
    rng=np.random.default_rng(4); sp=rng.uniform(-1,1,(26,3)); sp/=np.linalg.norm(sp,axis=1)[:,None]
    def c(co,no):
        d=np.stack([(co[:,0])/w,(co[:,1]-by)/l,(co[:,2]-cz)/.74],1); m=np.min(np.linalg.norm(d[:,None]-sp[None],axis=2),1); return mix(hexc('#fff6e4'),hexc('#f0d3a0'),1-step(.1,.13,m))
    paint(o,c,o.data.materials[0]); s=o.modifiers.new('s','SOLIDIFY'); s.thickness=.05; s.offset=1
def sagittal(g,n0,n1,N,szs):
    """머리 꼭대기에서 등까지 가운데 선 위의 점과 바깥 방향"""
    t=g.front.tree; out=[]
    hx,hy,hz=g.head[:3]
    for i in range(N):
        a=n0+(n1-n0)*i/max(1,N-1)
        if g.quad: o=Vector((0,g.body[1],g.body[2])); L=8
        else: o=Vector((0,g.body[1]-.1,(g.body[2]+hz)/2)); L=8
        d=Vector((0,math.sin(R(a)),math.cos(R(a)))); h=t.ray_cast(o+d*L,-d)
        if h[0] is not None: out.append((h[0],(d*.6+h[1]*.4).normalized(),szs[i]))
    return out
def f_fire(g,A,grad):
    n=g.n; N=[4,6,8][n]; k=[.5,.86,1.28][n]
    sz=[k*(.62+.5*math.sin(math.pi*(i+.8)/(N+.6))) for i in range(N)]
    for i,(p,d,s) in enumerate(sagittal(g,2,[95,118,128][n],N,sz)):
        puff(p-d*.12,d+Vector((0,.35,.1)),s*1.2,s*.4,.42,A,grad)
        if n: 
            for sx in (-1,1): puff(p-d*.1+Vector((sx*.12,0,0)),d+Vector((sx*.55,.3,0)),s*.78,s*.27,.5,A,grad)
    if n==2:
        for sx in (-1,1): puff((sx*.86,g.head[1]+.1,g.head[2]+.05),(sx*1,.7,.35),.55,.17,.5,A,grad)
def f_leaf(g,A,grad):
    n=g.n; hx,hy,hz=g.head[:3]; N=[3,4,6][n]; k=[.42,.68,1.0][n]
    for i,(p,d,s) in enumerate(sagittal(g,[-6,-20,-24][n],[62,68,74][n],N,[k*(.7+.45*math.sin(math.pi*(i+.7)/N)) for i in range(N)])):
        for sx in ((-1,1) if n else (0,)): puff(p-d*.08+Vector((sx*g.body[3]*.24,0,0)),d+Vector((sx*.5,.15,0)),s*1.15,s*.44,.16,A,grad,normal=(1,0,0) if not sx else (1,sx*.3,0))
    top=Vector((0,hy,hz+g.head[5]*.94)); k=[.5,.6,.7][n]
    for sx in (-1,1): puff(top,(sx*1.0,-.1,.85),k,k*.42,.16,A,grad,normal=(0,-1,.25))
    if n==2:
        c=Vector((-.62,hy-.45,hz+.62)); d=Vector((-.45,-.62,.62)).normalized(); fl=mat('petal','#ff9cc2',.45); q=d.to_track_quat('Z','Y')
        for i in range(5): a=R(72*i); u=q@Vector((math.cos(a),math.sin(a),0)); o=ball((0,0,0),(.13,.17,.06),fl); o.data.transform(Matrix.Translation(c+d*.05+u*.15)@(q.to_matrix().to_4x4()@Matrix.Rotation(a-R(90),4,'Z')))
        ball(c+d*.09,.085,mat('pist','#ffd84a'))
def f_water(g,A,grad):
    n=g.n; hx,hy,hz=g.head[:3]; k=[.55,.82,1.12][n]
    ps=bez([(0,hy-.12,hz+.55),(0,hy-.1,hz+.6+k*.75),(0,hy+k*.55,hz+.75+k*.95),(0,hy+k*1.35,hz+.55+k*.85)],30)
    o=tube(ps,lambda t:(.27+.05*g.n)*(1-t*.62)*(1 if t<.96 else .7),A,flat=.72); ball(ps[-1],(.27+.05*n)*.36,A)
    paint(OBJ[-1],lambda c,_:mix(hexc(PAL['water'][3]),hexc(PAL['water'][3]),np.zeros(len(c))),A)
    zz=np.array([p.y for p in ps]); paint(o,lambda c,_:grad(np.clip((c[:,1]-zz.min())/(zz.max()-zz.min()),0,1)),A)
    for sx in (-1,1):
        for j,(a,l) in enumerate([(.55,1),(.05,.85),(-.4,.6)][:n+1]): puff((sx*.86,hy+.12,hz-.02-.08*j),(sx*1,.5,a),[.32,.55,.8][n]*l,[.12,.17,.22][n],.3,A,grad,normal=(0,1,.2))
    t=Vector(g.tail[-1])
    for sx in (-1,1): puff(t-Vector((0,0,.08)),(sx*.75+.15,.1,.8),[.3,.5,.72][n],[.12,.19,.27][n],.3,A,grad,normal=(0,1,0))
def f_stone(g,A,grad):
    n=g.n; hx,hy,hz=g.head[:3]; r=[1.12,1.32,1.55][n]; cy=hy+.42; cz=hz+.16
    fr=mat('frill',vcol=True,rough=.6); N=[7,9,11][n]
    parts=[((0,cy,cz),(r*.98,.17,r*.9))]
    for i in range(N): a=R(-28+236*i/(N-1)); parts.append(((r*.97*math.cos(a),cy+.02,cz+r*.89*math.sin(a)),(.2+.03*n,.15,.2+.03*n)))
    o=fuse(parts,.045,10); c0,c1=np.array(hexc('#b8754a')),np.array(hexc('#ffd9a0'))
    paint(o,lambda c,nn:mix(c0,c1,(1-step(.74,.82,np.sqrt((c[:,0]/r)**2+((c[:,2]-cz)/(r*.9))**2)))*step(0,-.4,nn[:,1])),fr)
    ho=mat('horn',vcol=True,rough=.35); L=[.42,.8,1.15][n]
    for sx in (-1,1):
        p,nn=g.front(sx*.4,hz+.5); p=p+Vector((0,.12,-.08)); ps=bez([p,p+Vector((sx*.06,-L*.35,L*.4)),p+Vector((sx*.16,-L*.55,L*1.05))],16)
        paint(tube(ps,taper(.17+.035*n,.03,.9),ho),lambda c,_,p=p:mix(hexc('#fff3dc'),hexc('#e8c794'),1-step(0,.5*L,c[:,2]-p.z)),ho)
    p,_=g.front(0,hz-.05); ps=bez([p+Vector((0,.1,-.04)),p+Vector((0,-.1,.12)),p+Vector((0,-.12,[.24,.34,.44][n]))],10); paint(tube(ps,taper([.12,.14,.17][n],.03),ho),lambda c,_:np.tile(hexc('#fff3dc'),(len(c),1)),ho)
    cr=mat('crystal',vcol=True,rough=.12,emit=.12)
    for i,(p,d,s) in enumerate(sagittal(g,[20,-2,-8][n],[40,62,72][n],[1,3,5][n],[[.34],[.46,.6,.42],[.55,.85,1.0,.8,.5]][n])):
        for j,(sx,k) in enumerate([(0,1),(-.55,.62),(.55,.66)][:1+2*(n>0)]):
            dd=(d+Vector((sx,.1,0))).normalized(); c=p-d*.1+Vector((sx*.22*s,0,0)); h=s*k; q=dd.to_track_quat('Z','Y').to_matrix().to_4x4(); v=[];f=[]
            for z,w in ((0,.2),(.72,.24),(1,.0)):
                for a in range(6): v.append((math.cos(R(60*a))*w*h,math.sin(R(60*a))*w*h,z*h))
            f=[(a+6*l,(a+1)%6+6*l,(a+1)%6+6*l+6,a+6*l+6) for l in (0,1) for a in range(6)]
            o=mesh('cr',v,f,cr,sm=False); o.data.transform(Matrix.Translation(c)@q); paint(o,lambda c,_:mix(hexc('#1fa79b'),hexc('#9ff2e4'),step(0,1,np.linspace(0,1,len(c)))),cr); b=o.modifiers.new('b','BEVEL'); b.width=.012*max(1,h*2)
def f_lava(g,A,grad):
    n=g.n; bx,by,bz,bw,bl,bh=g.body
    rock=bpy.data.materials.new('lavarock'); rock.use_nodes=True; nt=rock.node_tree; b=nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value=.6
    tc=nt.nodes.new('ShaderNodeTexCoord'); vo=nt.nodes.new('ShaderNodeTexVoronoi'); vo.feature='DISTANCE_TO_EDGE'; vo.inputs['Scale'].default_value=[2.6,2.0,1.6][n]
    ra=nt.nodes.new('ShaderNodeValToRGB'); ra.color_ramp.elements[0].position=.03; ra.color_ramp.elements[1].position=.085; ra.color_ramp.elements[0].color=hexc('#ff9a2e')+(1,); ra.color_ramp.elements[1].color=hexc('#4a3545')+(1,)
    em=nt.nodes.new('ShaderNodeValToRGB'); em.color_ramp.elements[0].position=.02; em.color_ramp.elements[1].position=.07; em.color_ramp.elements[0].color=(1,.32,.03,1); em.color_ramp.elements[1].color=(0,0,0,1)
    L=nt.links.new; L(tc.outputs['Object'],vo.inputs['Vector']); L(vo.outputs['Distance'],ra.inputs[0]); L(vo.outputs['Distance'],em.inputs[0]); L(ra.outputs[0],b.inputs['Base Color']); L(em.outputs[0],b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=1.6
    d=ball((0,by+.08,bz+bh*.16),(bw*1.13,bl*1.06,bh*1.02),rock)
    sp=mat('spike',vcol=True,rough=.5); k=[.3,.48,.68][n]; sg=lambda t:mix(hexc('#4a3545'),hexc('#ffb05c'),step(.35,1,t))
    for sx in (-1,1):
        for i in range([3,4,5][n]): 
            a=R(18+[62,46,36][n]*i); p=Vector((sx*bw*1.05*math.sin(a),by-bl*.95*math.cos(a)+.1,bz+.08)); puff(p,(sx*math.sin(a),-math.cos(a)*.6,.32),k,k*.3,.9,sp,sg)
        for i,(x,z,l) in enumerate([(.66,.62,1),(.86,.22,.75)][:1+(n>0)]): puff((sx*x,g.head[1]+.2,g.head[2]+z-.08),(sx*1,.35,.75-.5*i),[.4,.55,.72][n]*l,[.15,.18,.22][n],.85,sp,sg)
    for i,(p,dd,s) in enumerate(sagittal(g,[10,-8,-14][n],[50,62,70][n],[2,3,5][n],[k]*5)): puff(p+dd*bh*.13-dd*.05,dd+Vector((0,.3,0)),s*.95,s*.34,.9,sp,sg)
    t=Vector(g.tail[-1]); r=[.17,.3,.44][n]; ball(t+Vector((0,0,r*.5)),(r*1.15,r,r*.95),rock)
    if n: 
        for a in range(0,360,72): dd=Vector((math.cos(R(a)),math.sin(R(a))*.8,.45)); puff(t+Vector((0,0,r*.5))+dd*r*.75,dd,r*.8,r*.26,.9,sp,sg)
def f_wind(g,A,grad):
    n=g.n; hx,hy,hz=g.head[:3]; hs=g.head[3]; k=[.5,.8,1.1][n]
    ps=bez([(0,hy-.18,hz+.5),(0,hy+.05,hz+.65+k*.5),(0,hy+k*.6,hz+.7+k*.85),(0,hy+k*1.5,hz+.75+k*1.0)],26)
    o=tube(ps,lambda t:(.28+.05*n)*(1-t)**.75+.03,A,flat=.55); y=[p.y for p in ps]; paint(o,lambda c,_:grad(np.clip((c[:,1]-y[0])/(y[-1]-y[0]),0,1)),A)
    # 날개: 앞뼈와 말랑한 막
    W=[.95,1.75,2.55][n]; bz=g.body[2]+g.body[5]*.45; wm=mat('wing',vcol=True,rough=.5); bone=mat('bone','#6f95ee',.45)
    for sx in (-1,1):
        pts=[(0,0),(W*.34,W*.42),(W*.62,W*.66),(W*1.0,W*.74)]
        top=bez([(0,0,0),(W*.25,0,W*.5),(W*.6,0,W*.78),(W*1.0,0,W*.62)],18)
        lo=[]; tips=[Vector((W*1.0,0,W*.62)),Vector((W*.80,0,W*.08)),Vector((W*.48,0,-W*.16)),Vector((W*.12,0,-W*.2))]
        for a,b in zip(tips,tips[1:]):
            m=(a+b)/2+Vector((-.02,0,W*.14)); lo+=bez([a,m,b],8)[1:]
        poly=[(sx*p.x,p.z) for p in top]+[(sx*p.x,p.z) for p in lo]
        if sx<0: poly=poly[::-1]
        M4=Matrix.Translation((sx*g.body[3]*.62,.30,bz))@Euler((R(-8),0,R(sx*-16))).to_matrix().to_4x4()
        if POSE is not None: M4=M4@Matrix.Rotation(-sx*R(13)*math.sin(2*POSE),4,'Y') # 걸을 때 날개를 살짝 파닥인다
        rest=hands(g,hs)['rest']; q=getattr(g,'hand',{}).get(sx)
        if q is not None and (abs(q.x)-rest[0])**2+(q.y-rest[1])**2+(q.z-rest[2])**2>1e-4: # 날개 끝이 손 자리에 닿게 돌린다
            o0=M4.translation; d0=M4@Vector((sx*W*1.0,0,W*.62))-o0; d1=q-o0; k1=max(.62,min([1.7,1.2,1.05][n],d1.length/d0.length)); M4=Matrix.Translation(o0)@d0.rotation_difference(d1).to_matrix().to_4x4()@Matrix.Scale(k1,4)@Matrix.Translation(-o0)@M4
            g.hand[sx]=o0+d1.normalized()*d0.length*k1
        o=outline(poly,wm,.05,False,None,.02); cc=lambda c,_:mix(hexc('#ffffff'),hexc('#a9c6ff'),step(.15,1.05,np.abs(c[:,0])/W)); paint(o,cc,wm); o.data.transform(M4)
        for ps_,r in [(top,.075+.02*n)]+[(bez([top[9],(top[9]+t)/2+Vector((.04*W,0,0)),t],10),.03+.008*n) for t in tips[1:3]]:
            q=tube([Vector((sx*p.x,-.02,p.z)) for p in ps_],taper(r,r*.45),bone); q.data.transform(M4)
def f_steel(g,A,grad):
    n=g.n; hx,hy,hz=g.head[:3]; gold=mat('gold','#f2b63a',.24,1.0,coat=.4); sil=mat('silver','#dfe8f5',.2,1.0,coat=.4)
    # 투구: 머리 위쪽을 덮는 반구
    v=[];f=[];N=72;K=16
    for j in range(K+1):
        for i in range(N):
            a=2*math.pi*i/N; da=(a-1.5*math.pi+math.pi)%(2*math.pi)-math.pi; t=(R(52)+R(20)*math.exp(-(da/.30)**2)+R(10)*(math.cos(da*2)<0)*-math.cos(da*2))*(j+.15)/(K+.15)
            v.append((math.sin(t)*math.cos(a)*g.head[3]*1.05,hy+.03+math.sin(t)*math.sin(a)*g.head[4]*1.06,hz+.02+math.cos(t)*g.head[5]*1.09))
    for j in range(K):
        for i in range(N): a=j*N+i;b=j*N+(i+1)%N; f.append((a,a+N,b+N,b))
    f.append(tuple(range(N)))
    o=mesh('helm',v,f,gold); s=o.modifiers.new('s','SOLIDIFY'); s.thickness=.07; s.offset=1; b=o.modifiers.new('b','BEVEL'); b.width=.025; b.segments=3
    for sx in (-1,1): ball((sx*.52,hy-.50,hz+.66),.055,sil)
    if n:
        L=[0,.75,1.15][n]; ps=bez([(0,hy-.1,hz+.8),(0,hy-.25,hz+.9+L*.5),(0,hy+L*.25,hz+.85+L)],16); tube(ps,taper(.2+.03*n,.02,.9),sil,flat=.45)
        bx,by,bz,bw,bl,bh=g.body
        for sx in (-1,1):
            r=[0,.33,.46][n]; ball((sx*(bw*.86),-.06,bz+bh*.5),(r,r*.95,r*.8),gold,(0,sx*.5,0)); 
            if n==2: puff((sx*(bw*.86+.25),-.02,bz+bh*.5+.22),(sx*.6,.1,1),.55,.14,.8,sil)
        if n==2:
            for i in range(3): p=Vector(bez(g.tail,10)[3+2*i]); puff(p+Vector((0,.05,.32-.06*i)),(0,.4,1),.42-.06*i,.13,.6,sil)
def face(g,mood):
    """얼굴: 유리알 같은 눈, 작은 입, 볼. 화면을 바꿀 때마다 새로 붙일 수 있게 물체 목록을 돌려준다"""
    k0=len(OBJ); hx,hy,hz=g.head[:3]; n=g.n; hs=g.head[3]; line=mat('line','#2a1a22',.4)
    ey=hz+.07; ex=.50*hs
    if mood in('happy','blink'): # 웃는 눈은 위로, 깜빡이는 눈은 아래로 휜다
        for s in (-1,1):
            pts=[]
            for i in range(13): t=i/12*2-1; p,nn=g.front(s*ex+t*.2,ey-.02+.17*(1-t*t) if mood=='happy' else ey-.05-.07*(1-t*t)); pts.append(p+nn*.012)
            tube(pts,lambda t:.042,line)
            for e in (pts[0],pts[-1]): ball(e,.042,line)
    else:
        dark=mat('eye','#1c1420',.05,coat=1); iris=mat('iris',PAL.get(g.kind,(0,)*4+(g.__dict__.get('eyec','#8a5a3a'),))[4],.25,emit=.55); hi=mat('hi','#ffffff',.2,emit=1.0); wh=mat('white','#ffffff',.25)
        k=1.13 if mood=='wow' else 1
        for s in (-1,1):
            p,nn=g.front(s*ex,ey); q=(-nn).to_track_quat('Y','Z').to_matrix().to_4x4()
            def on(o,x,y,z): o.data.transform(Matrix.Translation(p)@q@Matrix.Scale(k,4)@Matrix.Translation((x,y,z)))
            on(ball((0,0,0),(.205,.075,.27),dark),0,0,0)
            on(ball((0,0,0),(.150,.03,.135),iris),0,-.052,-.095)
            on(ball((0,0,0),(.092,.03,.12),dark),0,-.068,-.04)
            on(ball((0,0,0),(.066,.03,.078),hi),-.055,-.078,.105); on(ball((0,0,0),(.03,.02,.034),hi),.07,-.082,-.10)
            if mood=='wow': on(ball((0,0,0),(.045,.02,.05),hi),.075,-.080,.10); on(ball((0,0,0),(.028,.02,.03),hi),-.07,-.082,-.13)
            if mood=='sad': # 안쪽이 올라간 걱정스러운 눈썹
                pts=[]
                for i in range(9): t=i/8*2-1; pp,nn2=g.front(s*ex+t*.17,ey+.36-s*t*.075-.02*t*t); pts.append(pp)
                tube(pts,lambda t:.024+.022*math.sin(math.pi*t),mat('brow',vcol=False,color=dk(g.skin),rough=.5))
            elif n and g.kind in PAL and mood!='wow': # 자란 공룡은 눈썹뼈가 살짝 기울어 야무지다
                a=.02+.055*n; pts=[]
                for i in range(9): t=i/8*2-1; pp,nn2=g.front(s*ex+t*.21,ey+.315+s*t*a*.55-.03*t*t); pts.append(pp+nn2*.0)
                tube(pts,lambda t:.028+.028*math.sin(math.pi*t),mat('brow',vcol=False,color=dk(g.skin),rough=.5))
    dz=g.__dict__.get('mz',-.33)*hs; w=.15
    if mood in('happy','wow'):
        p,nn=g.front(0,hz+dz-.03); q=(-nn).to_track_quat('Y','Z').to_matrix().to_4x4()
        # 활짝 벌린 입
        pts=[(-.19,.05),(-.1,.03),(0,.022),(.1,.03),(.19,.05)]+[(.19*math.cos(a),.05-.21*math.sin(a)) for a in [R(20*i) for i in range(1,9)]]
        o=outline([(x,z) for x,z in pts][::-1],mat('mouth','#8f2338',.5),.05,False,Matrix.Translation(p+nn*.005)@q,.012)
        t=ball((0,0,0),(.105,.03,.07),mat('tongue','#ff8b96',.4)); t.data.transform(Matrix.Translation(p)@q@Matrix.Translation((0,-.022,-.095)))
    else:
        pts=[]
        for i in range(15): t=i/14*2-1; p,nn=g.front(t*w,hz+dz-(.055*(1-t*t) if mood!='sad' else .05-.05*(1-t*t))); pts.append(p+nn*.006)
        tube(pts,lambda t:.022,line); [ball(e,.022,line) for e in (pts[0],pts[-1])]
        if n and g.kind in ('fire','steel') and mood!='sad':
            for s in (-1,1): p,nn=g.front(s*w*.82,hz+dz-.05); puff(p+nn*.0+Vector((0,0,.03)),(0,-.1,-1),.105,.034,.9,mat('fang','#ffffff',.25))
    if g.kind in PAL:
        for s in (-1,1): p,nn=g.front(s*.1*hs,hz-.05*hs-.03); ball(p,(.026,.02,.02),line)
    bl=mat('blush','#ff7d86',.7,coat=0)
    for s in (-1,1):
        p,nn=g.front(s*.735*hs,hz-.2*hs); q=(-nn).to_track_quat('Y','Z').to_matrix().to_4x4(); o=ball((0,0,0),(.115,.012,.07),bl); o.data.transform(Matrix.Translation(p+nn*.001)@q)
    new=OBJ[k0:]; return new
def dk(h):
    h=h.lstrip('#'); return '#'+''.join('%02x'%int(int(h[i:i+2],16)*.62) for i in (0,2,4))
VIEW={0:3.35,1:4.35,2:5.5}
def setup(g):
    ROOT_=sys.modules['mon'].ROOT; ROOT_.rotation_euler=(0,0,R(g.yaw)); bpy.context.view_layer.update()
    # 실제 화면 크기에 맞춘다
    cam=bpy.context.scene.camera; xs=[];zs=[]
    for o in OBJ:
        for c in o.bound_box: w=o.matrix_world@Vector(c); xs.append(w.x); zs.append(w.z*math.cos(R(9))+w.y*math.sin(R(9)))
    dg=bpy.context.evaluated_depsgraph_get(); X=[];Z=[]
    for o in OBJ:
        me=o.evaluated_get(dg).data; n=len(me.vertices); co=np.empty(n*3); me.vertices.foreach_get('co',co); co=co.reshape(-1,3); m=np.array(o.matrix_world); co=co@m[:3,:3].T+m[:3,3]
        X.append(co[:,0]); Z.append(co[:,2]*math.cos(R(9))+co[:,1]*math.sin(R(9)))
    X=np.concatenate(X);Z=np.concatenate(Z); return X.min(),X.max(),Z.min(),Z.max()
def fit(g,fill):
    x0,x1,z0,z1=setup(g); asp=400/425; size=max((z1-z0)/fill,(x1-x0)/asp/min(fill,.80 if g.quad else fill)); cx=(x0+x1)/2-(.03*size if g.quad and g.n==2 else 0); cz=z0+size*(.5-(.05 if g.kind in PAL and g.n else .10))
    frame(size,cx,cz/math.cos(R(9))); g.size=size; return size
FILL=[.70,.79,.88]

# ── 다른 친구들: 몸이 곧 얼굴인 동글동글한 캐릭터 ──
PALS={'flame':('#ff6a2b','#ffc24a'),'bean':('#8fd058','#e6f7b8'),'drop':('#2fc4c8','#c6f6f0'),'cloud':('#ffb3d0','#fff0f6'),'spark':('#ffd23e','#fff3b0'),'rock':('#9aa8ba','#d6dee8'),'ghost':('#e3fbf2','#ffffff'),'dragon':('#f2607a','#ffe0b5')}
def pal(kind,paint_=None):
    c0,c1=PALS[kind]
    if paint_: c0,c1=PAINT[paint_]
    g=M(); g.kind=kind; g.n=0; g.quad=False; g.yaw=-18; g.skin=c0; g.mz=-.28
    H=(0,0,1.12); hr=(1.0,.88,.94); parts=[]; add=parts.append
    feet=True; sm=14
    if kind=='flame':
        add((H,(1.0,.88,.92)))
        for ps,a,N in [([(0,.0,1.5),(.05,.0,2.4),(.35,.05,2.75),(.18,.05,3.35)],.72,18),([(-.45,0,1.5),(-.72,0,2.1),(-.6,0,2.35),(-.78,0,2.7)],.45,14),([(.5,.05,1.5),(.85,.05,1.95),(.72,.05,2.2),(.92,.05,2.45)],.42,14)]:
            for i,q in enumerate(bez(ps,N)): add((q,max(.05,a*(1-i/N)**.85)))
    elif kind=='drop':
        add((H,(1.02,.9,.94)))
        for i,q in enumerate(bez([(0,0,1.4),(0,0,2.4),(.02,.02,2.6),(.2,.06,3.1)],18)): add((q,max(.05,.86*(1-i/18)**1.0)))
    elif kind=='cloud':
        for c,r_ in [((0,0,1.0),(1.0,.8,.8)),((-.75,.08,.85),.62),((.75,.08,.85),.62),((-.5,.1,1.55),.6),((.55,.1,1.5),.58),((0,.12,1.85),.62),((0,.45,1.2),.7)]: add((c,r_))
    elif kind=='spark':
        feet=False; H=(0,0,1.45); hr=(.85,.5,.85)
        add(((0,0,1.4),(.9,.55,.88)))
        for i in range(5):
            a=R(90+72*i)
            for k in range(9): t=k/8; add(((math.cos(a)*(.4+1.0*t),0,1.45+math.sin(a)*(.4+.95*t)),(.52*(1-t)+.21*t,.42*(1-t)+.2*t,.52*(1-t)+.21*t)))
        sm=22
    elif kind=='ghost':
        feet=False; H=(0,0,1.45); hr=(.98,.86,.98); add(((0,0,1.5),(.96,.84,.98)))
        for i in range(9): z=.55+i*.1; add(((0,0,z),(.98,.86,.32)))
        for i in range(8): a=R(45*i+22); add(((math.cos(a)*.7,math.sin(a)*.58,.36),(.29,.27,.34)))
        for s in (-1,1): add(((s*1.02,-.25,1.05),(.26,.2,.18),(0,s*.5,0)))
    else: add((H,(1.04,.92,.92)))
    if kind=='rock': add(((.12,0,.8),(1.1,.95,.68)))
    if kind=='dragon':
        for i,q in enumerate(bez([(0,.7,.55),(.4,1.5,.35),(1.2,1.4,.5),(1.35,1.0,1.1)],16)): add((q,.36*(1-i/16)+.07))
    if feet:
        for s in (-1,1): add(((s*.42,-.28,.2),(.27,.36,.2))); 
        if kind!='cloud':
            for s in (-1,1): add(((s*(1.02 if kind!='rock' else 1.14),-.3,.88),(.2,.17,.24),(0,s*-.6,0)))
    body=fuse(parts,.045 if kind!='rock' else .09,sm if kind!='rock' else 5)
    skin=mat('skin',vcol=True,rough=.5 if kind!='rock' else .75,coat=.25,emit=.22 if kind in('flame','spark') else 0)
    a,b=np.array(hexc(c0)),np.array(hexc(c1)); hx,hy,hz=H
    def col(c,nn):
        t=(1-step(.55,.95,np.sqrt((c[:,0]/.72)**2+((c[:,2]-hz+.42)/.5)**2)))*step(-.1,-.5,nn[:,1])*.92; base=mix(a,a*.72,step(.3,-.8,nn[:,2])*.35)
        if kind=='flame': base=mix(b,a,step(.7,2.0,c[:,2])); base=mix(base,np.array(hexc('#f0412b')),step(2.0,3.4,c[:,2])); 
        if kind=='drop' : base=mix(a*.85,a,step(.3,2.4,c[:,2]))
        if kind=='ghost': base=mix(a,np.array(hexc('#a7e8d2')) if not paint_ else a*.7,step(1.2,.2,c[:,2]))
        return base*(1-t[:,None])+(np.array(hexc('#ffe9a8')) if kind=='flame' else b)*t[:,None]
    paint(body,col,skin); g.front=caster(body); g.head=H+hr; g.body=(0,0,.7,.9,.8,.6); g.neck=(0,0,hz-.62,hr[0]*.84); g.eyec={'spark':'#e08a1a','rock':'#2fb5a5','ghost':'#3fae93','dragon':'#ff9d2e','bean':'#4fbf6a','drop':'#2f8fd0','cloud':'#e0609a','flame':'#e8622a'}[kind]; g.feet=[]; g.lr=.2
    if kind in('bean',):
        A=mat('acc',vcol=True); gr=lambda t:mix(hexc('#4fae3f'),hexc('#b9ec7f'),t); tube(bez([(0,0,1.9),(0,0,2.25),(.04,0,2.45)],8),.07,mat('stem','#5a9a3c'))
        for s,l in ((-1,.95),(1,.85)): puff((.04,0,2.4),(s,-.05,.55),l,l*.36,.18,A,gr,normal=(0,-1,.35),bend=s*-.15)
    if kind=='rock':
        cr=mat('crystal',vcol=True,rough=.12,emit=.12)
        for x,y,ax,h in [(0,.1,(0,.1,1),1.0),(-.42,.12,(-.5,.1,1),.72),(.42,.12,(.5,.1,1),.78),(.05,.5,(.1,.6,1),.6)]:
            q=Vector(ax).normalized().to_track_quat('Z','Y').to_matrix().to_4x4(); v=[(math.cos(R(60*i))*w*h,math.sin(R(60*i))*w*h,z*h) for z,w in ((0,.2),(.72,.25),(1,0)) for i in range(6)]; f=[(i+6*l,(i+1)%6+6*l,(i+1)%6+6*l+6,i+6*l+6) for l in (0,1) for i in range(6)]
            o=mesh('cr',v,f,cr,sm=False); o.data.transform(Matrix.Translation((x,y,1.72))@q); paint(o,lambda c,_:mix(hexc('#1fa79b'),hexc('#9ff2e4'),np.linspace(0,1,len(c))),cr)
    if kind=='dragon':
        ho=mat('horn','#ffd98a',.35); wm=mat('wing','#9a3f8f',.5)
        for s in (-1,1):
            tube(bez([(s*.48,.05,1.75),(s*.75,.05,2.2),(s*.6,.05,2.62)],14),taper(.2,.03),ho)
            pts=[(0,0),(.35,.5),(1.05,.85),(.98,.3),(.72,.36),(.6,.0),(.36,.12),(.2,-.12)]; pts=[(s*x,z) for x,z in pts]; o=outline(pts if s<0 else pts[::-1],wm,.09,False,Matrix.Translation((s*.8,.42,1.1))@Matrix.Rotation(R(s*-18),4,'Z'),.03)
        for i,z in enumerate((1.98,1.75)): puff((0,.05+.42*i,z),(0,.5,1),.36,.14,.7,wm)
    return g
# ── 옷 ──
def wear(g,id):
    """캐릭터 몸에 맞춰 옷을 만든다. OBJ에 섞이지 않게 나중에 갈라낸다"""
    k0=len(OBJ); hx,hy,hz,rx,ry,rz=g.head; nx,ny,nz,nr=g.neck; F=g.front; tree=F.tree
    def ring(z,lift=.05,y0=ny,N=72,tilt=0):
        out=[]
        for i in range(N):
            a=2*math.pi*i/N; d=Vector((math.cos(a),math.sin(a),tilt*math.sin(a))).normalized(); h=getattr(g,'ringtree' if id=='scarf' else 'resttree',tree).ray_cast(Vector((0,y0,z))+d*6,-d); r=((h[0]-Vector((0,y0,z))).length if h[0] else nr); out.append(r)
        out=[min(r,nr*1.75) for r in out]
        for _ in range(8): out=[(out[i-1]+2*out[i]+out[(i+1)%N])/4 for i in range(N)]
        return [Vector((0,y0,z))+Vector((math.cos(2*math.pi*i/N),math.sin(2*math.pi*i/N),tilt*math.sin(2*math.pi*i/N)))*(r+lift) for i,r in enumerate(out)]
    def loop(ps,r,m,flat=1): return tube(ps+[ps[0],ps[1]],r,m,flat=flat)
    fz=nz; ps=None
    if id in('scarf','bow','star','cape'):
        lift={'scarf':.05,'bow':.0,'star':.02,'cape':.04}[id]; ps=ring(fz,lift,tilt=.28 if g.quad else .12); N=len(ps); front=min(ps,key=lambda p:p.y); 
    if id=='scarf':
        m=mat('scarf',vcol=True,rough=.85,coat=0); r=.15*max(1,nr/.75); o=loop(ps,r,m); red,wh=np.array(hexc('#ea3a4e')),np.array(hexc('#fff1e6'))
        paint(o,lambda c,_:np.tile(red,(len(c),1)),m); i=min(range(N),key=lambda i:(ps[i]-(front+Vector((.36,.1,0)))).length); p=ps[i]+Vector((0,-r*.7,0)); k=1 if g.kind in PAL else .55; q=tube(bez([p,p+Vector((.05,-.14,-.2*k)),p+Vector((.12,-.12,-.42*k)),p+Vector((.14,-.05,-.66*k))],16),lambda t:.13+.05*t,m,flat=.45); paint(q,lambda c,_:mix(red,wh,((c[:,2]<p.z-.40*k)&(c[:,2]>p.z-.52*k)).astype(float)),m); ball(p,r*1.05,mat('knot','#d52f43',.85,coat=0))
    if id=='bow':
        m=mat('bow','#2f6df0',.45); p=front+Vector((0,-.10,.02))
        for s in (-1,1): ball(p+Vector((s*.21,0,.0)),(.24,.10,.17),m,(0,s*.12,0)); ball(p+Vector((s*.33,-.01,0)),(.10,.09,.20),m)
        ball(p+Vector((0,-.05,0)),(.10,.10,.115),mat('bowk','#1c4fc8',.4))
    if id=='star':
        gold=mat('gold','#f2b63a',.22,1.0); loop(ps,.032,gold); p=front+Vector((0,.04 if ACT and g.n==0 else -.07,-.24)); outline(star2(.24,.56)[::-1],gold,.1,False,Matrix.Translation(p)@Matrix.Rotation(R(-12),4,'X'),.03)
    if id=='cape':
        m=mat('cape','#7443d8',.6); m.use_backface_culling=False; L=[.8,1.15,1.6][g.n] if g.kind in PAL else .95; v=[];f=[];K=12; idx=[i for i in range(N) if ps[i].y>ny-.12*nr]; idx.sort(key=lambda i:math.atan2(ps[i].y-ny+.12*nr,ps[i].x)); C=len(idx)
        for j in range(K+1):
            t=j/K
            for q,i in enumerate(idx):
                a=q/(C-1); fold=.05*t*math.sin(a*math.pi*9); d=(ps[i]-Vector((0,ny,ps[i].z))).normalized()
                if g.quad: e=ps[i]+Vector((d.x*(.35*t+fold),L*1.15*t*max(0,math.sin(a*math.pi))**.6+.1*t,.0)); bz,bh=g.body[2],g.body[5]; top=g.body[2]+g.body[5]*1.12*math.sqrt(max(0,1-(min(1,abs(e.x)/(g.body[3]*1.3)))**2)); e.z=ps[i].z*(1-min(1,t*2.2))+top*min(1,t*2.2) if abs(a-.5)<.5 else e.z
                else: e=ps[i]+d*(.42*t+fold)*nr*1.2+Vector((0,.22*t,-L*t))
                v.append(e)
        for j in range(K):
            for q in range(C-1): a=j*C+q; f.append((a,a+1,a+C+1,a+C))
        o=mesh('cape',v,f,m); s=o.modifiers.new('s','SOLIDIFY'); s.thickness=.05; o.modifiers.new('ss','SUBSURF').render_levels=1; gold=mat('gold','#f2b63a',.22,1.0); loop(ps,.06,gold); ball(front+Vector((0,-.05,0)),(.12,.07,.12),gold)
    ey=hz+.07; ex=.50*(rx if g.kind in PAL else 1.0); 
    if g.kind=='spark': ex=.40
    if id in('glasses','shades','starry'):
        for s in (-1,1):
            p,nn=F(s*ex,ey); nn=(nn+Vector((0,-1.0,0))).normalized(); q=(-nn).to_track_quat('Y','Z').to_matrix().to_4x4(); T=Matrix.Translation(p+nn*.17)@q
            if id=='glasses': o=tube([Vector((math.cos(2*math.pi*i/48)*.325,0,math.sin(2*math.pi*i/48)*.33)) for i in range(50)],.042,mat('frame','#4a2f22',.25)); o.data.transform(T)
            if id=='shades': outline([(-.34,.2),(.34,.2),(.35,.02),(.24,-.2),(.02,-.27),(-.22,-.2),(-.35,.02)][::-1],mat('lens','#10131d',.06,coat=1),.09,False,T,.045)
            if id=='starry':
                outline(star2(.47,.6)[::-1],mat('pink','#ff5fa2',.3),.09,False,T,.035); outline(star2(.30,.6)[::-1],mat('lens2','#6b2f7a',.06,coat=1),.05,False,T@Matrix.Translation((0,-.045,0)),.015)
        m=mat('frame','#4a2f22',.25) if id=='glasses' else mat('lens','#10131d',.06,coat=1) if id=='shades' else mat('pink','#ff5fa2',.3)
        a,_=F(-ex*.38,ey+.08); b,_=F(ex*.38,ey+.08); c,_=F(0,ey+.12); up=Vector((0,-.17,0)); tube(bez([a+up,c+up,b+up],8),.04,m)
        for s in (-1,1): # 다리
            a,na=F(s*(ex+.30),ey+.05); tube([a+Vector((s*.02,-.13,.02)),Vector((s*(rx+.05),hy-.25,ey+.06)),Vector((s*(rx+.05),hy+.1,ey+.05))],.035,m)
    top=tree.ray_cast(Vector((0,hy-.1,hz+6)),Vector((0,0,-1)))[0]
    tz=hz+rz*1.0 if g.kind!='ghost' else hz+1.0
    if g.kind in('flame','drop'): tz=hz+.92
    if g.kind=='cloud': tz=2.42
    if g.kind=='spark': tz=2.45
    if g.kind=='rock': tz=2.02
    if id=='cap':
        m=mat('cap','#2f7df6',.7,coat=0); d=mat('capd','#1b56c4',.7,coat=0); k=.86*rx if g.kind!='spark' else .62; z0=tz-.52*k-.02; y=hy-.02
        v,f=ball_data((0,y,z0),(k,k*.94,k*.86),None,56,32); f=[x for x in f if all(v[i][2]>=z0-.02 for i in x)]; o=mesh('cap',v,f,m); s=o.modifiers.new('s','SOLIDIFY'); s.thickness=.06; s.offset=1
        N=40; v=[];f=[]
        for j in range(9):
            for i in range(N+1): a=math.pi*(1+i/N); t=j/8; w=k*(1.02+.0*t); v.append((math.cos(a)*w*(1-.06*t),y+math.sin(a)*(k*.95+.85*k*t*abs(math.sin(a))**.7),z0+.02-.10*t*t+.05*math.cos(a)**2*0-.05*abs(math.cos(a))*t))
        for j in range(8):
            for i in range(N): a=j*(N+1)+i; f.append((a,a+1,a+N+2,a+N+1))
        o=mesh('visor',v,f,d); s=o.modifiers.new('s','SOLIDIFY'); s.thickness=.06; ball((0,y,z0+k*.9),.08,d)
    if id=='phones':
        w=(rx if g.kind!='spark' else .95)+.1; dk_=mat('band','#3a4256',.35); gr=mat('cup','#14b88a',.4); y=hy+.05; z=hz+.0
        tube([Vector((math.cos(a)*w,y,z+math.sin(a)*(tz-hz+.16))) for a in [math.pi*i/40 for i in range(41)]],.075,dk_)
        for s in (-1,1): ball((s*(w+.04),y,z),(.17,.30,.34),gr); ball((s*(w+.17),y,z),(.07,.19,.22),mat('cup2','#e8fff7',.4))
    if id=='grad':
        m=mat('gradc','#2b3350',.6,coat=.1); k=.66*rx if g.kind!='spark' else .5; z0=tz-.2
        tube([Vector((0,hy,z0)),Vector((0,hy,z0+.17)),Vector((0,hy,z0+.34))],lambda t:k,m,n=48)
        a=k*1.72; o=outline([(-a/2*1.35,-a/2*1.35),(a/2*1.35,-a/2*1.35),(a/2*1.35,a/2*1.35),(-a/2*1.35,a/2*1.35)],m,.09,False,Matrix.Translation((0,hy,z0+.4))@Matrix.Rotation(R(8),4,'X')@Matrix.Rotation(R(45),4,'Z')@Matrix.Rotation(R(90),4,'X'),.03)
        y_=mat('tas','#ffc83d',.6); c=Vector((0,hy,z0+.47)); e=c+Vector((-.62*a,-.42*a,-.06)); tube(bez([c,(c+e)/2+Vector((0,0,.03)),e],10),.03,y_); tube([e,e+Vector((0,-.02,-.2)),e+Vector((0,-.02,-.46))],lambda t:.035+.07*t,y_); ball(c,.07,y_)
    if id=='crown':
        gold=mat('gold','#f7b92e',.2,1.0); k=.60*rx if g.kind!='spark' else .42; z0=tz-.22; N=90; v=[]
        for i in range(N):
            a=2*math.pi*i/N; u=(i/N*7)%1; h=.30+.36*(1-abs(u*2-1))**1.1; fl=1+.16*h
            v+= [(math.cos(a)*k,hy+math.sin(a)*k*.95,z0),(math.cos(a)*k*fl,hy+math.sin(a)*k*.95*fl,z0+h)]
        f=[(2*i,(2*i+2)%(2*N),(2*i+3)%(2*N),2*i+1) for i in range(N)]; o=mesh('crown',v,f,gold); s=o.modifiers.new('s','SOLIDIFY'); s.thickness=.07; s.offset=0; b=o.modifiers.new('b','BEVEL'); b.width=.02; b.segments=3
        loop([Vector((math.cos(2*math.pi*i/60)*k*1.02,hy+math.sin(2*math.pi*i/60)*k*.97,z0+.05)) for i in range(60)],.06,gold)
        for i in range(7): a=2*math.pi*(i+.5)/7; ball((math.cos(a)*k*1.11,hy+math.sin(a)*k*.95*1.11,z0+.69),.075,gold); ball((math.cos(a)*k*1.07,hy+math.sin(a)*k*1.02,z0+.24),(.075,.075,.09),mat('gem'+str(i%2),['#f0365f','#2f9df0'][i%2],.08,coat=1))
    new=OBJ[k0:]; del OBJ[k0:]
    for o in new: # 바닥 아래로 내려가지 않게
        for v in o.data.vertices:
            if v.co.z<.06: v.co.z=.06+(v.co.z-.06)*.05
    return new
