// Eski adres: kayıtları yalnız kişinin düğmesiyle ve yalnız kendi yeni adreslerine gönderir. Adları ve listeyi yeni sayfa söyler.
import {topla,say,cevir} from './ortak.js';
const YENI=['https://depo.hisar2024.com'];
// Yeniden indirilebilen büyük veriler ve cihaza özel bildirim kayıtları dosyaya girmez
const HEPSI=[{ad:'',desen:'.',haric:'^it_(push|aboneC)',vt:[]}],ATLA=['hisar-ses','hisar-harita'];
const $=i=>document.getElementById(i),acan=window.opener;
let yeni=null,liste=null,paket=null;
const de=(t,hata)=>{$('durum').textContent=t;$('durum').className=hata?'hata':'';};
const selam=()=>{if(!liste)for(const a of YENI)acan.postMessage({hisar:'hazir'},a);};

addEventListener('message',async e=>{
  if(liste||e.source!==acan||!YENI.includes(e.origin)||e.data?.hisar!=='iste'||!Array.isArray(e.data.liste))return;
  yeni=e.origin;liste=e.data.liste;
  try{
    paket=await topla(liste);const var_=liste.map(u=>[u.ad,say(u,paket)]).filter(x=>x[1]);
    if(!var_.length){de('Bu tarayıcıda gönderilecek kayıt yok. Uygulamayı ana ekrandaki simgesinden açıyorsan kayıtların o simgenin içindedir: uygulamayı oradan aç, kendi yedek düğmesiyle dosyaya kaydet.');$('dosya').hidden=true;return;}
    de('Şunlar bulundu. Gönderince burada da kalırlar.');
    $('liste').replaceChildren(...var_.map(([ad,n])=>{const l=document.createElement('li'),a=document.createElement('span'),b=document.createElement('span');a.textContent=ad;b.textContent=n+' kayıt';l.append(a,b);return l;}));
    $('gonder').hidden=false;
  }catch(h){de('Kayıtlar okunamadı: '+(h?.message||h),true);}
});
$('gonder').onclick=()=>{
  try{acan.postMessage({hisar:'kayit',paket},yeni);$('gonder').disabled=true;de('Gönderildi. Bu sayfayı kapatıp öbür sayfaya dönebilirsin.');}
  catch(h){de('Gönderilemedi: '+(h?.message||h)+'. Dosyaya kaydedip yeni sayfadan yükleyebilirsin.',true);}
};
$('dosya').onclick=async()=>{
  $('dosya').disabled=true;
  try{
    const l=indexedDB.databases?(await indexedDB.databases()).map(d=>d.name).filter(a=>a&&!ATLA.includes(a)):['hisar360-spor','hisar-mesaj'];
    const p=await topla([{...HEPSI[0],vt:l}]);
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(await cevir({hisar:'kayit',tarih:new Date().toISOString(),paket:p}))],{type:'application/json'}));
    a.download='kayitlarim-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
    de('Dosya indirildi. Yeni adresteki “Dosyadan yükle” düğmesiyle aç.');
  }catch(h){de('Dosya hazırlanamadı: '+(h?.message||h),true);}
  $('dosya').disabled=false;
};
$('dosya').hidden=false;
if(acan){selam();const s=setInterval(()=>{if(liste||acan.closed)clearInterval(s);else selam();},700);setTimeout(()=>{if(!liste)de('Yeni sayfaya ulaşılamadı. Kayıtlarını dosyaya kaydedebilirsin.');},12000);}
else de('Kayıtlarını dosyaya kaydedip yeni adresten yükleyebilirsin.');
