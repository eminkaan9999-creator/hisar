/* Hisar Tank Simülatörü: çevrimdışı çalışma.
   Kurulurken simülatörün ve Atış eğitiminin bütün dosyalarını saklar. Sayfa her açılışta önce ağdan istenir (yeni sürüm hemen gelir, eski
   kopya kalmaz); yalnız ağ yokken saklanan açılır. Sürüm numaralı dosyalar bir kez indirilir, sonra saklanandan gelir.
   Atış eğitiminin ses dosyaları sürümle değişmez: ayrı, kalıcı bir depoda (ht-ses) durur ve yalnız bir kez indirilir. */
var V=50,AD='ht-sim-'+V,SA='ht-ses',SES=['e','fx','m2a','m2b','m3a','m3b'].map(function(k){return 'ses_'+k+'.mp3';}),S='surus/',HF=/[?&]h=1/.test(self.location.search)?'_h':'',/* telefon kaydı (sw.js?h=1) bölmelerin hafif paketini saklar */
ON=[S+'index.html','index.html'/* Atış eğitimi sayfası */,'manifest.webmanifest','icon-192.png','favicon-32.png','apple-touch-icon.png'].concat(['yazi.css','three.min.js','model.js','dunya.js','ses.js','kokpit.js','surus.js','egitim.js','mahal.js','kapak.jpg','ic_surucu'+HF+'.bin','ic_kule'+HF+'.bin'].map(function(f){return S+f+'?v='+V;}));
self.addEventListener('install',function(e){e.waitUntil(caches.open(AD).then(function(c){/* sürüm numarasız dosyalar (sayfa, simgeler) tarayıcının ara belleğinden değil ağdan alınır: eski sayfa saklanmasın */return Promise.all(ON.map(function(u){return c.add(u.indexOf('?v=')<0?new Request(u,{cache:'reload'}):u).catch(function(){});}));}).then(function(){/* sesler: kalıcı depoda olmayan indirilir; inmezse kurulum yine tamamlanır */return caches.open(SA).then(function(c){return Promise.all(SES.map(function(u){return c.match(u).then(function(m){return m||c.add(u).catch(function(){});});}));}).catch(function(){});}).then(function(){return self.skipWaiting();}));});
self.addEventListener('activate',function(e){e.waitUntil(caches.keys().then(function(k){return Promise.all(k.filter(function(n){return n.indexOf('ht-sim-')==0&&n!=AD;}).map(function(n){return caches.delete(n);}));}).then(function(){return self.clients.claim();}));});
function sakla(ad,x){if(x&&x.ok&&x.type=='basic'){var k=x.clone();caches.open(AD).then(function(c){return c.put(ad,k);}).catch(function(){});}return x;}
function sakli(r){return caches.match(r,{ignoreSearch:true});}
/* sayfa: her zaman önce ağdan istenir (ağ varken eski kopya açılmaz); yalnız ağ yoksa saklanan sayfa açılır */
function sayfa(r,u){var ad=u.origin+u.pathname+(/\/$/.test(u.pathname)?'index.html':'');/* klasör adresi (…/tank/?atis=1) saklanan index.html ile açılır */return fetch(r).then(function(x){return sakla(ad,x);}).catch(function(){return sakli(ad).then(function(m){return m||Response.error();});});}
self.addEventListener('fetch',function(e){var r=e.request,u;try{u=new URL(r.url);}catch(x){return;}
if(r.method!='GET'||u.origin!=self.location.origin||r.headers.has('range')||/version\.json$/.test(u.pathname))return;
/* Atış eğitiminin sesleri: önce kalıcı depodan; yoksa ağdan alınıp depoya konur */
if(/\/ses_[a-z0-9]+\.mp3$/.test(u.pathname)){e.respondWith(caches.open(SA).then(function(c){return c.match(u.pathname).then(function(m){return m||fetch(r).then(function(x){if(x&&x.ok&&x.type=='basic')c.put(u.pathname,x.clone());return x;});});}));return;}
if(/\.mp3$/.test(u.pathname))return;
if(r.mode=='navigate'){var kok=new URL(self.registration.scope).pathname;
/* ana adres simülatöre açılır (atış eğitimi ?atis ile ayrıdır): geçiş burada yapılır, çevrimdışıyken de çalışır */
if((u.pathname==kok||u.pathname==kok+'index.html')&&!/[?&]atis/.test(u.search)){e.respondWith(new Response('<!DOCTYPE html><html lang="tr"><meta charset="utf-8"><title>Hisar Tank Simülatörü</title><body style="background:#0b0f0d"><script>location.replace('+JSON.stringify(kok+S+'index.html')+')</script></body></html>',{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}}));return;}
e.respondWith(sayfa(r,u));return;}
e.respondWith(caches.match(r).then(function(m){return m||fetch(r).then(function(x){return sakla(r,x);}).catch(function(){return sakli(r).then(function(y){return y||Response.error();});});}));});
