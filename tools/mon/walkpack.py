# 걷는 그림과 행동 그림을 한 장씩으로 모은다. python walkpack.py steel0 ... → mon/<버전>/w-*.webp, a-*.webp
# 행동 그림의 손·물건 자리는 화면에 적힌 값을 src/acts.js의 HOLD에 옮긴다.
import sys,os,glob,json
from PIL import Image
H=os.path.dirname(os.path.abspath(__file__)); OUT=glob.glob(H+'/../../mon/*')[0]+'/'
for F in sys.argv[1:]:
    for part,letter,rows in(('walk','w',5),('act','a',9)):
        D=H+'/out/'+part+'/'+F+'/'
        if not os.path.isdir(D): continue
        for k in sorted({x.split('-')[0] for x in os.listdir(D)}):
            q=Image.new('RGBA',(240*8,240*rows))
            for d in range(rows):
                for f in range(8): q.paste(Image.open(f'{D}{k}-{d}{f}.png').convert('RGBA'),(f*240,d*240))
            n=OUT+letter+'-'+F+('' if k=='base' else ('-' if k in('blue','violet') else '_')+k)+'.webp'; q.save(n,quality=80,method=6,alpha_quality=85); print(os.path.basename(n),os.path.getsize(n)//1024,'KB')
    I={}; [I.update(json.load(open(f))) for f in glob.glob(H+'/out/act/'+F+'-*.json')]
    if '54' in I: print('HOLD',F,{'log':I['02']['prop'],'fruit':I['30']['prop'],'spout':I['54']['spout']})
