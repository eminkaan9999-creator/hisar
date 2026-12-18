import sqlite3,sys,gzip,collections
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
        else: raise Exception('w')
        if f==3:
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
c=sqlite3.connect(sys.argv[1])
TUT={'building','poi','housenumber'}
say=0;boy=0;gzb=0;hepsi=0;kat=collections.Counter()
for z,x,r,d in c.execute('select zoom_level,tile_column,tile_row,tile_data from tiles where zoom_level=14'):
    if d[:2]==b'\x1f\x8b': d=gzip.decompress(d)
    hepsi+=1
    K=[k for k in katmanlar(d) if k[0] in TUT and k[1]>0]
    if not K: continue
    yeni=b''.join(k[2] for k in K)
    say+=1;boy+=len(yeni);gzb+=len(gzip.compress(yeni,6))
    for k in K: kat[k[0]]+=len(k[2])
print('z14 ayrıntı karosu=%d / %d  açık=%.0fMB gz=%.0fMB'%(say,hepsi,boy/1e6,gzb/1e6))
print({k:round(v/1e6) for k,v in kat.items()})
