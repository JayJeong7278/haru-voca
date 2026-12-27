# out/*.png를 잘라 village/1/*.webp로 만들고, 자리를 src/village-map.js에 적는다 (그림을 새로 뽑으면 폴더 번호를 올린다)
import json,os
import numpy as np
from PIL import Image
CUT=46
H=os.path.dirname(os.path.abspath(__file__)); O=H+'/out/'; V=H+'/../../village/1/'; os.makedirs(V,exist_ok=True)
at=json.load(open(O+'at.json')); box={}
for f in sorted(os.listdir(O)):
    if not f.endswith('.png'): continue
    n=f[:-4]; im=Image.open(O+f).convert('RGBA')
    if n not in('land','fire','sail','bud'): # 그림자 조각의 옅은 바탕을 걷어 내서 네모난 테두리가 보이지 않게 한다
        a=np.asarray(im).astype(float).copy(); ys,xs=np.where(a[...,3]>0); y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1
        yy,xx=np.mgrid[0:a.shape[0],0:a.shape[1]]; e=np.minimum.reduce([yy-y0,y1-1-yy,xx-x0,x1-1-xx]).clip(0,24)/24
        dark=a[...,:3].max(axis=2)<40; q=((a[...,3]-CUT)/(255-CUT)*255).clip(0)*e; a[...,3]=np.where(dark&(a[...,3]<200),q,a[...,3]); im=Image.fromarray(a.round().astype('uint8'))
    b=im.getchannel('A').point(lambda a:255 if a>5 else 0).getbbox()
    if n=='sail':
        cx,cy=im.width/2,im.height/2; r=max(cx-b[0],b[2]-cx,cy-b[1],b[3]-cy)+2; b=tuple(round(v) for v in(cx-r,cy-r,cx+r,cy+r))
    im.crop(b).save(V+n+'.webp',quality=86,method=6,alpha_quality=90)
    box[n]=[round(b[0]/im.width,4),round(b[1]/im.height,4),round((b[2]-b[0])/im.width,4),round((b[3]-b[1])/im.height,4)]
for f in sorted(os.listdir(O+'wood')): # 단어 숲의 나무: 바닥을 맞춰 정사각형으로
    im=Image.open(O+'wood/'+f).convert('RGBA'); b=im.getchannel('A').point(lambda a:255 if a>8 else 0).getbbox(); q=Image.new('RGBA',(320,320)); q.paste(im.crop((0,b[1],320,b[3])),(0,320-(b[3]-b[1]))); q.save(V+'w-'+f[:-4]+'.webp',quality=86,method=6,alpha_quality=90)
for f in sorted(os.listdir(O+'egg')): im=Image.open(O+'egg/'+f).convert('RGBA'); im.crop(im.getchannel('A').point(lambda a:255 if a>8 else 0).getbbox()).resize((300,384),Image.LANCZOS).save(V+'e-'+f[:-4]+'.webp',quality=88,method=6,alpha_quality=92) # 공룡알
for f in sorted(os.listdir(O+'big')): im=Image.open(O+'big/'+f).convert('RGBA'); im=im.crop(im.getchannel('A').point(lambda a:255 if a>8 else 0).getbbox()); im.thumbnail((520,520),Image.LANCZOS); im.save(V+'g-'+f[:-4]+'.webp',quality=88,method=6,alpha_quality=90) # 축하 화면
for f in sorted(os.listdir(O+'prop')): im=Image.open(O+'prop/'+f).convert('RGBA'); im=im.crop(im.getchannel('A').point(lambda a:255 if a>8 else 0).getbbox()); im.thumbnail((120,120),Image.LANCZOS); im.save(V+'p-'+f[:-4]+'.webp',quality=86,method=6,alpha_quality=90) # 공룡이 쓰는 물건
open(H+'/../../src/village-map.js','w').write('// tools/village/pack.py가 만든다. BOX: [왼쪽, 위, 너비, 높이], AT: 발 디딘 자리 [가로, 세로]. 모두 그림 크기에 대한 비율.\nexport const BOX = '+json.dumps(box)+';\nexport const AT = '+json.dumps(at)+';\n')
