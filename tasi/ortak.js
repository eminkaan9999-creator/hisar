// Kayıt toplama ve yazma: eski ve yeni sayfanın ortak parçası. Uygulama adı bilmez; ne istendiğini liste söyler.
// liste: [{ad, desen, haric, vt:[veritabanı adları]}]   paket: {yerel:{anahtar:değer}, vt:[{ad,surum,depolar:[…]}]}
export const istek=r=>new Promise((coz,red)=>{r.onsuccess=()=>coz(r.result);r.onerror=()=>red(r.error);r.onblocked=()=>red(new Error('Uygulama başka bir sekmede açık. Kapatıp yeniden dene.'));});
const biter=t=>new Promise((coz,red)=>{t.oncomplete=()=>coz();t.onerror=t.onabort=()=>red(t.error||new Error('yazılamadı'));});
export const ait=(u,k)=>new RegExp(u.desen).test(k)&&!(u.haric&&new RegExp(u.haric).test(k));

async function varMi(ad){
  if(indexedDB.databases){const l=await indexedDB.databases();return l.some(d=>d.name===ad);}
  // Eski tarayıcı: açınca kendisi oluşturuyorsa zaten yoktur
  return new Promise(coz=>{const r=indexedDB.open(ad);let yeni=false;r.onupgradeneeded=()=>{yeni=true;r.transaction.abort();};r.onsuccess=()=>{r.result.close();coz(!yeni);};r.onerror=()=>coz(false);});
}
export async function vtOku(ad){
  if(!await varMi(ad))return null;
  const d=await istek(indexedDB.open(ad));
  try{
    const adlar=[...d.objectStoreNames];if(!adlar.length)return null;
    const t=d.transaction(adlar,'readonly'),depolar=[];
    for(const a of adlar){
      const s=t.objectStore(a),[k,v]=await Promise.all([istek(s.getAllKeys()),istek(s.getAll())]);
      depolar.push({ad:a,yol:s.keyPath,oto:s.autoIncrement,dizin:[...s.indexNames].map(n=>{const i=s.index(n);return{ad:n,yol:i.keyPath,tek:i.unique,cok:i.multiEntry};}),kayit:k.map((x,i)=>[x,v[i]])});
    }
    return{ad,surum:d.version,depolar};
  }finally{d.close();}
}
export async function topla(liste){
  const yerel={},vt=[];
  for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(liste.some(u=>ait(u,k)))yerel[k]=localStorage.getItem(k);}
  for(const ad of new Set(liste.flatMap(u=>u.vt||[]))){const v=await vtOku(ad);if(v)vt.push(v);}
  return{yerel,vt};
}
export const say=(u,p)=>Object.keys(p.yerel).filter(k=>ait(u,k)).length+p.vt.filter(v=>(u.vt||[]).includes(v.ad)).reduce((n,v)=>n+v.depolar.reduce((m,s)=>m+s.kayit.length,0),0);

// Yalnız listede olanı bırakır; dosyadan ya da başka sayfadan gelen paket önce buradan geçer
export function suz(p,liste){
  if(!p||typeof p!=='object'||typeof p.yerel!=='object'||!p.yerel||!Array.isArray(p.vt))throw new Error('Bu bir kayıt dosyası değil.');
  const yerel={};for(const[k,v]of Object.entries(p.yerel))if(typeof v==='string'&&liste.some(u=>ait(u,k)))yerel[k]=v;
  const adlar=new Set(liste.flatMap(u=>u.vt||[]));
  const vt=p.vt.filter(v=>v&&adlar.has(v.ad)&&Number.isInteger(v.surum)&&v.surum>0&&Array.isArray(v.depolar)&&v.depolar.every(s=>s&&typeof s.ad==='string'&&Array.isArray(s.kayit)&&Array.isArray(s.dizin)));
  return{yerel,vt};
}
// yalnizEksik: buradaki kayıt kalır, olmayanlar eklenir.  sil: önce o depolar boşaltılır (geri alma)
export async function yaz(p,{yalnizEksik=false,sil=false}={}){
  for(const[k,v]of Object.entries(p.yerel))if(!yalnizEksik||localStorage.getItem(k)===null)localStorage.setItem(k,v);
  for(const v of p.vt){
    let d;
    const ac=surum=>{const r=surum?indexedDB.open(v.ad,surum):indexedDB.open(v.ad);r.onupgradeneeded=()=>{
      for(const s of v.depolar){
        if(r.result.objectStoreNames.contains(s.ad))continue;
        const o=r.result.createObjectStore(s.ad,{keyPath:s.yol??null,autoIncrement:!!s.oto});
        for(const i of s.dizin)o.createIndex(i.ad,i.yol,{unique:!!i.tek,multiEntry:!!i.cok});
      }};return istek(r);};
    try{d=await ac(v.surum);}catch(e){if(e?.name!=='VersionError')throw e;d=await ac();}
    try{
      const depolar=v.depolar.filter(s=>d.objectStoreNames.contains(s.ad));if(!depolar.length)continue;
      const t=d.transaction(depolar.map(s=>s.ad),'readwrite'),son=biter(t);
      for(const s of depolar){
        const o=t.objectStore(s.ad);if(sil)o.clear();
        const eski=yalnizEksik?new Set((await istek(o.getAllKeys())).map(x=>JSON.stringify(x))):null;
        for(const[k,deger]of s.kayit)if(!eski||!eski.has(JSON.stringify(k)))o.keyPath===null?o.put(deger,k):o.put(deger);
      }
      await son;
    }finally{d.close();}
  }
}
// ---- dosya: resim, ses ve tarih de yazıya çevrilir
const b64=async b=>{const d=new Uint8Array(await new Blob([b]).arrayBuffer());let s='';for(let i=0;i<d.length;i+=32768)s+=String.fromCharCode(...d.subarray(i,i+32768));return btoa(s);};
const ham=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
export async function cevir(x){
  if(x instanceof Blob)return{$tur:'blob',tip:x.type,ad:x.name,veri:await b64(x)};
  if(x instanceof ArrayBuffer)return{$tur:'ham',veri:await b64(x)};
  if(ArrayBuffer.isView(x))return{$tur:'dizi',cins:x.constructor.name,veri:await b64(x)};
  if(x instanceof Date)return{$tur:'tarih',veri:x.getTime()};
  if(Array.isArray(x)){const y=[];for(const i of x)y.push(await cevir(i));return y;}
  if(x&&typeof x==='object'){if(Object.getPrototypeOf(x)!==Object.prototype&&Object.getPrototypeOf(x)!==null)return null;const y={};for(const k in x)y[k]=await cevir(x[k]);return y;}
  return x===undefined?null:x;
}
const DIZILER={Uint8Array,Uint8ClampedArray,Int8Array,Uint16Array,Int16Array,Uint32Array,Int32Array,Float32Array,Float64Array};
export function geri(x){
  if(Array.isArray(x))return x.map(geri);
  if(!x||typeof x!=='object')return x;
  if(x.$tur==='blob'){const b=ham(x.veri);return x.ad?new File([b],x.ad,{type:x.tip}):new Blob([b],{type:x.tip});}
  if(x.$tur==='ham')return ham(x.veri).buffer;
  if(x.$tur==='dizi'){const b=ham(x.veri).buffer;return DIZILER[x.cins]?new DIZILER[x.cins](b):new Uint8Array(b);}
  if(x.$tur==='tarih')return new Date(x.veri);
  const y={};for(const k of Object.keys(x))if(k!=='__proto__')y[k]=geri(x[k]);return y;
}
