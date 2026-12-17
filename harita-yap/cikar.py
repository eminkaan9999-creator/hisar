# mbtiles -> z/x/y.pbf dosyaları (gzip açılmış) + liste + özet
import sqlite3,sys,os,gzip,json,collections
db,cik=sys.argv[1],sys.argv[2];os.makedirs(cik,exist_ok=True)
c=sqlite3.connect(db);say=collections.Counter();boy=collections.Counter();L=[]
meta=dict(c.execute('select name,value from metadata').fetchall())
for z,x,r,d in c.execute('select zoom_level,tile_column,tile_row,tile_data from tiles'):
    y=(1<<z)-1-r
    if d[:2]==b'\x1f\x8b':d=gzip.decompress(d)
    p=os.path.join(cik,str(z),str(x));os.makedirs(p,exist_ok=True)
    open(os.path.join(p,'%d.pbf'%y),'wb').write(d);say[z]+=1;boy[z]+=len(d);L.append('%d/%d/%d'%(z,x,y))
open(os.path.join(cik,'liste.txt'),'w').write('\n'.join(L))
oz={'karo':sum(say.values()),'bayt':sum(boy.values()),'kademe':{z:[say[z],boy[z]] for z in sorted(say)},'meta':{k:meta[k] for k in meta if k!='json'},'katmanlar':[v['id'] for v in json.loads(meta.get('json','{}')).get('vector_layers',[])]}
json.dump(oz,open(os.path.join(cik,'ozet.json'),'w'),ensure_ascii=False,indent=1);print(json.dumps(oz,ensure_ascii=False)[:1500])
