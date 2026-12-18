import sqlite3,sys,gzip,collections
c=sqlite3.connect(sys.argv[1])
say=collections.Counter();boy=collections.Counter();gz=collections.Counter()
z14=[]
for z,x,r,d in c.execute('select zoom_level,tile_column,tile_row,tile_data from tiles'):
    g=len(d)
    if d[:2]==b'\x1f\x8b': d=gzip.decompress(d)
    say[z]+=1;boy[z]+=len(d);gz[z]+=g
    if z==14: z14.append(len(d))
for z in sorted(say): print('z%d karo=%d acik=%.0fMB gz=%.0fMB'%(z,say[z],boy[z]/1e6,gz[z]/1e6))
z14.sort(reverse=True)
t=sum(z14)
for esik in (2000,5000,10000,20000,50000):
    s=[v for v in z14 if v>=esik]; print('z14 >=%dB: karo=%d toplam=%.0fMB'%(esik,len(s),sum(s)/1e6))
print('z14 en büyük', z14[:5], 'ortanca', z14[len(z14)//2])
