/* Mahal tanıma: 3B sürücü bölmesi ve kule içinde parça bulma çalışması ve sınavı */
(function(){
'use strict';
var $=function(i){return document.getElementById(i);},U=window.SUR,Q=null,yer='sur',eski=null,AN='tankatis.tani';
function parcalar(){return KOK.adlar(yer);}
function ac(k){yer=k;Q=null;KOK.vur(null);if(!U.st()||!U.st().tani){eski=U.sel.t;U.sel.t='serbest';U.zorla(true);var s=U.basla();s.tani=true;s.aku=true;}U.mahal(k);U.fov(0);document.body.classList.add('mahal');$('mh').hidden=false;yaz(parcalar().length+' parça. Sürükleyip etrafına bak, parçaya dokun, adını gör.');sekme();}
function sekme(){[].forEach.call($('mh-t').children,function(b){b.setAttribute('aria-pressed',b.dataset.m==yer);});$('g-a').textContent=yer=='kule'?'Kule içi':'Sürücü bölmesi';$('mh-q').textContent=Q?'Sınavı bitir':'10 soruluk sınav';}
function yaz(t){$('g-m').textContent=t;}
function sinav(){if(Q){Q=null;KOK.vur(null);yaz('Sınav bırakıldı. Parçaya dokun, adını gör.');sekme();return;}var a=parcalar(),i,j,t;for(i=a.length-1;i>0;i--){j=Math.floor(Math.random()*(i+1));t=a[i];a[i]=a[j];a[j]=t;}Q={l:a.slice(0,10),i:0,d:0,y:[]};sekme();soru();}
function soru(){KOK.vur(null);if(Q.i>=Q.l.length)return son();Q.b=0;$('g-a').textContent='Soru '+(Q.i+1)+' / '+Q.l.length;yaz('Göster: '+Q.l[Q.i]);$('g-i').style.width=Q.i*10+'%';}
function son(){var a=U.kayit(AN),n=$('b-ad').value.trim()||'Adsız',p=Q.d*10,y=Q.y;a=Array.isArray(a)?a:[];a.push({n:n,s:yer,p:p,t:Date.now()});U.kayit(AN,a.slice(-400));Q=null;$('g-i').style.width='0';sekme();$('g-a').textContent=n+': '+p+' / 100';yaz(y.length?'Çalış: '+y.join(', ')+'.':'Hepsini doğru gösterdin.');}
function sec(ad){if(!ad)return;if(!Q){KOK.vur(ad,0x1f8f5a);sekme();yaz(ad);return;}if(Q.b)return;Q.b=1;var d=Q.l[Q.i],ok=ad==d;KOK.vur(d,0x1f8f5a);if(ok)Q.d++;else{Q.y.push(d);U.bakYer(KOK.yer(d,yer));}SES.tone(ok?880:230,ok?1320:170,ok?.18:.3,.14);yaz(ok?'Doğru: '+d:'Yanlış. O parça: '+ad+'. Doğrusu yeşil yanıyor: '+d);Q.i++;setTimeout(function(){if(Q)soru();},ok?1000:3000);}
function kapat(){Q=null;KOK.vur(null);U.zorla(false);document.body.classList.remove('mahal');$('mh').hidden=true;if(eski)U.sel.t=eski;eski=null;}
[].forEach.call($('mh-t').children,function(b){b.onclick=function(){ac(b.dataset.m);};});$('mh-q').onclick=sinav;$('b-ta').onclick=function(){ac('sur');};
window.MAHAL={sec:sec,kapat:kapat,ac:ac,en:function(n,k){var m=null;(U.kayit(AN)||[]).forEach(function(r){if(r.n==n&&r.s==k&&(m==null||r.p>m))m=r.p;});return m;},q:function(){return Q;}};
})();
