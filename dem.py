# Türkiye yükselti karoları: terrarium PNG indir, 1 m'ye yuvarla (mavi kanal 0), kayıpsız WebP yaz.
# Kullanım: dem.py cikti ZMAX ZOLC  (0..ZMAX yazılır; ZOLC kademesi yalnız boyut için ölçülür)
import sys,os,math,asyncio,io,aiohttp,numpy as np
from PIL import Image
out,zmax,zolc=sys.argv[1],int(sys.argv[2]),int(sys.argv[3])
B=(25.0,35.5,45.5,42.5)
def t(z,lat,lon):
    n=2**z;return int((lon+180)/360*n),int((1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n)
def is_(z):
    x0,y0=t(z,B[3],B[0]);x1,y1=t(z,B[1],B[2])
    return [(z,x,y) for x in range(x0,x1+1) for y in range(y0,y1+1)]
def donustur(b):
    a=np.asarray(Image.open(io.BytesIO(b)).convert('RGB')).astype(np.float64)
    h=a[...,0]*256+a[...,1]+a[...,2]/256-32768
    h=np.clip(np.round(h),-500,9000)+32768
    o=np.zeros(a.shape,np.uint8);o[...,0]=(h//256).astype(np.uint8);o[...,1]=(h%256).astype(np.uint8)
    s=io.BytesIO();Image.fromarray(o,'RGB').save(s,'WEBP',lossless=True,quality=100,method=6);return s.getvalue()
async def main():
    toplam={};sem=asyncio.Semaphore(32)
    async with aiohttp.ClientSession() as S:
        async def bir(z,x,y,yaz):
            u=f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'
            async with sem:
                for d in range(5):
                    try:
                        async with S.get(u,timeout=aiohttp.ClientTimeout(total=60)) as r:
                            if r.status!=200: return
                            b=await r.read();break
                    except Exception: await asyncio.sleep(2)
                else: return
            w=await asyncio.get_running_loop().run_in_executor(None,donustur,b)
            toplam[z]=toplam.get(z,0)+len(w)
            if yaz:
                p=f'{out}/dem/{z}/{x}';os.makedirs(p,exist_ok=True);open(f'{p}/{y}.webp','wb').write(w)
        for z in range(0,zmax+1):
            await asyncio.gather(*[bir(*k,True) for k in is_(z)])
            print('z',z,len(is_(z)),'karo',round(toplam.get(z,0)/1e6,1),'MB',flush=True)
        await asyncio.gather(*[bir(*k,False) for k in is_(zolc)])
        print('ölçüm z',zolc,len(is_(zolc)),'karo',round(toplam.get(zolc,0)/1e6,1),'MB',flush=True)
    print('yazılan toplam',round(sum(v for k,v in toplam.items() if k<=zmax)/1e6,1),'MB')
    if sum(v for k,v in toplam.items() if k<=zmax)>70e6: print('ÇOK BÜYÜK');sys.exit(3)
asyncio.run(main())
