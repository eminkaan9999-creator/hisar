// Uygulama ?yukle=1 ile açıldığında kurulum penceresini gösterir. Uygulamanın kendi sayfasında çalışır; böylece doğru simge kurulur.
(()=>{'use strict';
 const me=document.currentScript,ad=me.dataset.ad,simge=me.dataset.simge;
 let istek=null,yenile=()=>{};
 const kurulu=()=>matchMedia('(display-mode: standalone),(display-mode: fullscreen)').matches||navigator.standalone===true;
 if(!new URLSearchParams(location.search).has('yukle')||kurulu())return;
 addEventListener('beforeinstallprompt',e=>{e.preventDefault();e.stopImmediatePropagation();istek=e;yenile();});
 history.replaceState(history.state,'',location.pathname+location.hash);
 const ua=navigator.userAgent,ios=/iPhone|iPad|iPod/.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1),icinde=/FBAN|FBAV|Instagram|Line\/|WhatsApp/i.test(ua);
 const paylas='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3m0 0L8 7m4-4 4 4M6 11H5v10h14V11h-1"/></svg>';
 const arti='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M12 8v8m-4-4h8"/></svg>';
 function ac(){
  const kap=document.createElement('div'),g=kap.attachShadow({mode:'open'});kap.style.cssText='position:fixed;inset:0;z-index:2147483647';
  g.innerHTML='<style>*{box-sizing:border-box}.p{position:absolute;inset:0;background:#000a;display:flex;align-items:flex-end;justify-content:center}.k{width:min(100%,460px);max-height:100%;overflow:auto;background:#17212b;color:#f2f6f9;font:16px/1.5 system-ui,-apple-system,sans-serif;border-radius:22px 22px 0 0;padding:24px 22px calc(22px + env(safe-area-inset-bottom));text-align:left}.u{display:flex;gap:14px;align-items:center}.u img{width:60px;height:60px;border-radius:14px}h2{font-size:20px;line-height:1.25;margin:0}p{margin:4px 0 0;color:#adbbc7}ol{list-style:none;margin:20px 0 6px;padding:0}li{display:flex;gap:12px;align-items:center;padding:12px 0;border-top:1px solid #2c3945}li svg{flex:none;color:#8fc7ff}button{width:100%;min-height:48px;border:0;border-radius:24px;font:700 16px system-ui,-apple-system,sans-serif;margin-top:12px;cursor:pointer}.a{background:#e0c17f;color:#10161c}.b{background:none;color:#c9d5df;border:1px solid #3a4956}button:focus-visible{outline:3px solid #8fc7ff;outline-offset:2px}[hidden]{display:none!important}@media(min-width:600px) and (min-height:600px){.p{align-items:center}.k{border-radius:22px}}</style><div class="p"><div class="k" role="dialog" aria-modal="true" aria-labelledby="t"><div class="u"><img alt=""><div><h2 id="t"></h2><p id="m"></p></div></div><ol id="y"></ol><button class="a" id="kur">Yükle</button><button class="b" id="kapat">Yüklemeden aç</button></div></div>';
  const q=s=>g.querySelector(s);q('img').src=simge;q('h2').textContent=ad;
  const kapat=()=>{kap.remove();};q('#kapat').onclick=kapat;g.addEventListener('keydown',e=>{if(e.key==='Escape')kapat();e.stopPropagation();});
  yenile=()=>{
   q('#kur').hidden=!istek;
   q('#m').textContent=istek?'Telefonuna yüklensin mi?':icinde?'Yüklemek için önce tarayıcıda aç.':ios?'İki adımda ana ekranına ekle.':'Tarayıcı menüsünden yükle.';
   q('#y').innerHTML=istek?'':icinde?'<li>'+arti+'<span>Sağ üstteki menüden <b>Tarayıcıda aç</b> seçeneğine dokun.</span></li>':ios?'<li>'+paylas+'<span><b>Paylaş</b> simgesine dokun. Görünmüyorsa önce <b>⋯</b> düğmesine bas.</span></li><li>'+arti+'<span>Listede aşağı kaydır, <b>Ana Ekrana Ekle</b> ve ardından <b>Ekle</b> de.</span></li>':'<li>'+arti+'<span>Tarayıcının <b>⋮</b> menüsünü aç, <b>Uygulamayı yükle</b> ya da <b>Ana ekrana ekle</b> seçeneğine dokun.</span></li>';
  };
  q('#kur').onclick=async()=>{const i=istek;istek=null;i.prompt();const s=await i.userChoice;if(s.outcome==='accepted')kapat();else yenile();};
  addEventListener('appinstalled',kapat,{once:true});
  document.body.append(kap);yenile();q('#kapat').focus();
 }
 if(document.readyState==='loading')addEventListener('DOMContentLoaded',ac,{once:true});else ac();
})();
