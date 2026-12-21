/* Sürüş simülasyonu: araç fiziği, mahaller, parkur, sis havanları ve göstergeler */
(function(){
'use strict';
var T=THREE,D=DUNYA,H=D.H,E=D.eng,$=function(i){return document.getElementById(i);},cl=function(v,a,b){return v<a?a:v>b?b:v;};
function kayit(k,v){try{if(v===undefined)return JSON.parse(localStorage.getItem(k));localStorage.setItem(k,JSON.stringify(v));}catch(e){}return null;}
var TEL=matchMedia('(pointer:coarse)').matches,R,S,cam,sun,hemi,tk,toz,isik,iz,lamp=[],su,koni=[],sel={t:'ders',h:'acik'},s=null,mode='bas',yer='dis',hiz=1,dpr=1,last=0,ft=16,nf=0;
var golge=true,gol0=[0,0],wy=[-1.93,-1.12,-.31,.5,1.31,2.12],WX=1.46;

/* ---- hava ---- */
var HAVA={acik:['Açık',[.55,-.35,.72],0xfff0d6,2.7,0xb9cfe6,0x8a6c48,.8,[.16,.34,.66],[.68,.74,.78],0xb4c0c6,.00042,1,0],
aksam:['Gün batımı',[-.86,.36,.2],0xffb26a,2.7,0x9fb0d0,0x6b5140,.55,[.16,.24,.45],[.98,.58,.32],0xc99a78,.0006,1.05,0],
gece:['Gece',[-.4,-.5,.62],0x9db8e8,.32,0x3a4a66,0x14161a,.35,[.006,.011,.028],[.03,.042,.07],0x0c1420,.0009,1.25,1]};
function hava(k){var h=HAVA[k],d=new T.Vector3(h[1][0],h[1][1],h[1][2]).normalize();sun.d=d;sun.color.setHex(h[2]);sun.intensity=h[3];hemi.color.setHex(h[4]);hemi.groundColor.setHex(h[5]);hemi.intensity=h[6];D.sky.uS.value.copy(d);D.sky.uA.value.setRGB(h[7][0],h[7][1],h[7][2]);D.sky.uB.value.setRGB(h[8][0],h[8][1],h[8][2]);D.sky.uN.value=h[12];S.fog.color.setHex(h[9]).convertSRGBToLinear();S.fog.density=h[10];R.toneMappingExposure=h[11];S.gece=h[12];KOK.isik=k=='acik'?[1,.96,.88]:k=='aksam'?[.85,.52,.32]:[.02,.028,.045];lamp.forEach(function(l){l.visible=k!='acik';});golge=true;su.material.color.setHex(h[12]?0x05080b:0x1b231c);}

/* ---- araç ---- */
function yeni(){return {x:0,y:-8,h:0,v:0,w:0,z:H(0,-8),vz:0,p:0,wp:0,r:0,wr:0,g:'P',rpm:0,run:false,aku:false,mrs:0,te:.012,hx:0,hy:0,takat:false,tpb:0,kw:{},term:0,tcool:0,lmod:0,cep:0,tavan:true,kkl:false,koltuk:'orta',ng:null,elf:true,fp:820,pk:true,yp:true,sw:{},yak:[.72,.64],isk:0,pisik:0,gk:0,thr:0,brk:0,st:0,sg:0,dl:0,dr:0,a:0,yk:0,far:false,ty:0,tv:0,tl:false,sus:new Float32Array(14),lx:0,sis:[6,6],em:false,dol:0,q:[],
i:0,bi:7,yag:0,isi:24,sarj:0,ar:{},arT:0,iz:[],izt:0,err:[],t:0,mx:0,ok:false,bas:performance.now(),son:0,ky:0,kp:0,dy:0,oy:2.6,op:.24,od:13};}
var VM={L:16/3.6,H:48/3.6,R:11.3/3.6};
function fizik(dt){var c=s,vm=VM[c.g]||0,dir=c.g=='R'?-1:1,spd=Math.abs(c.v),i,k,lx,ly,q,sh=Math.sin(c.h),ch=Math.cos(c.h),gr,a,res,brk,n,sub=5,h=dt/sub,gg=[],su0=c.y>440&&c.y<504&&c.z<D.suZ-.2;
/* motor devri ve güç aktarımı */
if(c.mrs>0){c.mrs+=dt*(c.yp?(c.thr>.45?1:.4):0);c.mrt=(c.mrt||0)+dt;c.mst=(c.mst||0)+dt;if(c.mst>1.72){c.mst=0;SES.starter();}if(c.mrs>1.75){c.mrs=0;c.mrt=c.mst=0;c.run=true;c.rpm=.12;msj('Motor çalıştı','ok');}else if(c.mrt>15){c.mrs=0;c.mrt=c.mst=0;SES.marsKes();msj(c.yp?'Motor 15 saniyede çalışmadı. Marşı bırak, bekle; gaza 2/3 basarak yeniden dene':'Yakıt pompaları kapalı, motor çalışmaz','bad');}}
if(KOK.basili.ykes&&c.run){c.yk0=(c.yk0||0)+dt;if(c.yk0>1){c.yk0=0;motorDur();}}else c.yk0=0;
if(c.run){var yd=c.sw.ydepo?1:0;c.yak[yd]=Math.max(0,c.yak[yd]-dt*(.00002+.00012*c.rpm));}
var tr=c.run?Math.max(c.thr*(vm?.42+.58*Math.min(1,spd/vm):.95),vm?spd/vm*.96:0,0):0;c.rpm+=((c.run?tr:0)-c.rpm)*Math.min(1,dt*(tr>c.rpm?2.2:3));
gr=9.81*Math.sin(c.p);
/* park freni: P'de pedal basıncı kilitlenir (750–900 psi); öteki durumlarda basınç pedalı izler */
if(c.g=='P'){if(!c.pk){if(c.brk>.12)c.fp=Math.min(1300,Math.max(c.fp,c.brk*700)+c.brk*160*dt);else{c.pk=true;if(mode=='sur'&&c==s&&(c.fp<750||c.fp>900))msj(c.fp<60?'Park freni kilitlenmedi: frene basıp basıncı 750–900 psi yap':c.fp<750?'Park freni zayıf: '+Math.round(c.fp)+' psi. Frene basıp 750–900 yap':'Fren basıncı '+Math.round(c.fp)+' psi: 900 üstünde kilit zor çözülür. N\'ye alıp yeniden kilitle','bad');}}else if(c.brk>.5&&c.fp<750)c.pk=false;}else{c.fp=c.brk*700*(c.ar.fren?.3:1);c.pk=false;}
c.elf=c.g=='P'&&c.fp>=600;brk=Math.max(c.brk*(c.ar.fren?.12:1),c.g=='P'?Math.min(1,c.fp/700):0);
a=0;if(c.run&&vm)a=dir*(c.thr*Math.min(2.5,7/Math.max(spd,.6))*Math.max(0,1-Math.pow(spd/vm,5))+(spd<.9&&brk<.1?.42:0));
if(vm&&spd>vm)a-=Math.sign(c.v)*1.6;
res=.42+.014*spd+(c.g=='N'||c.thr>.03?0:.5)+Math.abs(c.w)*.8+(su0?.55*spd:0)+brk*5.4;a-=gr;
var dv=a*dt,rs=res*dt;c.v+=dv;if(Math.abs(c.v)<=rs)c.v=0;else c.v-=Math.sign(c.v)*rs;c.a+=((dv/dt-(c.v?Math.sign(c.v)*res:0))-c.a)*Math.min(1,dt*8);
/* yön: L ve R vitesinde sıkı, H vitesinde geniş; N vitesinde gazla yerinde dönüş */
c.st+=(c.sg-c.st)*Math.min(1,dt*7);spd=Math.abs(c.v);n=c.run?(c.g=='N'?(c.thr>.08&&brk<.3?.52*c.thr:0):Math.sign(c.v)*(c.g=='H'?.27:.5)*Math.min(1,spd/1.6)):0;c.w+=(c.st*n-c.w)*Math.min(1,dt*5);
if(c.ar.palet){var ps=c.ar.palet;c.w+=(ps*Math.min(.32,spd*.12)-c.w*.4)*Math.min(1,dt*5);if(spd>.3)c.v-=Math.sign(c.v)*Math.min(spd,1.3*dt);}
c.h+=c.w*dt;c.x+=Math.sin(c.h)*c.v*dt;c.y+=Math.cos(c.h)*c.v*dt;c.x=cl(c.x,-150,150);c.y=cl(c.y,-86,905);
c.dl+=(c.v+c.w*WX)*dt;c.dr+=(c.v-c.w*WX)*dt;
/* teker altı zemin yükseklikleri */
sh=Math.sin(c.h);ch=Math.cos(c.h);for(k=0;k<2;k++)for(i=0;i<8;i++){lx=k?WX:-WX;ly=i<6?wy[i]:i==6?2.98:-3.02;q=H(c.x+ch*lx+sh*ly,c.y-sh*lx+ch*ly);if(i<6)q=Math.max(q,H(c.x+ch*lx+sh*(ly+.24),c.y-sh*lx+ch*(ly+.24))-.1,H(c.x+ch*lx+sh*(ly-.24),c.y-sh*lx+ch*(ly-.24))-.1);gg.push(q);}
/* on iki yaylı süspansiyon: dikey, yunuslama, yatış */
var hit=0;for(n=0;n<sub;n++){var fz=-9.81,mp=c.a*1.15,mr=-c.v*c.w*1.25;for(k=0;k<2;k++)for(i=0;i<8;i++){lx=k?WX:-WX;ly=i<6?wy[i]:i==6?2.98:-3.02;var cp=gg[k*8+i]-(c.z+ly*c.p-lx*c.r)-(i<6?0:.29),rv=-(c.vz+ly*c.wp-lx*c.wr),f=0;
if(i<6){if(cp>-.17)f=4.81*(cp+.17)+.62*rv;if(cp>.2)f+=34*(cp-.2)+1.3*rv;}else if(cp>0)f=26*cp+1.6*rv;if(f<0)f=0;if(f>7)hit=Math.max(hit,f);fz+=f;mp+=f*ly;mr-=f*lx;}
c.vz+=fz*h;c.wp+=(mp/4.3-c.wp*.9)*h;c.wr+=(mr/1.9-c.wr*1.4)*h;c.z+=c.vz*h;c.p+=c.wp*h;c.r+=c.wr*h;}
c.p=cl(c.p,-.8,.8);c.r=cl(c.r,-.7,.7);if(hit>12&&performance.now()-c.lx>380){c.lx=performance.now();SES.darbe(cl(hit/30,.25,1));c.sar=cl(hit/22,.3,1.3);}
for(k=0;k<2;k++){for(i=0;i<6;i++){lx=k?WX:-WX;q=cl(gg[k*8+i]-(c.z+wy[i]*c.p-lx*c.r),-.16,.25);n=k*7+i;c.sus[n]+=(q-c.sus[n])*Math.min(1,dt*22);}c.sus[k*7+6]=c.sus[k*7+5];}
/* kule: istenen yöne azami hızla (15 saniyede tam tur) döner */
var kw=c.kw,hz=c.takat&&c.aku&&c.tpb>350&&!c.kkl,ev=0,stb;
/* kule takatı: pompa basıncı 900 psi altına düşünce çalışır, 1250'de durur */
if(c.takat&&c.aku){if(c.tpb<900)c.pmp=true;if(c.pmp){c.tpb+=240*dt;if(c.tpb>=1250)c.pmp=false;}}else c.pmp=false;
c.stabok=!!(kw.k_stabh&&kw.k_elek&&kw.k_sog&&c.takat&&c.aku&&c.t-(c.stabt||0)>8);stb=c.stabok&&kw.k_stab&&hz;
if(c.tl&&(hz||!c.takat&&(c.run||c.aku)&&!c.kkl)){q=c.ky-c.ty;q=Math.atan2(Math.sin(q),Math.cos(q));a=cl(q*3,-.42,.42);}else if(hz&&c.hx)a=c.hx*Math.abs(c.hx)*.42;else a=0;if(stb&&!c.tl)a-=c.w;
c.tv+=(a-c.tv)*Math.min(1,dt*6);c.ty+=c.tv*dt;if(hz){ev=c.hy*Math.abs(c.hy)*.14;if(stb)ev-=c.wp*Math.cos(c.ty)-c.wr*Math.sin(c.ty);}c.te=cl(c.te+ev*dt,-.1745,.349);
c.tpb=Math.max(0,c.tpb-(Math.abs(c.tv)*150+Math.abs(ev)*400+(c.takat?1.5:.3))*dt);
c.yk=c.thr;c.su=su0;
/* yağ basıncı, hararet ve şarj; arızalar bu göstergelerden okunur */
var yh=c.run?(c.ar.yag?6:38+c.rpm*34):0,ih=c.run?(c.ar.isi?148:82+c.rpm*16+c.thr*8):24;c.yag+=(yh-c.yag)*Math.min(1,dt*(c.ar.yag?.7:1.1));c.isi+=(ih-c.isi)*Math.min(1,dt*(c.ar.isi?.075:c.run?.045:.012));c.sarj+=((c.run?1:0)-c.sarj)*Math.min(1,dt*2);
if(c.run&&(c.yag<9||c.isi>135)){c.zor=(c.zor||0)+dt;if(c.zor>16){c.run=false;c.kil=true;msj('Motor hasar gördü ve durdu','bad');if(window.EGT)EGT.hasar();ui();}}else c.zor=0;
c.izt+=dt;if(c.izt>.25){c.izt=0;if(c.iz.length<6000)c.iz.push([+c.t.toFixed(1),+c.x.toFixed(1),+c.y.toFixed(1),+(Math.abs(c.v)*3.6).toFixed(1),c.g]);}}

/* ---- parçacıklar ---- */
function yerel(x,y,z,o){return (o||new T.Vector3()).set(x,y,z).applyMatrix4(tk.root.matrixWorld);}
var v1=new T.Vector3(),em=0;
function efekt(dt){var c=s,sp=Math.abs(c.v),k,i,g=S.gece?.14:1;em+=dt*(TEL?.55:1)*Math.min(34,sp*4.6+Math.abs(c.w)*12);while(em>1){em--;k=Math.random()<.5?-1:1;yerel(k*(1.46+(Math.random()-.5)*.6),(c.v<0?2.9:-3.1)+(Math.random()-.5)*.8,.15,v1);
if(c.su){toz.emit(v1.x,v1.y,D.suZ+.05,(Math.random()-.5)*2.4,(Math.random()-.5)*2.4,1+Math.random()*1.8*Math.min(1,sp/2),.8,.15,.7,.4,.75*g,.8*g,.82*g,1,4);}
else toz.emit(v1.x,v1.y,H(v1.x,v1.y)+.12,(Math.random()-.5)*1.3-Math.sin(c.h)*c.v*.1,(Math.random()-.5)*1.3-Math.cos(c.h)*c.v*.1,.35+Math.random()*.9,2.4+Math.random()*2.6,.35,1.6+sp*.16,cl(.07+sp*.03,0,.34),.52*g,.41*g,.29*g,1.1,-.06);
if(sp>4&&!c.su&&Math.random()<.35)toz.emit(v1.x,v1.y,H(v1.x,v1.y)+.1,(Math.random()-.5)*2-Math.sin(c.h)*c.v*.35,(Math.random()-.5)*2-Math.cos(c.h)*c.v*.35,1.6+Math.random()*2.4,.8,.03,.05,1,.16*g,.1*g,.06*g,.1,9.8);}
if(c.run){c.eg=(c.eg||0)+dt*(5+c.rpm*18+c.thr*14);var yu=Math.max(0,c.thr-c.rpm);while(c.eg>1){c.eg--;yerel((Math.random()-.5)*1.5,-3.5,1.1,v1);toz.emit(v1.x,v1.y,v1.z,-Math.sin(c.h)*(1.5+c.rpm*3)+Math.sin(c.h)*c.v*.8,-Math.cos(c.h)*(1.5+c.rpm*3)+Math.cos(c.h)*c.v*.8,.5+Math.random(),1.1+Math.random(),.2,1.3,.07+yu*.42,.13*g+.1*(1-yu),.13*g+.1*(1-yu),.13*g+.1*(1-yu),1.2,-.5);}}
/* sis bombaları: yay çizerek gider, havada açılıp perde kurar */
for(i=c.q.length-1;i>=0;i--){k=c.q[i];k.d-=dt;if(k.d>0)continue;if(!k.at){k.at=1;yerel(k.lx,k.ly,k.lz,v1);k.x=v1.x;k.y=v1.y;k.z=v1.z;SES.sis();for(var j=0;j<5;j++)toz.emit(k.x,k.y,k.z,k.vx*.2+Math.random()-.5,k.vy*.2+Math.random()-.5,.6,1.2,.15,.9,.5,.8*g,.8*g,.78*g,2,0);}
k.t+=dt;k.vz-=9.81*dt;k.x+=k.vx*dt;k.y+=k.vy*dt;k.z+=k.vz*dt;toz.emit(k.x,k.y,k.z,0,0,0,.9,.12,.5,.45,.85*g,.85*g,.83*g,1,0);
if(k.t>1.25||k.z<H(k.x,k.y)+.4){for(j=0;j<24;j++){var a=Math.random()*6.283,b=Math.random();toz.emit(k.x,k.y,Math.max(k.z,H(k.x,k.y)+.6),Math.cos(a)*b*6,Math.sin(a)*b*6,(Math.random()-.25)*2.6,17+Math.random()*12,.8,4.6+Math.random()*2.6,.62,.86*g,.87*g,.86*g,1.5,-.018);}c.q.splice(i,1);}}
/* sisleme tertibatı: egzozdan yoğun beyaz sis */
if(c.sw.sisle&&c.run){c.sgz=(c.sgz||0)+dt*(TEL?14:24);while(c.sgz>1){c.sgz--;yerel((Math.random()-.5)*1.8,-3.7,1.25,v1);toz.emit(v1.x,v1.y,v1.z,-Math.sin(c.h)*2.2+(Math.random()-.5)*1.4,-Math.cos(c.h)*2.2+(Math.random()-.5)*1.4,.9+Math.random()*.8,16+Math.random()*9,.9,5.5+Math.random()*2.5,.6,.9*g,.9*g,.9*g,1.1,-.02);}}
if(c.dol>0){c.dol-=dt;if(c.dol<=0){c.dol=0;c.sis=[6,6];SES.clack();msj('Sis havanları dolduruldu','ok');sisUI();}}}
function sisAt(w){var c=s,t=0;if(!c.em){msj('Önce sis havanı emniyetini aç','bad');return;}if(!c.aku){msj('Akü kapalı: sis havanı devresinde akım yok','bad');return;}if(c.dol>0)return;
[0,1].forEach(function(k){if((w=='l'&&k)||(w=='r'&&!k))return;var n=c.sis[k],i;for(i=0;i<n;i++){var sd=k?1:-1,az=c.h+c.ty+sd*(.12+(6-n+i)*.17),v=17+Math.random()*2,cc=Math.cos(c.ty),ss=Math.sin(c.ty),ax=sd*1.35,ay=.9;t++;c.q.push({d:i*.06+k*.03,t:0,lx:ax*cc+ay*ss,ly:-ax*ss+ay*cc,lz:2.15,vx:Math.sin(az)*v,vy:Math.cos(az)*v,vz:9.5});}c.sis[k]=0;});
if(!t)msj('Bu taraf boş. Tankı durdur, P\'ye al ve yeniden doldur','bad');else c.sar=.5;sisUI();}
function sisUI(){[['s-l',0],['s-r',1]].forEach(function(a){var b=$(a[0]),h='',i;for(i=0;i<6;i++)h+='<i class="'+(i<s.sis[a[1]]?'d':'')+'"></i>';b.innerHTML=h;});$('s-n').textContent=s.dol>0?'dolduruluyor':(s.sis[0]+s.sis[1])+' / 12';$('s-em').setAttribute('aria-pressed',s.em);$('s-em').textContent=s.em?'Emniyet açık, atışa hazır':'Emniyeti aç';[].forEach.call(document.querySelectorAll('[data-s]'),function(b){b.disabled=!s.em||s.dol>0;});$('s-dol').disabled=s.dol>0||s.sis[0]+s.sis[1]==12;}

/* ---- parkur ---- */
var IST=[['Tankı hazırla','Ana kontağı aç, gaza basıp marşa basılı tut. Frene bas, hız kolunu L\'ye al.',0],['Dar geçit','Koniler arasından tam ortadan geç.',E.gecit[1]],['Hendek','L, en çok 8 km/sa. Dik yaklaş, durmadan geç.',E.hendek[1]+5],['Dik engel','L, en çok 5 km/sa. Yavaşça tırman.',E.engel[0]+6],['Yan eğim','En çok 10 km/sa. Yönü sabit tut.',E.egim[1]],['Su geçidi','L, en çok 6 km/sa. Suda durma.',E.su[1]+6],['Hızlı yol','Hız kolunu H\'ye al, en az 25 km/sa hıza çık.',E.hizli[1]],['Durma çizgisi','Yavaşla, L\'ye in, beyaz çizgide dur ve P\'ye al.',E.dur]];
function hata(t){var n=s.t,ha=t.replace(/[\d,]+/g,'');s.hs=s.hs||{};if(s.hs[ha]!=null&&n-s.hs[ha]<12){s.hs[ha]=n;return;}s.hs[ha]=n;s.err.push(t);s.ep=s.ep||[];s.ep.push([+s.t.toFixed(1),+s.x.toFixed(1),+s.y.toFixed(1),t]);SES.tone(230,170,.3,.16);msj(t,'bad');}
function parkur(){var c=s,i=c.i,k=Math.abs(c.v)*3.6,f=c.y+3.2,b=c.y-3.2;if(c.ok||(sel.t!='parkur'&&!c.ist))return;
if(i==0){if(c.run&&k>1.5)gec();}
else if(i==1){koni.forEach(function(o){if(o.d)return;var dx=o.x-c.x,dy=o.y-c.y,u=dx*Math.cos(c.h)-dy*Math.sin(c.h),v=dx*Math.sin(c.h)+dy*Math.cos(c.h);if(Math.abs(u)<1.95&&Math.abs(v)<3.6){o.d=1;o.m.rotation.y=(u<0?-1:1)*1.45;o.m.position.z+=.1;hata('Koniye çarptın');}});if(b>E.gecit[1])gec();}
else if(i==2){if(f>E.hendek[0]&&b<E.hendek[1]){if(k>8.6)hata('Hendekte hız '+Math.round(k)+' km/sa, sınır 8');if(c.g=='H')hata('Hendek L vitesinde geçilir');}if(b>E.hendek[1])gec();}
else if(i==3){if(f>E.engel[0]&&c.y<E.engel[0]+2){if(k>5.6)hata('Dik engelde hız '+Math.round(k)+' km/sa, sınır 5');if(c.g=='H')hata('Dik engel L vitesinde aşılır');}if(b>E.engel[0]+4)gec();}
else if(i==4){if(c.y>E.egim[0]&&c.y<E.egim[1]){if(k>10.8)hata('Yan eğimde hız sınırı 10 km/sa');if(Math.abs(c.r)>.05&&Math.abs(c.w)>.24)hata('Yan eğimde sert yön verdin');}if(b>E.egim[1])gec();}
else if(i==5){if(c.y>E.su[0]&&c.y<E.su[1]){if(k>6.8)hata('Su geçidinde hız sınırı 6 km/sa');if(k<.3)hata('Suda durdun');}if(b>E.su[1])gec();}
else if(i==6){if(c.y>E.hizli[0])c.hm=Math.max(c.hm||0,k);if(c.y>E.hizli[1]){if((c.hm||0)<25)hata('Hızlı yolda 25 km/sa hıza çıkmadın');gec();}}
else if(i==7){if(f>E.dur+3)hata('Durma çizgisini geçtin');if(c.g=='P'&&k<.2&&f>E.dur-14){k=Math.abs(f-E.dur);if(k>2)hata('Çizgiye '+k.toFixed(1).replace('.',',')+' m uzakta durdun');bitir();}}
if(i>0&&D.rd(c.x,c.y)>6.5)hata('Yoldan çıktın');}
function gec(){if(s.ist&&s.i>=s.bi){SES.tone(880,1320,.18,.12);s.ist=false;s.bitti=true;return;}s.i++;SES.tone(880,1320,.18,.12);msj(IST[s.i-1][0]+' tamam','ok');gorev();}
function gorev(){var p=sel.t=='parkur'||s.ist,q=IST[s.i];$('g-a').textContent=p?(s.ist?'':(s.i+1)+'/'+IST.length+' · ')+q[0]:'Serbest sürüş';$('g-m').textContent=p?q[1]:'Arazide istediğin gibi dolaş.';}
function bitir(){if(window.EGT&&EGT.ders()){s.ist=false;s.bitti=true;return;}var c=s,n=c.err.length,y=n==0?3:n<=2?2:1,sn=Math.round(c.t),b=kayit('tankatis.surus3b');c.ok=true;if(!b||y>b[0]||(y==b[0]&&sn<b[2]))kayit('tankatis.surus3b',[y,n,sn]);setTimeout(function(){mode='son';$('oyun').hidden=true;document.body.className='';yer='dis';$('son').hidden=false;$('o-b').textContent=n?'Parkur tamam':'Hatasız sürüş';$('o-y').textContent='★★★'.slice(0,y)+'☆☆☆'.slice(0,3-y);$('o-s').textContent='Süre '+Math.floor(sn/60)+' dk '+sn%60+' sn · en yüksek hız '+Math.round(c.mx)+' km/sa · '+n+' hata';$('o-l').innerHTML='';c.err.forEach(function(t){var l=document.createElement('li');l.textContent=t;$('o-l').appendChild(l);});},900);}
var dur=false,mt=0;function msj(t,k){var m=$('msj');m.textContent=t;m.className='on '+(k||'');clearTimeout(mt);mt=setTimeout(function(){m.className='';},2600);}

/* ---- kumanda kuralları ---- */
/* hız kolu kapısı: üstte N ve P, sağda L ve H, altta R. Kol kapıdaki yolu izler */
var KAPI={P:['N'],N:['P','L','R'],L:['N','H'],H:['L'],R:['N']};
function vites(g){var c=s,q=[[c.g]],p,i,n;if(g==c.g||c.ok)return g==c.g;while(q.length){p=q.shift();n=p[p.length-1];if(n==g)break;KAPI[n].forEach(function(x){if(p.indexOf(x)<0)q.push(p.concat(x));});}for(i=1;i<p.length;i++)if(!vit1(p[i]))return false;return true;}
function vit1(g){var c=s,k=Math.abs(c.v)*3.6,d=c.run?725+c.rpm*1675:0,e=c.g,hy=function(t){msj(t,'bad');if(c.kapi)kpYerles();return false;};
if(g=='P'&&k>.8)return hy('P için tank tamamen durmalı');
if(e=='P'){if(c.brk<.3)return hy('P\'den çıkmak için fren pedalına bas, hız kolu kilidini it');if(c.fp>900&&c.brk<.9)return hy('Fren basıncı 900 psi üstünde, kilit zor çözülür: pedala sonuna kadar bas');}
if(e=='N'&&g!='P'&&c.run){if(c.brk<.3)return hy('N\'den hıza alırken fren pedalına bas');if(d>950)return hy('Motor rölantide (700–750) değilken hıza takılmaz');}
if(e=='N'&&g=='R'&&k>.5)return hy('Geri hıza almak için tank tamamen durmalı');if(e=='N'&&g=='L'&&c.v<-.3)return hy('İleri hıza almak için tank tamamen durmalı');
if(g=='H'&&k<8)return hy('H ile kalkılmaz: L ile en az 8 km/sa hıza çık');if(g=='L'&&e=='H'&&k>14.5)return hy('14,5 km/sa üstünde L\'ye alınmaz, yavaşla');
if(e=='P'){KOK.basili.hkilit=1;setTimeout(function(){KOK.basili.hkilit=0;},600);}c.g=g;if(g=='P')c.pk=false;SES.clack();ui();if(c.kapi){if(KP.s==null)kpYerles();else kpCiz();}return true;}
function motorDur(){var c=s;if(!c||!c.run)return;c.run=false;c.gk=0;msj('Motor durduruldu');ui();}
function marsTus(){if(s.run)motorDur();else marsBas();}
function marsBas(){var c=s;if(c.run)return;if(c.kil){msj('Motor hasarlı, çalışmaz','bad');return;}if(!c.aku){msj('Önce ana kontağı aç','bad');return;}if(c.g!='P'){msj('Marş için hız kolu P\'de olmalı','bad');return;}if(!c.mrs){c.mrs=.01;c.mrt=c.mst=0;SES.starter();if(c.thr<.45)msj('Gaz pedalına 2/3 basarak marşa bas: motor daha çabuk çalışır');}}
function ui(){var c=s;$('aku').setAttribute('aria-pressed',c.aku);$('mars').textContent=c.run?'Sustur':'Marş';$('bk-v').textContent=c.g;$('far').setAttribute('aria-pressed',c.far);$('kul').setAttribute('aria-pressed',c.tl);[].forEach.call($('vit').children,function(b){b.setAttribute('aria-pressed',b.textContent==c.g);});[].forEach.call($('yer').querySelectorAll('[data-k]'),function(b){b.setAttribute('aria-pressed',b.dataset.k==yer);});document.body.className=mode=='sur'?yer+(kok()?' kok':'')+(yasH==1&&yer=='sur'?' yakin':'')+(s&&s.ng?' ng':'')+(s&&s.tani?' mahal':''):'';}
function kokMu(){return true;}
/* hazır bakış yönleri */
var BK={on:[0,-.02,0],gos:[.9,-.38,.5],tab:[1.45,-.64,.5],vit:[.68,-.6,.25],arka:[3.14,-.3,0]},hb=null;
var BA={yon:'Yön kolu: tut ve çevir',vites:'Hız kolu: dokun, kapıda çek',mars:'Marş: gaza 2/3 bas, basılı tut',ykes:'Yakıt kesme: motor durana kadar tut',kontak:'Ana kontak anahtarı',ypompa:'Yakıt pompaları anahtarı',isik:'Aydınlatma anahtarı: sağa sola çek',pisik:'Tablo ışığı kolu',selek:'Selektör düğmesi: uzun ve kısa huzme',gkilit:'Gaz pedalı kilitleme kolu',sisle:'Sisleme anahtarı',ydepo:'Yakıt depo seçici anahtarı',ggor:'Gece görüş cihazı anahtarı',karart:'Karartma seçici anahtarı',nbc:'NBC ünitesi anahtarı',sintine:'Sintine pompası anahtarı',isitici:'Isıtıcı çalıştırma anahtarı',iacil:'Isıtıcı acil durum anahtarı',toz:'Kaba toz vantilatörleri anahtarı',gaz:'Gaz pedalı: basılı tut',fren:'Fren pedalı: basılı tut'},ipT=0;function ipucu(t,x,y){var i=$('ipu');i.hidden=!t;if(!t)return;i.textContent=t;i.style.left=Math.min(innerWidth-220,x+16)+'px';i.style.top=Math.max(8,y-34)+'px';}
function mahal(k){if(s.ng)nisangah(null);if(s.kilG&&k!='sur'&&k!='arka'){msj('Bu derste yalnız sürücü mahalli açık','bad');return;}yer=k;golge=true;hb=null;birak();kapiKapat();s.ky=k=='kom'?s.ty:0;s.kp=k=='kom'?-.06:k=='kule'?-.1:k=='sur'&&kokMu()?-.02:-.07;yasH=0;$('yak').setAttribute('aria-pressed',false);bh=null;ipucu(null);s.dy=0;if(k=='kule')koltuk(s.koltuk||'orta');ui();}

/* ---- göstergeler ---- */
var pc=matchMedia('(min-width:900px) and (hover:hover) and (pointer:fine)'),goz=new T.Vector3(0,2.5,1.62),zor=false,yas=0,yasH=0,bh=null,ic=function(){return mode=='sur'&&(yer=='kule'||kok());},kok=function(){return mode=='sur'&&yer=='sur';},gc=$('gos'),gx=gc.getContext('2d');
function gos(){var w=gc.clientWidth,h=gc.clientHeight,p=Math.min(2,devicePixelRatio||1),c=s;if(!w)return;if(gc.width!=Math.round(w*p)){gc.width=Math.round(w*p);gc.height=Math.round(h*p);}gx.setTransform(p,0,0,p,0,0);gx.clearRect(0,0,w,h);var r=w>300?Math.min(h/2-2,w/8.7):h/2-2;
function kad(x,v,mx,st,t,lb,rd){var i,a,A=function(q){return 2.36+q/mx*4.71;};gx.beginPath();gx.arc(x,h/2,r,0,6.3);var g=gx.createRadialGradient(x,h/2-r*.4,2,x,h/2,r);g.addColorStop(0,'#1c2a35');g.addColorStop(1,'#060c12');gx.fillStyle=g;gx.fill();gx.lineWidth=2;gx.strokeStyle='#54646f';gx.stroke();
gx.lineWidth=1.4;for(i=0;i<=mx;i+=st){a=A(i);gx.strokeStyle=i>=rd?'#ff6b57':'#cfd9e0';gx.beginPath();gx.moveTo(x+Math.cos(a)*(r-3),h/2+Math.sin(a)*(r-3));gx.lineTo(x+Math.cos(a)*(r-8),h/2+Math.sin(a)*(r-8));gx.stroke();}
a=A(cl(v,0,mx));gx.strokeStyle='#d4b06a';gx.lineWidth=2.6;gx.beginPath();gx.moveTo(x-Math.cos(a)*5,h/2-Math.sin(a)*5);gx.lineTo(x+Math.cos(a)*(r-9),h/2+Math.sin(a)*(r-9));gx.stroke();gx.fillStyle='#eef2f5';gx.textAlign='center';gx.font='700 '+Math.round(r*.4)+'px "Hisar Inter",sans-serif';gx.fillText(t,x,h/2+r*.5);gx.fillStyle='#9fb0be';gx.font='500 10px "Hisar Inter",sans-serif';gx.fillText(lb,x,h/2+r*.78);}
var d=c.run?725+c.rpm*1675:c.mrs?180:0;kad(r+2,d/100,30,5,String(Math.round(d/10)*10),'devir',25);kad(w-r-2,Math.abs(c.v)*3.6,60,10,String(Math.round(Math.abs(c.v)*3.6)),'km/sa',50);
if(w>300){kad(3*r+12,c.yag,100,10,String(Math.round(c.yag)),'yağ psi',101);kad(w-3*r-12,c.isi,160,20,String(Math.round(c.isi)),'ısı °C',120);}
if(nf%8==0){var LM={yag:c.aku&&c.yag<15,isi:c.isi>118,sar:c.aku&&!c.run,fren:c.elf||c.ar.fren&&c.brk>.3,pal:!!c.ar.palet};for(var lk in LM){var le=$('l-'+lk);if(le)le.className=LM[lk]?(lk=='sar'||(lk=='fren'&&!c.ar.fren)?'s':'k'):'';}}
/* eğim: tankın yatışı ve yunuslaması */
gx.save();gx.translate(w/2,h/2);gx.rotate(c.r);gx.strokeStyle=Math.abs(c.r)>.27?'#ff6b57':'#5fd0c8';gx.lineWidth=2;gx.beginPath();gx.moveTo(-8,0);gx.lineTo(8,0);gx.moveTo(0,0);gx.lineTo(0,-6);gx.stroke();gx.restore();}

/* ---- kamera ---- */
var pp0=new T.Vector3(),q1=new T.Quaternion(),mm=new T.Matrix4(),up=new T.Vector3(0,0,1),fw=new T.Vector3(),pp=new T.Vector3(),fovA=55;
function kamera(dt){var c=s||bos,port=innerHeight>innerWidth,sar=(c.sar=(c.sar||0)*Math.exp(-dt*5)),n=c.run?.0011+.0016*c.rpm:0,jx=(Math.random()-.5)*(n+sar*.03),jz=(Math.random()-.5)*(n+sar*.03),f,y,p;
if(mode=='sur'&&yer!='dis'){var q;if(yer=='sur'){y=c.dy;p=c.kp;if(kok()){yas+=(yasH-yas)*Math.min(1,dt*6);pp.copy(goz);q=Math.max(0,Math.cos(c.dy))*(1-yas);pp.y-=.2*q;pp.z+=.03*(1-yas);p-=.13*q;f=port?86-40*yas:72-36*yas;if(port)p-=.1*q;else if(!pc.matches)p-=.06*q;}else{pp.set(-.34,3,1.6);f=port?74:62;}}else if(yer=='kule'){q=c.ng?NGY[c.ng]:KS[c.koltuk]||KS.orta;pp.set(q[0]*Math.cos(c.ty)+q[1]*Math.sin(c.ty),-q[0]*Math.sin(c.ty)+q[1]*Math.cos(c.ty),q[2]);if(c.ng){y=c.ty;p=c.te;f=(port?1.7:1)*q[3]*(c.ng=='ter'&&c.ngz?3:1);}else{y=c.ty+c.dy;p=c.kp;f=(c.koltuk!='orta'?(port?100:90):(port?84:72))-(yasH?30:0);}}else if(yer=='arka'){pp.set(0,-3.3,2.1);y=Math.PI+c.dy;p=c.kp-.12;f=port?76:66;}else{q=c.ty;pp.set(.42*Math.cos(q)-.35*Math.sin(q),-.42*Math.sin(q)-.35*Math.cos(q),3.62);y=c.ky;p=c.kp;f=port?70:58;}
pp0.copy(pp);pp.applyMatrix4(tk.root.matrixWorld);fw.set(Math.sin(y)*Math.cos(p),Math.cos(y)*Math.cos(p),Math.sin(p)).transformDirection(tk.root.matrixWorld);up.set(0,0,1).transformDirection(tk.root.matrixWorld);cam.position.copy(pp);cam.position.x+=jx;cam.position.z+=jz;cam.up.copy(up);cam.lookAt(pp.x+fw.x,pp.y+fw.y,pp.z+fw.z);}
else{if(mode!='sur')c.oy+=dt*.09;y=c.oy+(mode=='sur'?c.h:0);p=c.op;var d=c.od*(port?1.28:1);pp.set(c.x-Math.sin(y)*Math.cos(p)*d,c.y-Math.cos(y)*Math.cos(p)*d,c.z+1.5+Math.sin(p)*d);pp.z=Math.max(pp.z,H(pp.x,pp.y)+.7);cam.up.set(0,0,1);if(c.cp&&mode=='sur')c.cp.lerp(pp,Math.min(1,dt*7));else c.cp=pp.clone();cam.position.copy(c.cp);cam.position.z+=jz*1.5;cam.lookAt(c.x,c.y,c.z+(port&&mode!='sur'?-.4:1.5));f=port?52:42;}
if(bh&&ic()){var bl=tk.root.worldToLocal(bh.clone()).sub(pp0),by=Math.atan2(bl.x,bl.y)-(yer=='kule'?c.ty:0),bp=Math.atan2(bl.z,Math.hypot(bl.x,bl.y));by=Math.atan2(Math.sin(by-c.dy),Math.cos(by-c.dy));c.dy+=by*Math.min(1,dt*4);c.kp+=(bp-c.kp)*Math.min(1,dt*4);if(Math.abs(by)<.02)bh=null;}
if(hb&&kok()){by=hb[0]-c.dy;by=Math.atan2(Math.sin(by),Math.cos(by));c.dy+=by*Math.min(1,dt*7);c.kp+=(hb[1]-c.kp)*Math.min(1,dt*7);if(Math.abs(by)+Math.abs(hb[1]-c.kp)<.012)hb=null;}
cam.near=ic()?.03:.12;fovA+=(f-fovA)*Math.min(1,dt*9);cam.fov=fovA;cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();cam.updateMatrixWorld(true);if(ic())KOK.goz(cam);}

/* kule içinde otururken dışarıdan yalnız gökyüzü görünür: arazi ve bitkiler çizilmez */
var disA=true;function disDunya(v){if(v==disA)return;disA=v;S.children.forEach(function(o){if(o===tk.root||o.isLight||o.gok||o===sun.target)return;if(!v){o.gv=o.visible;o.visible=false;}else if(o.gv!=null){o.visible=o.gv;o.gv=null;}});if(v)golge=true;}
/* ---- sahne güncellemesi ---- */
var kal='oto',bos=null,lz=[0,0];
function poz(c){tk.root.position.set(c.x,c.y,c.z);tk.root.rotation.set(c.p,c.r,-c.h,'ZXY');tk.turret.rotation.z=-c.ty;tk.gun.rotation.x=c.te==null?.012:c.te;tk.dist.value.set(c.dl,c.dr);tk.sus.value.set(c.sus);tk.links();tk.root.updateMatrixWorld(true);
sun.position.set(c.x+sun.d.x*60,c.y+sun.d.y*60,c.z+sun.d.z*60);sun.target.position.set(c.x,c.y,c.z);sun.target.updateMatrixWorld();
lamp.forEach(function(l,i){l.intensity=c.aku?(c.isk==2?(c.uzun?4.4:3.2):c.isk==-2&&!i?.5:0):0;l.position.set(i?1:-1,2.95,1.5);l.target.position.set(i?2.2:-2.2,26,-.6);});
/* palet izi */
[0,1].forEach(function(k){var d=k?c.dr:c.dl,o=lz[k],lx=k?WX:-WX,sh=Math.sin(c.h),ch=Math.cos(c.h),f=function(u){return [c.x+ch*(lx+u)-sh*1.9,c.y-sh*(lx+u)-ch*1.9];};if(!o||Math.abs(d-o.d)>.55){var a=f(-.31),b=f(.31);if(o&&Math.abs(d-o.d)<2&&!c.su)iz.add([o.a,o.b],[a,b],o.d,d);lz[k]={d:d,a:a,b:b};}});}
function kare(ts){requestAnimationFrame(kare);var dt=Math.min(.05,Math.max(.001,(ts-last)/1000));last=ts;if(document.hidden)return;if(!dur)adim(dt);if(mode!='sur'||dur)menuKol();golgeAyar();R.render(S,cam);
ft+=(dt*1000-ft)*.05;nf++;
/* akıcılık: yalnız sürekli yavaşlıkta, en çok üç kez çözünürlük düşer */
if(kal!='yuksek'&&mode=='sur'){if(ft>27)yavas+=dt;else yavas=Math.max(0,yavas-dt);if(yavas>4&&kez<3){kez++;yavas=0;dpr=Math.max(.75,dpr*.82);boy();}}}
var yavas=0,kez=0;
/* gölge haritası: içerideyken yalnız yer değişince, dışarıda telefonda iki karede bir yenilenir */
function golgeAyar(){var c=s||bos;if(ic()&&!c.ng){if(Math.hypot(c.x-gol0[0],c.y-gol0[1])>7)golge=true;}else if(!TEL||nf%2==0)golge=true;if(golge){R.shadowMap.needsUpdate=true;gol0=[c.x,c.y];golge=false;}}
function adim(dt){D.uTm.value+=dt;var c=s||bos;if(mode=='sur'){oku(dt);fizik(dt);c.t+=dt;c.mx=Math.max(c.mx,Math.abs(c.v)*3.6);efekt(dt);parkur();if(window.EGT)EGT.tick(dt);if(mode!='sur')return poz(c);gos();if(c.kapi&&nf%3==0)kpFren();if(nf%6==0)$('g-i').style.width=(sel.t=='parkur'?cl(c.y/E.dur,0,1)*100:0)+'%';
if(c.dol>0&&nf%20==0)sisUI();SES.tick({run:c.run,rpm:c.rpm,load:Math.max(0,c.thr-c.rpm*.6),v:c.v,yaw:c.w,slew:Math.abs(c.tv)*2+(c.pmp?.3:0),inside:yer=='sur'||yer=='kule'});}
else if(mode=='son'){c.thr=0;c.brk=1;fizik(dt);SES.tick({run:c.run,rpm:0,load:0,v:0,yaw:0,slew:0,inside:false});}
poz(c);KOK.tick(c,mode!='sur'?null:yer=='kule'&&!c.ng?'kule':kok()?'sur':null,goz,S.gece);disDunya(!(mode=='sur'&&yer=='kule'&&!c.ng&&c.koltuk!='kup'));if(mode=='sur'&&yer=='kule'&&nf%6==0)kuleDurum();toz.step(dt);kamera(dt);toz.u.uK.value=innerHeight*dpr*.5*cam.projectionMatrix.elements[5];}
function boy(){if(window.SUR&&mode=='sur')ui();R.setPixelRatio(dpr);R.setSize(innerWidth,innerHeight,false);}

/* ---- giriş: dokunma, klavye, oyun kolu ---- */
var K={},tut={};
function surgu(el,f,bit){var id=null;el.addEventListener('pointerdown',function(e){id=e.pointerId;try{el.setPointerCapture(id);}catch(x){}f(e,el.getBoundingClientRect());e.preventDefault();});el.addEventListener('pointermove',function(e){if(e.pointerId==id)f(e,el.getBoundingClientRect());});['pointerup','pointercancel','lostpointercapture'].forEach(function(n){el.addEventListener(n,function(e){if(e.pointerId==id){id=null;bit();}});});}
surgu($('kol'),function(e,r){tut.s=cl((e.clientX-r.left-r.width/2)/(r.width*.36),-1,1);},function(){tut.s=0;});
surgu($('gz'),function(e,r){tut.g=cl(1.08-(e.clientY-r.top)/r.height,.12,1);},function(){tut.g=0;});
surgu($('fr'),function(e,r){tut.f=cl(1.15-(e.clientY-r.top)/r.height*.8,.35,1);},function(){tut.f=0;});
var bak=null,fs={on:false,x:0,g:0,f:0};function fareSur(v){fs.on=v;fs.x=fs.g=fs.f=0;$('fsb').setAttribute('aria-pressed',v);try{if(v&&$('c').requestPointerLock){var pr=$('c').requestPointerLock();if(pr&&pr.catch)pr.catch(function(){});}else if(document.pointerLockElement)document.exitPointerLock();}catch(x){}if(v)msj('Fareyle sürüş: sağa sola çek yön, sol tuş gaz, sağ tuş fren, C ile çık');}
$('fsb').onclick=function(){fareSur(!fs.on);this.blur();};document.addEventListener('pointerlockchange',function(){if(!document.pointerLockElement&&fs.on)fareSur(false);});$('c').addEventListener('contextmenu',function(e){e.preventDefault();});
window.addEventListener('mousemove',function(e){if(fs.on&&mode=='sur')fs.x=cl(fs.x+(e.movementX||0)*.0035,-1,1);else if(ic()&&!bak&&!Object.keys(tt).length&&!TEL){var tn=performance.now();if(tn-ipT<45)return;ipT=tn;var hq=e.target==$('c')?KOK.bul(e.clientX,e.clientY,cam):null;$('c').style.cursor=hq&&(hq.b||hq.v)&&!s.tani?'pointer':'grab';ipucu(hq&&hq.ad&&!(s.tani&&window.MAHAL&&MAHAL.q())?(!s.tani&&hq.b&&BA[hq.b]||hq.ad+(hq.v?' · '+hq.v:'')):null,e.clientX,e.clientY);}});window.addEventListener('mousedown',function(e){if(fs.on){if(e.button==0)fs.g=1;if(e.button==2)fs.f=1;}});window.addEventListener('mouseup',function(e){if(e.button==0)fs.g=0;if(e.button==2)fs.f=0;});
/* bölmedeki gerçek kumandalar: yön kolu tutulup çevrilir, marş ve yakıt kesme basılı tutulur, şalterlere dokunulur, hız kolu büyük kapıda çekilir */
var tt={},SWT={ggor:'Gece görüş cihazı',karart:'Karartma seçici',nbc:'NBC ünitesi',sintine:'Sintine pompası',isitici:'Personel ısıtıcı',iacil:'Isıtıcı acil durum anahtarı',toz:'Kaba toz vantilatörleri',sisle:'Sisleme tertibatı',ydepo:'Yakıt deposu'},ISK={'-2':'Karartma sürüş: maskeli far','-1':'Karartma işaret lambaları','0':'Aydınlatma kapalı','1':'Stop lambası','2':'Servis farları'};
function isikAyar(v){var c=s;if(v==c.isk)return;c.isk=v;c.far=v==2;SES.clack();msj(ISK[v]+(c.aku?'':' · ana kontak kapalı'));ui();}
function gazKilit(){var c=s;if(c.gk){c.gk=0;msj('Gaz pedalı kilidi bırakıldı');}else{c.gk=c.thr>.08?c.thr:.235;msj('Gaz pedalı kilitlendi: '+Math.round((725+c.gk*.95*1675)/50)*50+' devir');}SES.clack();}
function tutBul(e){var t=e.pointerType!='mouse',h=KOK.bul(e.clientX,e.clientY,cam,t?30:10),i,q,L=[[-.17,0,.012],[0,0,.012],[.17,0,.012]];if(h&&h.b)return h;for(i=0;i<3;i++){q=KOK.ekran('yon',cam,L[i]);if(q&&Math.hypot(q[0]-e.clientX,q[1]-e.clientY)<(t?44:16))return {b:'yon'};}return h;}
function kumanda(e){var h=tutBul(e),k,c=s,o,w=c.sw;if(!h||!h.b)return false;k=h.b;if(k=='vites'){kapiAc();return true;}o=tt[e.pointerId]={k:k,x:e.clientX,y:e.clientY,st:c.st,i0:c.isk,m:KOK.ekran(k,cam)};try{$('c').setPointerCapture(e.pointerId);}catch(x){}
if(k=='yon')tut.e=c.st;else if(k=='gaz')tut.g3=.8;else if(k=='fren')tut.f3=1;
else if(k=='mars'){KOK.basili.mars=1;if(c.run)msj('Motor çalışıyor');else{marsBas();o.b=c.mrs>0;}}
else if(k=='ykes'){KOK.basili.ykes=1;SES.clack();if(c.run)msj('Motor durana kadar yakıt kesme anahtarını tut');}
else if(k=='kontak')$('aku').click();else if(k=='ypompa'){c.yp=!c.yp;SES.clack();msj('Yakıt pompaları '+(c.yp?'açık':'kapalı'));}
else if(k=='isik'){KOK.basili.isik=1;msj('Aydınlatma anahtarı: sağa ya da sola çek');}else if(k=='pisik'){c.pisik=(c.pisik+1)%3;SES.clack();msj('Tablo ışığı '+['kapalı','kısık','parlak'][c.pisik]);}
else if(k=='selek'){KOK.basili.selek=1;c.uzun=!c.uzun;SES.clack();msj(c.uzun?'Uzun huzme':'Kısa huzme');}else if(k=='gkilit')gazKilit();
else if(SWT[k]){w[k]=!w[k];SES.clack();msj(SWT[k]+(k=='ydepo'?(w[k]?': sağ depo':': sol depo'):k=='karart'?(w[k]?': karartma sürüş':': enfraruj'):k=='iacil'?(w[k]?' kapalı':' açık'):w[k]?' açık':' kapalı')+(k=='sisle'&&w[k]&&!c.run?' · sis için motor çalışmalı':''));}
ui();return true;}
function surukle(e){var o=tt[e.pointerId],c=s,dx,dy,R1;if(!o||!c)return false;dx=e.clientX-o.x;dy=e.clientY-o.y;if(o.k=='yon'){var a=KOK.ekran('yon',cam,[-.17,0,0]),b=KOK.ekran('yon',cam,[.17,0,0]);R1=a&&b?cl(Math.hypot(a[0]-b[0],a[1]-b[1])*.5,46,170):90;var sd=o.m?cl((o.x-o.m[0])/R1,-1,1):0;tut.e=cl(o.st+(dx+sd*dy*1.3)/R1,-1,1);}else if(o.k=='isik')isikAyar(cl(o.i0+Math.round(dx/26),-2,2));
else if(o.k=='k_tutamak'||o.k=='k_ktut'||o.k=='nisan'){c.hx=cl(dx/110,-1,1);c.hy=cl(-dy/110,-1,1);if(o.k=='nisan'&&!(c.takat&&c.aku&&c.tpb>350)&&!c.kkl){c.ty+=(e.clientX-o.lx)*.0004;c.te=cl(c.te-(e.clientY-o.ly)*.0003,-.1745,.349);}}
else if(o.k=='k_ycark'){if(!c.kkl){c.ty+=(e.clientX-o.lx)*.0007;c.yca=(c.yca||0)+(e.clientX-o.lx)*.05;}}
else if(o.k=='k_pompa'){c.te=cl(c.te-(e.clientY-o.ly)*.0005,-.1745,.349);c.pma=cl(-dy*.006,-.5,.5);}
else if(o.k=='k_kcark'){c.dy-=(e.clientX-o.lx)*.006;c.kca=(c.kca||0)+(e.clientX-o.lx)*.06;}
o.lx=e.clientX;o.ly=e.clientY;return true;}
function birak(e){var o=e?tt[e.pointerId]:null,c=s;if(e&&!o)return false;if(e)delete tt[e.pointerId];else tt={};var var_=function(k){for(var i in tt)if(tt[i].k==k)return true;return false;};if(!var_('yon'))tut.e=0;if(!var_('gaz'))tut.g3=0;if(!var_('fren'))tut.f3=0;KOK.basili={};if(c){c.hx=c.hy=0;c.tut=null;c.pma=0;}if(o&&o.b&&c&&c.mrs>0){c.mrs=0;c.mrt=c.mst=0;SES.marsKes();msj('Motor çalışana kadar marşa basılı tut','bad');}return true;}
/* kule bölmeleri: nişancı, tank komutanı, doldurucu. Tutamaklar kuleyi döndürür ve topu yükseltir; ateşleme yoktur */
var KS={orta:[-.2,-.95,1.86,.12,-.16],nis:[.6,.17,1.9,.02,-.22,.15],kom:[.56,-.45,1.98,.05,.0],kup:[.56,-.51,2.5,0,-.03,.39],dol:[-.56,-.62,1.86,.42,-.1,.3]},NGY={gun:[.62,.9,2.66,7.5],ter:[.62,.9,2.66,5],tel:[.3,1.2,2.64,7.5],lzr:[.75,.2,2.72,6]},NGA={gun:['Gündüz görüş periskobu','8 büyütme'],ter:['Termal görüş periskobu','dar alan, 12 büyütme'],tel:['M105D teleskop','8 büyütme'],lzr:['Lazer mesafe ölçücü','10 büyütme']},
KSW={k_stab:'Stabilizasyon',k_hes:'Hesaplayıcı',k_hareket:'Hareketli hedef seçimi',k_kule:'Komutan kulesi akımı',k_elek:'Stabilizasyon elektronik ünitesi',k_sog:'Soğutucu motor',k_sisak:'Sis havanları akımı',k_tts:'TTS güç konvertörü',k_dem:'Doldurucu emniyet anahtarı',k_vant:'Vantilatör',k_telsiz:'Telsiz'},TRM=['kapalı','beklemede, soğutuyor','açık'],LMD=['kapalı','deneme konumunda','açık','otomatik'];
function kuleNeden(){var c=s;return !c.aku?'Ana kontak kapalı':!c.takat?'Takat anahtarı kapalı':c.kkl?'Kule tespit kilidi kilitli':c.tpb<=350?'Takat basıncı yükseliyor, bekle':'';}
function koltuk(k){var c=s,q=KS[k];if(c.ng)nisangah(null);c.koltuk=k;c.dy=innerHeight>innerWidth&&q[5]!=null?q[5]:q[3];c.kp=q[4];yasH=0;bh=null;kuleUI();}
function kuleUI(){if(!s)return;[].forEach.call($('kb').querySelectorAll('[data-o]'),function(b){b.setAttribute('aria-pressed',b.dataset.o==s.koltuk);});ui();}
function kuleDurum(){var c=s,a=((c.ty%6.2832)+6.2832)%6.2832,si=Math.round(a/.5236)%12||12;$('kb-d').textContent='Takat '+Math.round(c.tpb/10)*10+' psi · Kule '+si+' istikameti · Yükseliş '+(c.te>=0?'+':'−')+Math.abs(Math.round(c.te*57.3))+'°'+(c.stabok&&c.kw.k_stab?' · Stabilizasyon açık':'');}
function nisangah(t){var c=s,sog;if(!t){c.ng=null;$('ng').hidden=true;$('c').style.filter='';golge=true;kuleUI();return;}
if(t=='ter'){sog=c.t<c.tcool;if(!c.aku||!c.kw.k_tts||c.term!=2||sog){msj(!c.aku?'Ana kontak kapalı':!c.kw.k_tts?'TTS güç konvertörü kapalı':c.term==0?'Termal kapalı: çalıştırma anahtarını önce BEKLE konumuna al':sog?'Termal soğutuyor: SOĞUTMA lambası sönünce AÇIK konumuna al':'Çalıştırma anahtarını AÇIK konumuna al','bad');return;}}
if(t=='lzr'&&(!c.aku||!c.lmod)){msj(!c.aku?'Ana kontak kapalı':'Lazer mesafe ölçücü kapalı: çalıştırma anahtarını aç','bad');return;}
c.ng=t;c.ngz=0;c.elc=0;$('ng').hidden=false;$('c').style.filter=t=='ter'?'grayscale(1) sepia(1) hue-rotate(68deg) saturate(1.5) contrast(1.35) brightness(.82)':'';$('ng-a').textContent=NGA[t][0];$('ng-m').textContent=NGA[t][1];$('ng-z').hidden=t!='ter';golge=true;kuleUI();}
function mesafeOlc(){var c=s,y=c.h+c.ty,p=c.te+c.p*Math.cos(c.ty),x0,y0,z0,d;if(!c.aku||c.lmod<2){msj(!c.aku?'Ana kontak kapalı':c.lmod==1?'Deneme konumu: ekranda deneme değeri görünür':'Lazer mesafe ölçücü kapalı: çalıştırma anahtarını aç','bad');if(c.aku&&c.lmod==1){$('ng-m').textContent='Deneme 8888';KOK.yaz('mesafe','8888');}return;}
yerel(0,1.6,2.0,v1);for(d=20;d<4000;d+=4){x0=v1.x+Math.sin(y)*Math.cos(p)*d;y0=v1.y+Math.cos(y)*Math.cos(p)*d;z0=v1.z+Math.sin(p)*d;if(z0<H(x0,y0))break;}SES.tone(1400,1400,.06,.08);c.mes=d<4000?Math.round(d/5)*5:0;KOK.yaz('mesafe',c.mes?String(c.mes):'0 0 0 0');d=c.mes?'Mesafe '+c.mes+' m':'Yansıma yok';$('ng-m').textContent=d;msj(d,c.mes?'ok':'');}
function kuleEl(e){var c=s,h,k,o,w=c.kw,n;if(c.ng){tt[e.pointerId]={k:'nisan',x:e.clientX,y:e.clientY,lx:e.clientX,ly:e.clientY};n=kuleNeden();if(n&&!c.elc){c.elc=1;msj(n+'. Kule el çarkıyla yavaş yöneltiliyor');}try{$('c').setPointerCapture(e.pointerId);}catch(x){}return true;}
h=KOK.bul(e.clientX,e.clientY,cam,e.pointerType!='mouse'?26:8);if(!h||!h.b)return false;k=h.b;o=tt[e.pointerId]={k:k,x:e.clientX,y:e.clientY,lx:e.clientX,ly:e.clientY};try{$('c').setPointerCapture(e.pointerId);}catch(x){}
if(k=='k_tutamak'||k=='k_ktut'){c.tut=k=='k_ktut'?'k':'n';n=kuleNeden();if(n)msj(n,'bad');}
else if(k=='k_ycark'){if(c.kkl)msj('Kule tespit kilidi kilitli','bad');}else if(k=='k_pompa'||k=='k_kcark'){}
else if(k=='k_takat'){c.takat=!c.takat;SES.clack();msj(c.takat?(c.aku?'Takat açık: basınç 1175–1275 psi olana kadar bekle':'Takat anahtarı açık, ana kontak kapalı'):'Takat kapalı');}
else if(k=='k_stabh'){w[k]=!w[k];c.stabt=c.t;SES.clack();msj(w[k]?'Stabilizasyon hazırlanıyor: ikaz lambası yanınca STAB anahtarını aç':'Stabilizasyon hazır anahtarı kapalı');}
else if(k=='k_htest'){c.htest=c.t;SES.clack();msj('Lamba denemesi: önce bütün lambalar, sonra yalnız hesaplayıcı faal lambası yanar');}
else if(k=='k_ttest'){c.ttest=c.t;SES.clack();msj('Termal lamba denemesi');}
else if(k=='k_term'){c.term=(c.term+1)%3;if(c.term==1)c.tcool=c.t+12;SES.clack();msj('Termal görüş periskobu '+TRM[c.term]);}
else if(k=='k_lmod'){c.lmod=(c.lmod+1)%4;SES.clack();msj('Lazer mesafe ölçücü '+LMD[c.lmod]);}
else if(k=='k_lzr'){KOK.basili[k]=1;mesafeOlc();}
else if(/^k_c\d$/.test(k)){KOK.basili[k]=1;c.cep=+k.charAt(3);SES.clack();msj('Cephane seçme: '+['SABOT','HEAT','HEP','eğitim'][c.cep-1]);}
else if(k=='k_top'||k=='k_mk'){w[k]=!w[k];SES.clack();msj((k=='k_top'?'Top':'Kule makineli tüfeği')+' devre anahtarı '+(w[k]?'açık':'kapalı')+'. Bu simülatörde atış yok, yalnız anahtarın yeri öğretilir');}
else if(k=='k_kilit'){c.kkl=!c.kkl;SES.clack();msj(c.kkl?'Kule tespit kilidi kilitli':'Kule tespit kilidi açık');}
else if(k=='k_semk'||k=='k_semd'){KOK.basili[k]=1;SES.clack();if(w.k_stab){w.k_stab=false;msj('Stabilizasyon emniyet anahtarına basıldı: stabilizasyon kapandı, hazır konumunda');}else msj('Stabilizasyon emniyet anahtarı: stabilizasyon çalışırken basılırsa sistemi hazır konumuna alır');}
else if(k=='k_tavan'){c.tavan=c.tavan===false;SES.clack();msj(c.tavan?'Tavan lambaları açık':'Tavan lambaları kapalı');}
else if(k=='k_sisl'||k=='k_sisr'){KOK.basili[k]=1;if(!w.k_sisak)msj('Sis havanları akım anahtarı kapalı','bad');else{c.em=true;sisAt(k=='k_sisl'?'l':'r');}}
else if(k=='k_goz')nisangah('gun');else if(k=='k_tgoz'||k=='k_kterm')nisangah('ter');else if(k=='k_tel')nisangah('tel');else if(k=='k_lgoz')nisangah('lzr');
else if(KSW[k]){w[k]=!w[k];SES.clack();if(k=='k_stab'&&w[k]&&!c.stabok)msj('Stabilizasyon hazır değil: elektronik ünite, soğutucu motor, takat ve hazır lambası gerekli','bad');else msj(KSW[k]+(w[k]?' açık':' kapalı'));}
return true;}
[].forEach.call($('kb').querySelectorAll('[data-o]'),function(b){b.onclick=function(){koltuk(b.dataset.o);};});$('ng-c').onclick=function(){nisangah(null);};$('ng-l').onclick=mesafeOlc;$('ng-z').onclick=function(){s.ngz=s.ngz?0:1;$('ng-m').textContent=s.ngz?'geniş alan, 4 büyütme':'dar alan, 12 büyütme';};
/* büyük hız kolu kapısı */
var KP={x:150,y:50,s:null},KY={P:[150,50],N:[70,50],L:[150,120],H:[150,190],R:[70,260]},KA={P:'Park: marş ve fren kilidi. Çıkarken frene bas.',N:'Nötr: bekleme ve nokta dönüşü.',L:'Alçak hız: kalkış, çamur, bozuk ve dik arazi. En çok 16 km/sa.',H:'Yüksek hız: düz yolda normal sürüş. En çok 48 km/sa.',R:'Geri hız: yalnız tank durmuşken. En çok 11 km/sa.'};
function kpCiz(){$('kp-t').setAttribute('transform','translate('+KP.x.toFixed(1)+' '+KP.y.toFixed(1)+')');[].forEach.call($('kp-s').querySelectorAll('text'),function(t){t.setAttribute('class',t.dataset.g==s.g?'s':'');});$('kp-b').textContent=KA[s.g];}
function kpYerles(){var q=KY[s.g];KP.x=q[0];KP.y=q[1];KP.s=null;kpCiz();}
function kpFren(){var c=s,f=c.fp||0;$('kp-f').setAttribute('aria-pressed',c.brk>.3);$('kp-p').textContent=Math.round(f/10)*10+' psi';$('kp-i').style.width=Math.min(100,f/13)+'%';$('kp-i').className=f>900?'k':f>=750?'y':'';}
function kapiAc(){if(!s||s.ok||mode!='sur')return;s.kapi=true;$('kapi').hidden=false;kpYerles();kpFren();}
function kapiKapat(){if(s)s.kapi=false;$('kapi').hidden=true;tut.f4=0;KP.s=null;}
function kpTasi(e){var r=$('kp-s').getBoundingClientRect(),px=(e.clientX-r.left)/r.width*220,py=(e.clientY-r.top)/r.height*310,k,g=null;
if(KP.x>74){KP.x=cl(px,70,150);if(KP.x<=74)KP.x=70;}if(KP.x<=74){KP.x=70;KP.y=cl(py,50,260);for(k in {P:1,L:1,H:1})if(Math.abs(KP.y-KY[k][1])<12&&px>98){KP.y=KY[k][1];KP.x=cl(px,70,150);}}
if(KP.x>=136)g=KP.y==50?'P':KP.y==120?'L':'H';else if(KP.x==70&&KP.y<=58)g='N';else if(KP.x==70&&KP.y>=250)g='R';if(g&&g!=s.g&&!vites(g)){KP.s=null;kpYerles();return;}kpCiz();}
$('kp-s').addEventListener('pointerdown',function(e){e.preventDefault();if(e.target.dataset&&e.target.dataset.g){vites(e.target.dataset.g);kpYerles();return;}KP.s=e.pointerId;try{this.setPointerCapture(e.pointerId);}catch(x){}kpTasi(e);});
$('kp-s').addEventListener('pointermove',function(e){if(KP.s==e.pointerId)kpTasi(e);});['pointerup','pointercancel'].forEach(function(n){$('kp-s').addEventListener(n,function(e){if(KP.s==e.pointerId)kpYerles();});});
$('kp-f').onclick=function(){tut.f4=tut.f4?0:1;};$('kp-k').onclick=kapiKapat;
$('c').addEventListener('pointerdown',function(e){if(fs.on)return;ipucu(null);bh=null;if(s&&s.tani)s.bx=[e.clientX,e.clientY,performance.now()];else if(kok()&&e.button<1&&kumanda(e))return;else if(yer=='kule'&&e.button<1&&kuleEl(e))return;bak={i:e.pointerId,x:e.clientX,y:e.clientY};});window.addEventListener('pointermove',function(e){if(mode!='sur')return;if(tt[e.pointerId])return surukle(e);if(!bak||bak.i!=e.pointerId)return;var dx=(e.clientX-bak.x)*.0042,dy=(e.clientY-bak.y)*.0036;bak.x=e.clientX;bak.y=e.clientY;bakis(dx,dy);});$('c').addEventListener('pointerup',function(e){if(s&&s.tani&&s.bx&&Math.hypot(e.clientX-s.bx[0],e.clientY-s.bx[1])<9&&performance.now()-s.bx[2]<700){var h=KOK.bul(e.clientX,e.clientY,cam);if(h&&window.MAHAL)MAHAL.sec(h.ad);}});
['pointerup','pointercancel'].forEach(function(n){window.addEventListener(n,function(e){birak(e);if(bak&&bak.i==e.pointerId)bak=null;});});
$('c').addEventListener('wheel',function(e){if(s&&ic()){yasH=e.deltaY<0?1:0;return;}if(s)s.od=cl(s.od*(e.deltaY>0?1.1:.9),7,34);},{passive:true});
function bakis(dx,dy){var c=s;if(dx||dy)hb=null;if(yer=='dis'){c.oy+=dx;c.op=cl(c.op+dy,-.02,1.2);}else if(yer=='kule'){c.dy-=dx;c.kp=cl(c.kp+dy,-1.1,1.1);}else if(yer=='sur'&&kok()){c.dy-=dx;c.kp=cl(c.kp+dy,-1.4,1.3);}else if(yer=='sur'||yer=='arka'){c.dy=cl(c.dy-dx,-1.1,1.1);c.kp=cl(c.kp+dy,-.3,.25);}else{c.ky-=dx;c.kp=cl(c.kp+dy,-.7,.5);}}
document.addEventListener('keydown',function(e){var k=e.key.toLowerCase(),tg=e.target.tagName;if(mode!='sur'||dur){if(tg=='INPUT'&&k!='escape')return;if(k=='enter'&&(tg=='BUTTON'||tg=='A'))return;if(menuTus(k))e.preventDefault();return;}if(k=='escape'){duraklat(true);return;}if('wasd'.indexOf(k)>=0||k.indexOf('arrow')==0||k==' '){K[k]=1;e.preventDefault();return;}if(e.repeat)return;if('pnlhr'.indexOf(k)>=0)vites(k.toUpperCase());else if(k=='1')mahal('sur');else if(k=='2')mahal('kom');else if(k=='3')mahal('dis');else if(k=='4')mahal('arka');else if(k=='5')mahal('kule');else if(k=='z')$('yak').click();else if(k=='b')$('aku').click();else if(k=='m')marsTus();else if(k=='f')$('far').click();else if(k=='g')gazKilit();else if(k=='v'){if(s.kapi)kapiKapat();else kapiAc();}else if(k=='t')$('kul').click();else if(k=='x')$('sis').click();else if(k=='c')fareSur(!fs.on);});
document.addEventListener('keyup',function(e){K[e.key.toLowerCase()]=0;});window.addEventListener('blur',function(){K={};tut.s=tut.g=tut.f=0;birak();});
var AY=null;function ayar(v){if(v!==undefined){kayit('tankatis.kol3b',v);AY=null;}if(!AY){AY=kayit('tankatis.kol3b');if(!AY||!AY.y||!AY.g||!AY.f)AY={y:{a:0,s:1},g:{b:7},f:{b:6}};}return AY;}
function kolBul(){var q=navigator.getGamepads?navigator.getGamepads():[],i;for(i=0;i<q.length;i++)if(q[i]&&q[i].connected)return q[i];return null;}
var pb=[];function oku(dt){var c=s,g=Math.max(tut.g||0,tut.g3||0,c.gk||0,K.w||K.arrowup?.85:0),f=Math.max(tut.f||0,tut.f3||0,tut.f4||0,K.s||K.arrowdown||K[' ']?1:0),y=(tut.s||0)+(tut.e||0)+(K.d||K.arrowright?1:0)-(K.a||K.arrowleft?1:0),ps=navigator.getGamepads?navigator.getGamepads():[],p,i,b,d;for(i=0;i<ps.length;i++)if(ps[i]&&ps[i].connected){p=ps[i];break;}
if(p){d=function(v){return Math.abs(v)<.1?0:(v-Math.sign(v)*.1)/.9;};b=p.buttons.map(function(x){return x.value;});var KA=ayar(),ek=function(q){if(q.b!=null)return b[q.b]||0;var v=((p.axes[q.a]||0)-q.r)/(q.u-q.r);return cl(v<.05?0:v,0,1);};d.y=d((p.axes[KA.y.a]||0)*KA.y.s);y+=d.y;g=Math.max(g,ek(KA.g));f=Math.max(f,ek(KA.f));if(yer=='kule'&&c.ng&&!KA.ozel){if(!Object.keys(tt).length){c.hx=d(p.axes[2]||0);c.hy=-d(p.axes[3]||0);}}else if(!KA.ozel)bakis(-d(p.axes[2]||0)*dt*1.9,d(p.axes[3]||0)*dt*1.3);
if(c.sar>.25&&performance.now()-(c.tit||0)>260){c.tit=performance.now();try{if(p.vibrationActuator)p.vibrationActuator.playEffect('dual-rumble',{duration:220,strongMagnitude:Math.min(1,c.sar),weakMagnitude:.4});}catch(x){}}
var bas=function(n){return b[n]>.5&&!(pb[n]>.5);},SI='PNLHR',ix=SI.indexOf(c.g);if(bas(0))$('kul').click();if(bas(2))$('sis').click();if(bas(8))duraklat(true);if(bas(3))mahal(yer=='sur'?'kom':yer=='kom'?'kule':yer=='kule'?'dis':yer=='dis'?'arka':'sur');if(bas(5)||bas(12))vites(SI[Math.min(4,ix+1)]);if(bas(4)||bas(13))vites(SI[Math.max(0,ix-1)]);if(bas(9)){if(!c.aku)$('aku').click();else marsBas();}pb=b;}
if(fs.on){y+=fs.x;g=Math.max(g,fs.g);f=Math.max(f,fs.f);}c.sg=cl(y,-1,1);c.brk+=(f-c.brk)*Math.min(1,dt*12);c.thr+=(g-c.thr)*Math.min(1,dt*7);$('kg').setAttribute('transform','rotate('+(c.st*24).toFixed(1)+' 115 118)');$('gz').firstChild.style.height=c.thr*100+'%';$('fr').firstChild.style.height=c.brk*100+'%';}
'PNLHR'.split('').forEach(function(g){var b=document.createElement('button');b.type='button';b.textContent=g;b.onclick=function(){vites(g);};$('vit').appendChild(b);});
[].forEach.call($('bk').children,function(b){b.onclick=function(){hb=BK[b.dataset.b];yasH=hb[2];$('yak').setAttribute('aria-pressed',false);if(b.dataset.b=='vit')kapiAc();ui();};});
[].forEach.call($('yer').querySelectorAll('[data-k]'),function(b){b.onclick=function(){mahal(b.dataset.k);};});
$('aku').onclick=function(){s.aku=!s.aku;SES.clack();msj(s.aku?'Ana kontak açık':'Ana kontak kapalı');ui();};$('mars').onclick=marsTus;$('far').onclick=function(){if(!s.aku){msj('Önce ana kontağı aç','bad');return;}isikAyar(s.isk==2?0:2);};
$('kul').onclick=function(){s.tl=!s.tl;if(s.tl&&yer!='kom')mahal('kom');msj(s.tl?'Kule, komutanın baktığı yöne döner':'Kule kilitlendi');ui();};
$('sis').onclick=function(){var p=$('sisp');p.hidden=!p.hidden;$('sis').setAttribute('aria-pressed',!p.hidden);sisUI();};$('s-em').onclick=function(){s.em=!s.em;SES.clack();sisUI();};[].forEach.call(document.querySelectorAll('[data-s]'),function(b){b.onclick=function(){sisAt(b.dataset.s);};});
$('s-dol').onclick=function(){if(s.g!='P'||Math.abs(s.v)>.1){msj('Doldurmak için dur ve P\'ye al','bad');return;}s.em=false;s.dol=8;sisUI();};
$('ses').onclick=function(){SES.set(!SES.on);$('ses').setAttribute('aria-pressed',SES.on);};
$('yak').onclick=function(){yasH=yasH?0:1;this.setAttribute('aria-pressed',!!yasH);ui();};
$('cik').onclick=function(){var t=s&&s.tani||sel.t=='serbest';SES.stopAll();if(window.EGT)EGT.cik();if(window.MAHAL)MAHAL.kapat();if(t)anaEkran();else secim();};

/* ---- ekranlar ---- */
function sec(id,L,k){var b=$(id);b.innerHTML='';L.forEach(function(q){var x=document.createElement('button');x.type='button';x.textContent=q[1];x.setAttribute('aria-pressed',sel[k]==q[0]);x.onclick=function(){sel[k]=q[0];if(k=='h')hava(q[0]);secim();};b.appendChild(x);});}
/* uygulamanın ana ekranı */
/* menülerde klavye ve oyun koluyla gezinme; sürüşte duraklatma */
var OD=null,odT=0;
function odList(){var k=['drk','tus','kol3','aya','kar','rap','son','bas','ana'].map($).filter(function(e){return e&&!e.hidden;})[0];if(k&&k.id=='drk'&&!$('tus').hidden)k=$('tus');return k?[].filter.call(k.querySelectorAll('button,a[href]'),function(b){return b.offsetParent&&!b.disabled;}):[];}
function odSec(b){if(OD)OD.classList.remove('odak');OD=b;if(b){b.classList.add('odak');if(b.scrollIntoView)b.scrollIntoView({block:'nearest'});}}
function odGit(dx,dy){var L=odList(),r,c,en=null,es=1e9;if(!L.length)return;if(!OD||L.indexOf(OD)<0){odSec(L[0]);return;}r=OD.getBoundingClientRect();c=[r.left+r.width/2,r.top+r.height/2];L.forEach(function(b){if(b==OD)return;var q=b.getBoundingClientRect(),x=q.left+q.width/2-c[0],y=q.top+q.height/2-c[1],d=x*dx+y*dy,o=Math.abs(x*dy)+Math.abs(y*dx);if(d<6)return;d+=o*2.2;if(d<es){es=d;en=b;}});if(en)odSec(en);}
function odBas(){var L=odList();if(OD&&L.indexOf(OD)>=0)OD.click();else if(L.length)odSec(L[0]);}
function odGeri(){var L=odList(),i,b;if(mode=='sur'&&dur&&$('tus').hidden){duraklat(false);return;}for(i=0;i<L.length;i++){b=L[i];if(b.hasAttribute('data-kapat')||/^(kl-k|ay-k|b-gr|o-m)$/.test(b.id)||/^(Kapat|Tamam|‹)/.test(b.textContent)){b.click();return;}}}
function menuTus(k){if(k=='arrowup')odGit(0,-1);else if(k=='arrowdown')odGit(0,1);else if(k=='arrowleft')odGit(-1,0);else if(k=='arrowright')odGit(1,0);else if(k=='enter')odBas();else if(k=='escape')odGeri();else return false;return true;}
function menuKol(){var p=kolBul(),t=performance.now(),b,x,y,ek;if(!p)return;ek=!ayar().ozel;b=p.buttons.map(function(q){return q.value;});x=(b[15]>.5?1:0)-(b[14]>.5?1:0)||(ek&&Math.abs(p.axes[0])>.6?Math.sign(p.axes[0]):0);y=(b[13]>.5?1:0)-(b[12]>.5?1:0)||(ek&&Math.abs(p.axes[1])>.6?Math.sign(p.axes[1]):0);if(!x&&!y)odT=0;else if(t-odT>240){odT=t;if(y)odGit(0,y);else odGit(x,0);}if(b[0]>.5&&!(pb[0]>.5))odBas();if(b[1]>.5&&!(pb[1]>.5))odGeri();if(mode=='sur'&&dur&&b[8]>.5&&!(pb[8]>.5))duraklat(false);pb=b;}
function duraklat(v){if(mode!='sur'||(s&&s.tani))return;dur=v;$('drk').hidden=!v;if(v){kapiKapat();K={};birak();SES.stopAll();odSec($('dk-d'));}else{odSec(null);last=performance.now();}}
$('dk-d').onclick=function(){duraklat(false);};$('dk-k').onclick=function(){$('tus').hidden=false;};$('dk-c').onclick=function(){duraklat(false);$('cik').click();};
function menuIpucu(){var p=kolBul();$('a-i').textContent=p?'Oyun kolu bağlı. Yön tuşlarıyla gez, A ile seç, B ile geri dön.':pc.matches?'Ok tuşlarıyla gez, Enter ile seç. Oyun kolu ya da direksiyon takılırsa kendiliğinden tanınır.':'';if((p||pc.matches)&&mode!='sur'&&!$('ana').hidden&&(!OD||odList().indexOf(OD)<0))odSec($('an').children[0]);}
window.addEventListener('gamepadconnected',menuIpucu);window.addEventListener('gamepaddisconnected',menuIpucu);
function anaEkran(){secim();$('bas').hidden=true;$('ana').hidden=false;$('a-v').textContent='Sürüm 40';surum();menuIpucu();}
[].forEach.call($('an').children,function(b){b.onclick=function(){var a=b.dataset.a;SES.wake();if(a=='ders'){if(sel.t=='serbest')sel.t='ders';secim();}else if(a=='serbest'){sel.t='serbest';basla();mahal('sur');}else if(a=='ic'){$('ana').hidden=true;MAHAL.ac('sur');}else if(a=='karne')EGT.karne();else if(a=='atis')location.href='../index.html?atis=1';else $('aya').hidden=false;};});
$('b-gr').onclick=anaEkran;$('ay-k').onclick=function(){$('aya').hidden=true;};$('ay-s').onclick=function(){SES.set(!SES.on);this.textContent='Ses: '+(SES.on?'açık':'kapalı');$('ses').setAttribute('aria-pressed',SES.on);if(SES.on){SES.starter();}};
/* yeni sürüm: ana ekranda Güncelle düğmesi çıkar, basınca yeni sürüm açılır */
function surum(){if(location.protocol=='file:')return;fetch('../version.json?t='+Date.now(),{cache:'no-store'}).then(function(r){return r.json();}).then(function(j){if(j&&j.v>40){$('a-g').hidden=false;$('a-n').textContent=j.not||'';$('a-g').onclick=function(){location.replace('index.html?s='+j.v);};}}).catch(function(){});}
document.addEventListener('visibilitychange',function(){if(!document.hidden)surum();});
function secim(){mode='bas';kapiKapat();$('ana').hidden=true;if(s)bos=s;s=null;bos=bos||yeni();bos.thr=0;bos.od=12;$('oyun').hidden=true;$('son').hidden=true;$('bas').hidden=false;document.body.className='';sec('b-t',[['ders','Dersler'],['parkur','Tam parkur']],'t');if(window.EGT)EGT.ekran();sec('b-h',Object.keys(HAVA).map(function(k){return [k,HAVA[k][0]];}),'h');}
function basla(){SES.wake();s=yeni();lz=[0,0];$('msj').className='';koni.forEach(function(o){o.d=0;o.m.rotation.set(Math.PI/2,0,0);o.m.position.z=o.z;});mode='sur';$('bas').hidden=$('ana').hidden=$('son').hidden=true;$('oyun').hidden=false;$('sisp').hidden=true;$('sis').setAttribute('aria-pressed',false);s.oy=.25;gorev();ipucu(null);sisUI();mahal('dis');if(sel.t=='serbest')$('g-m').textContent='Ana kontağı aç, gaza basıp marşa basılı tut. Frene bas, hız kolunu L\'ye al.';}
$('b-go').onclick=function(){if(sel.t=='ders'&&window.EGT)EGT.basla();else basla();};$('o-t').onclick=basla;$('o-m').onclick=secim;

/* ---- kurulum ---- */
function levha(t,x,y){var c=document.createElement('canvas');c.width=512;c.height=160;var g=c.getContext('2d');g.fillStyle='#12222e';g.fillRect(0,0,512,160);g.strokeStyle='#d4b06a';g.lineWidth=8;g.strokeRect(8,8,496,144);g.fillStyle='#eef2f5';g.font='700 62px "Hisar Inter",Arial';g.textAlign='center';g.textBaseline='middle';g.fillText(t,256,84);var tx=new T.CanvasTexture(c);tx.encoding=T.sRGBEncoding;var G=new T.Group(),m=new T.Mesh(new T.PlaneGeometry(2.7,.85),new T.MeshStandardMaterial({map:tx,roughness:.8,side:T.DoubleSide}));m.rotation.x=Math.PI/2;m.position.z=1.9;m.castShadow=true;G.add(m);[-1,1].forEach(function(k){var p=new T.Mesh(new T.CylinderGeometry(.05,.05,2.3,7),new T.MeshStandardMaterial({color:0x4d5256,roughness:.7}));p.rotation.x=Math.PI/2;p.position.set(k*1.1,.06,1.15);G.add(p);});G.position.set(x,y,H(x,y));S.add(G);}
var adimlar=[function(){DUNYA.tel=TEL;R=new T.WebGLRenderer({canvas:$('c'),antialias:true,powerPreference:'high-performance'});R.outputEncoding=T.sRGBEncoding;R.toneMapping=T.ACESFilmicToneMapping;R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;dpr=Math.min(devicePixelRatio||1,1.5);R.shadowMap.autoUpdate=false;boy();window.SUR={zorla:function(v){zor=v;},fov:function(v){yasH=v;},bakYer:function(v){bh=v;},ayar:ayar,kolBul:kolBul,st:function(){return s;},sel:sel,HAVA:HAVA,hava:hava,msj:msj,hata:hata,mahal:mahal,ui:ui,gorev:gorev,kayit:kayit,sisUI:sisUI,kal:function(){return kal;},kalSet:function(k){kal=k;if(k=='yuksek'){dpr=Math.min(devicePixelRatio||1,2);sun.shadow.mapSize.set(4096,4096);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null;}boy();}},basla:function(){basla();return s;},dur:function(v){dur=v;if(v)SES.stopAll();},secim:secim,bitmis:function(){mode='son';$('oyun').hidden=true;document.body.className='';yer='dis';SES.stopAll();}};S=new T.Scene();S.fog=new T.FogExp2(0,.0004);cam=new T.PerspectiveCamera(50,1,.12,7000);hemi=new T.HemisphereLight();hemi.position.set(0,0,1);S.add(hemi);sun=new T.DirectionalLight();sun.d=new T.Vector3();sun.castShadow=true;sun.shadow.mapSize.set(TEL?1024:2048,TEL?1024:2048);sun.shadow.bias=-.0005;sun.shadow.normalBias=.03;var c=sun.shadow.camera;c.left=c.bottom=-15;c.right=c.top=15;c.near=5;c.far=130;S.add(sun);S.add(sun.target);D.gok(S);},
function(){D.arazi(S);su=new T.Mesh(new T.PlaneGeometry(26,64,26,64),new T.MeshStandardMaterial({color:0x1b231c,roughness:.12,metalness:0,transparent:true,opacity:.74}));su.material.onBeforeCompile=function(q){q.uniforms.uTm=D.uTm;q.vertexShader='varying vec2 wq;\n'+q.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nwq=position.xy;');q.fragmentShader='uniform float uTm;varying vec2 wq;\n'+q.fragmentShader.replace('#include <normal_fragment_maps>','normal=normalize(normal+vec3(sin(wq.x*2.1+uTm*1.6)*.05+sin(wq.y*5.3-uTm*2.3)*.03,sin(wq.y*2.7+uTm*1.3)*.05+sin((wq.x+wq.y)*4.1+uTm*2.)*.03,0.));');};su.position.set(-8,471,D.suZ);su.receiveShadow=true;S.add(su);},
function(){D.bitki(S);},
function(){ai--;adimlar[ai]=function(){tk=D.tank();S.add(tk.root);KOK.kur(tk.root,tk.turret);KOK.dis=(function(){var L=tk.turret.children.slice(0,-1);return function(g){tk.hull.visible=!g;tk.root.children.forEach(function(o){if(o.isInstancedMesh)o.visible=!g;});tk.turret.visible=g!='sur';L.forEach(function(o){o.visible=!g;});};})();iz=D.iz(S,1600);toz=D.parca(S,1500,false);lamp=[0,1].map(function(){var l=new T.SpotLight(0xffe9c0,3.2,95,.42,.6,1.1);l.visible=sel.h!='acik';l.intensity=0;tk.root.add(l);tk.root.add(l.target);return l;});};bekle=true;KOK.yukle(40,function(){bekle=false;kur();},function(){$('y-t').textContent='Bağlantı kesildi. Yeniden denemek için dokun.';$('yuk').onclick=function(){location.reload();};});},
function(){var cg=new T.ConeGeometry(.24,.75,14),cm=new T.MeshStandardMaterial({color:0xff5a14,roughness:.6}),y;for(y=E.gecit[0];y<=E.gecit[1];y+=5.6)[-2.55,2.55].forEach(function(d){var x=-14+d,m=new T.Mesh(cg,cm),z=H(x,y)+.37;m.rotation.x=Math.PI/2;m.position.set(x,y,z);m.castShadow=true;S.add(m);koni.push({m:m,x:x,y:y,z:z,d:0});});
[['Dar geçit',-7.5,84],['Hendek · 8 km/sa',7.4,176],['Dik engel · 5 km/sa',21.5,250],['Yan eğim · 10 km/sa',7.6,340],['Su geçidi · 6 km/sa',-.4,444],['Hızlı yol · H',17.6,584],['Yavaşla',17.5,732],['Dur · P',7.4,E.dur]].forEach(function(q){levha(q[0],q[1],q[2]);});
var l=new T.Mesh(new T.PlaneGeometry(9,.5,18,1),new T.MeshStandardMaterial({color:0xf2f2ec,roughness:.9,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-8})),p=l.geometry.attributes.position,i;for(i=0;i<p.count;i++)p.setZ(i,H(p.getX(i),E.dur+p.getY(i))+.04);l.geometry.computeVertexNormals();l.position.set(0,E.dur,0);l.receiveShadow=true;S.add(l);
bos=yeni();hava(sel.h);}];
var ai=0,bekle=false;function kur(){if(bekle)return;if(ai<adimlar.length){try{adimlar[ai++]();}catch(e){$('y-t').textContent='Bu cihazda üç boyutlu görüntü açılamadı.';throw e;}$('y-i').style.width=ai/(adimlar.length+1)*100+'%';if(!bekle)setTimeout(kur,20);return;}if(!window.EGT){var e=document.createElement('script');e.src='egitim.js?v=40';e.onload=function(){var q=document.createElement('script');q.src='mahal.js?v=40';q.onload=q.onerror=kur;document.body.appendChild(q);};e.onerror=kur;document.body.appendChild(e);if(!window.__eg){window.__eg=1;return;}}
$('yuk').hidden=true;$('ay-y').appendChild($('b-kd'));$('ay-y').appendChild($('b-x'));$('b-kr').remove();anaEkran();for(var i=0;i<120;i++)fizikBos();isit();last=performance.now();if(!window.__dur)requestAnimationFrame(kare);window.__hazir=1;}
/* ön hazırlık: bütün görüşler bir kez çizilir, oyun sırasında derleme beklenmez */
function isit(){var e=s,m0=mode,y0=yer;s=bos;mode='sur';R.setSize(64,64,false);['sur','kule','dis'].forEach(function(k){yer=k;poz(bos);KOK.tick(bos,k=='dis'?null:k,goz,S.gece);kamera(.01);S.traverse(function(o){if(o.isMesh&&o.frustumCulled){o.frustumCulled=false;o.fc=1;}});R.shadowMap.needsUpdate=true;R.render(S,cam);S.traverse(function(o){if(o.fc){o.frustumCulled=true;o.fc=0;}});});s=e;mode=m0;yer=y0;KOK.tick(bos,null,goz,S.gece);SES.hazirla();boy();golge=true;}
function fizikBos(){var e=s;s=bos;fizik(.016);s=e;}
window.addEventListener('resize',function(){if(R)boy();});
document.addEventListener('gesturestart',function(e){e.preventDefault();});
window.__t={kam:function(){return cam;},st:function(){return s;},set:function(o){for(var k in o)s[k]=o[k];},adim:function(n,dt){for(var i=0;i<n;i++){nf++;adim(dt||.0167);}},ciz:function(g){if(g!==0)R.shadowMap.needsUpdate=true;R.render(S,cam);},basla:basla,mahal:mahal,hava:hava,sel:sel,tut:tut,vites:vites,info:function(){return R.info.render;},prog:function(){return R.info.programs.length;},el:function(){return tut;},kapi:kapiAc,koltuk:koltuk,ng:nisangah};
setTimeout(kur,60);
})();
