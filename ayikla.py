# z14 karolarından yalnız building, poi, housenumber katmanları (gzip açık); içinde öğe olmayan karo yazılmaz
import sqlite3,sys,gzip,os,json
def varint(b,i):
    r=s=0
    while True:
        x=b[i];i+=1;r|=(x&0x7f)<<s;s+=7
        if x<0x80: return r,i
def katmanlar(b):
    i=0;out=[]
    while i<len(b):
        s0=i;k,i=varint(b,i);f,w=k>>3,k&7
        if w==2:
            n,i=varint(b,i);v=b[i:i+n];i+=n
        elif w==0: _,i=varint(b,i);v=None
        elif w==5: i+=4;v=None
        elif w==1: i+=8;v=None
        if f==3 and v is not None:
            j=0;ad=None;nf=0
            while j<len(v):
                kk,j=varint(v,j);ff,ww=kk>>3,kk&7
                if ww==2:
                    nn,j=varint(v,j)
                    if ff==1: ad=v[j:j+nn].decode()
                    if ff==2: nf+=1
                    j+=nn
                elif ww==0: _,j=varint(v,j)
                elif ww==5: j+=4
                elif ww==1: j+=8
            out.append((ad,nf,b[s0:i]))
    return out
TUT={'building','poi','housenumber','place','mountain_peak','transportation_name'}
c=sqlite3.connect(sys.argv[1]);kok=sys.argv[2];say=0;boy=0
for z,x,r,d in c.execute('select zoom_level,tile_column,tile_row,tile_data from tiles where zoom_level=14'):
    y=(1<<z)-1-r
    if d[:2]==b'\x1f\x8b': d=gzip.decompress(d)
    K=[k for k in katmanlar(d) if k[0] in TUT and k[1]>0]
    if not K: continue
    yeni=b''.join(k[2] for k in K)
    p=os.path.join(kok,'14',str(x));os.makedirs(p,exist_ok=True)
    open(os.path.join(p,'%d.pbf'%y),'wb').write(yeni);say+=1;boy+=len(yeni)
json.dump({'kademe':14,'karo':say,'bayt':boy,'katmanlar':sorted(TUT)},open(os.path.join(kok,'ozet14.json'),'w'))
print('z14 ayrıntı',say,'karo',round(boy/1e6),'MB')
# Sayfa sitesi 1 GB sınırı: ayrıntı katmanı 330 MB'ı geçerse yayınlanmaz
if boy > 330e6:
    print('ÇOK BÜYÜK, yayınlanmıyor'); sys.exit(3)
