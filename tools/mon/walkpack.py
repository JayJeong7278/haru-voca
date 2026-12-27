# 걷는 그림을 한 장으로 모은다. python walkpack.py steel0 ... → mon/<버전>/w-*.webp
import sys,os,glob
from PIL import Image
H=os.path.dirname(os.path.abspath(__file__)); OUT=glob.glob(H+'/../../mon/*')[0]+'/'
for F in sys.argv[1:]:
    D=H+'/out/walk/'+F+'/'
    for k in sorted({x.split('-')[0] for x in os.listdir(D)}):
        q=Image.new('RGBA',(240*8,240*5))
        for d in range(5):
            for f in range(8): q.paste(Image.open(f'{D}{k}-{d}{f}.png').convert('RGBA'),(f*240,d*240))
        n=OUT+'w-'+F+('' if k=='base' else ('-' if k in('blue','violet') else '_')+k)+'.webp'; q.save(n,quality=80,method=6,alpha_quality=85); print(os.path.basename(n),os.path.getsize(n)//1024,'KB')
