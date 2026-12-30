"""Takes the openings of the artworks (chosen by hand in ~/silla-rooms) into this site:
assets/openings.json  picture id -> its opening, its wall, its sign      assets/openings.webp  the shapes
img/deep/<id>.webp    the large pictures one flies through."""
import json,os,sys,shutil
from PIL import Image
H=os.path.expanduser('~/'); O=H+'silla-rooms/'; R=os.path.abspath(os.path.dirname(__file__)+'/../..')+'/'
sys.path.insert(0,O+'_source'); from rooms import rooms
D=json.loads(open(O+'index.html').read().split('id="data">')[1].split('</script>')[0]); L=rooms()
C=json.load(open(R+'content.json')); ids=[w['id'] for e in json.load(open(O+'_source/content.json'))['exhibitions'] for w in e['works']]
art=[(i,d,r) for i,(d,r) in enumerate(zip(D,L)) if r['ch']=='Art' and r['kind']=='work']
old=Image.open(O+'media/openings.webp').convert('RGB'); T=128; N=10; out={}; at=Image.new('RGB',(T*N,T*N),(0,0,0))
def tile(k,i): at.paste(old.crop((i%12*T,i//12*T,i%12*T+T,i//12*T+T)),(k%N*T,k//N*T))
def put(k,i,d,key): tile(k,i); out[key]={'n':k,**{x:d[x] for x in('asp','c','s','aim','inr','g','w','a','b','e','ink')}}
put(0,0,D[0],'arch')
for k,(i,d,r) in enumerate(art):
    key=ids[k] if k<len(ids) else os.path.splitext(os.path.basename(r['src']))[0]
    assert key in r['src'] or k<len(ids); put(k+1,i,d,key)
    shutil.copyfile(f"{O}media/l/{d['id']}.webp",f'{R}img/deep/{key}.webp')
    s=C['size'].get(key)
    if s and abs(s[1]/s[0]-d['asp'])>.01: print('other shape',key,s,d['asp'])
at.save(R+'assets/openings.webp',lossless=True,exact=True); json.dump(out,open(R+'assets/openings.json','w'),separators=(',',':'),ensure_ascii=False)
# the drawings, as a group of their own
dr=[r['src'] for _,_,r in art[len(ids):]]; made=[]
for n,p in enumerate(dr):
    i=os.path.splitext(os.path.basename(p))[0]; im=Image.open(p).convert('RGB'); made.append({'id':i,'t':f'Drawing {n+1}','d':''})
    for px in(900,1800): c=im.copy(); c.thumbnail((px,px),Image.LANCZOS); c.save(f'{R}img/{i}-{px}.jpg',quality=86,optimize=True); C['size'].setdefault(i,list(c.size))
    c=im.copy(); c.thumbnail((4000,96),Image.LANCZOS); c.save(f'{R}img/t/{i}.jpg',quality=82)
    k=max(1200/im.width,630/im.height); c=im.resize((round(im.width*k),round(im.height*k)),Image.LANCZOS); x=(c.width-1200)//2;y=(c.height-630)//2; c.crop((x,y,x+1200,y+630)).save(f'{R}img/share/{i}.jpg',quality=84)
if not any(e['slug']=='drawings' for e in C['exhibitions']):
    C['exhibitions'].append({'slug':'drawings','name':'Drawings','year':'','place':'','ground':'art','cover':made[0]['id'],'wall':made[0]['id'],'works':made})
    open(R+'content.json','w').write(json.dumps(C,ensure_ascii=False,indent=1)+'\n')
print(len(art),'openings')
