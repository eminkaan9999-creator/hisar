/* Tank sesleri: V12 dizel (devir bantları), soğutma vantilatörü, turbo, palet, kule hidroliği, takat pompası, anahtar ve kol sesleri.
   Tek ses motoru; iPhone kesintilerinden sonra kendini yeniden kurar. Sesler kayıt değildir, yüklenirken hesaplanır. */
(function(){
'use strict';
var S=window.SES={ctx:null,on:true,buf:{},pend:{},v:null,ck:null};
var SR=44100,RB=[725,900,1120,1400,1760,2220],HZ={},KUCUK=!!(window.__kucuk||(window.matchMedia&&matchMedia('(pointer:coarse)').matches));
function rnd(x){x=x>>>0;return function(){x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296;};}
function norm(d){var m=0,i;for(i=0;i<d.length;i++)m=Math.max(m,Math.abs(d[i]));m=.92/(m||1);for(i=0;i<d.length;i++)d[i]*=m;return d;}
/* çevrimdışı süzgeç: döngü dikişsiz olsun diye iki tur atılır */
function kat(tip,f,q){var w=6.2832*f/SR,c=Math.cos(w),al=Math.sin(w)/(2*q),a0=1+al,b;if(tip=='bp')b=[al,0,-al];else if(tip=='lp')b=[(1-c)/2,1-c,(1-c)/2];else b=[(1+c)/2,-(1+c),(1+c)/2];return [b[0]/a0,b[1]/a0,b[2]/a0,-2*c/a0,(1-al)/a0];}
function suz(x,k){var n=x.length,y=new Float32Array(n),x1=0,x2=0,y1=0,y2=0,i,p,v;for(p=0;p<2;p++)for(i=0;i<n;i++){v=k[0]*x[i]+k[1]*x1+k[2]*x2-k[3]*y1-k[4]*y2;x2=x1;x1=x[i];y2=y1;y1=v;y[i]=v;}return y;}
/* 90 derece V12 dizel: iki sıra altışar silindir, ateşleme aralığı 90 ve 30 derece. Gövde ve egzoz rezonansları devirle kaymaz */
function motor(R,tohum){var r=rnd(tohum),ra=rnd(7),cyc=120/R,nc=Math.max(4,Math.round(1.7/cyc)),n=Math.round(nc*cyc*SR),Lc=n/nc,e=new Float32Array(n),g=new Float32Array(n),tk=new Float32Array(n),o=new Float32Array(n),amp=[],c,k,i,j,q,q2,a,t,y,ru=R<850?1:R<1300?.62:.4,kn=R<850?.5:R<1300?.38:.27,L1=Math.round(SR*.013),L2=Math.round(SR*.006);
for(c=0;c<12;c++)amp.push(.76+ra()*.48);
for(k=0;k<nc;k++)for(c=0;c<12;c++){q=Math.round((k+(c%6)/6+(c<6?0:.125)+(r()-.5)*.012*ru)*Lc);a=amp[c]*(1+(r()-.5)*.34*ru);
for(i=0;i<L1;i++){t=i/SR;e[(q+i)%n]+=a*((t/.0011)*Math.exp(1-t/.0011)-.42*(t/.0034)*Math.exp(1-t/.0034));}
for(i=0;i<L2;i++)g[(q+i)%n]+=a*(r()*2-1)*Math.exp(-i/SR/.0013);
for(j=0;j<2;j++){q2=q+Math.round((.21+j*.47+r()*.02)*Lc/6);for(i=0;i<60;i++)tk[(q2+i)%n]+=(r()*2-1)*Math.exp(-i/14)*(.5+r()*.5);}}
[[62,2.2,1],[98,3,.9],[152,3.5,.62],[236,4,.52],[355,4.5,.42],[540,5,.36],[860,5,.3],[1180,5,.24],[1650,5,.17],[2300,5,.1]].forEach(function(z){y=suz(e,kat('bp',z[0],z[1]));for(i=0;i<n;i++)o[i]+=y[i]*z[2]*3;});
y=suz(e,kat('lp',420,.7));for(i=0;i<n;i++)o[i]+=y[i]*.5;y=suz(g,kat('bp',1500,.9));for(i=0;i<n;i++)o[i]+=y[i]*kn*1.7;y=suz(g,kat('bp',720,1.1));for(i=0;i<n;i++)o[i]+=y[i]*kn*1.2;y=suz(g,kat('bp',3100,1.4));for(i=0;i<n;i++)o[i]+=y[i]*kn*.7;y=suz(tk,kat('hp',2600,.7));for(i=0;i<n;i++)o[i]+=y[i]*.09;return norm(o);}
/* palet baklaları: saniyede N bakla; çelik tınısı sabit kalsın diye iki hız için ayrı döngü */
function palet(N,tohum){var r=rnd(tohum),n=SR,x=new Float32Array(n),k,i,q,a,t,f,L=Math.min(2400,Math.round(n/N*1.6));
for(k=0;k<N;k++){q=Math.round((k+(r()-.5)*.24)*n/N);a=.45+r()*.55;f=[500+r()*70,1150+r()*150,1880+r()*220,2700+r()*320];
for(i=0;i<L;i++){t=i/SR;x[(q+i)%n]+=a*((r()*2-1)*Math.exp(-t/.0025)*.6+Math.sin(6.2832*f[0]*t)*Math.exp(-t/.011)*.5+Math.sin(6.2832*f[1]*t)*Math.exp(-t/.008)*.42+Math.sin(6.2832*f[2]*t)*Math.exp(-t/.005)*.3+Math.sin(6.2832*f[3]*t)*Math.exp(-t/.003)*.2+Math.sin(6.2832*86*t)*Math.exp(-t/.016)*.7);}}return norm(x);}
/* döngüler yüklenirken hesaplanır; sürüş sırasında bekletmez */
function hesapla(){if(!HZ.e){HZ.e=RB.map(function(r,i){return motor(r,101+i*17);});HZ.t=[palet(11,31),palet(42,57)];}}
/* döngüler ayrı iş parçacığında hesaplanır: açılışta ana ekranı bekletmez. İş parçacığı açılamazsa eskisi gibi yerinde hesaplanır */
S.hazirla=function(){if(HZ.e||HZ.w)return;try{var k='var SR='+SR+',RB='+JSON.stringify(RB)+';'+[rnd,norm,kat,suz,motor,palet].map(String).join(';')+';onmessage=function(){var e=RB.map(function(r,i){return motor(r,101+i*17);}),t=[palet(11,31),palet(42,57)];postMessage({e:e,t:t},e.concat(t).map(function(a){return a.buffer;}));};',u=URL.createObjectURL(new Blob([k],{type:'text/javascript'})),w=new Worker(u);HZ.w=w;
w.onmessage=function(m){if(!HZ.e){HZ.e=m.data.e;HZ.t=m.data.t;}HZ.w=null;try{w.terminate();URL.revokeObjectURL(u);}catch(e){}};w.onerror=function(){HZ.w=null;try{w.terminate();}catch(e){}};w.postMessage(0);}catch(e){HZ.w=null;try{hesapla();}catch(x){}}};
S.hazir=function(){return !!HZ.e;};
function tampon(c,a){var b=c.createBuffer(1,a.length,SR);b.getChannelData(0).set(a);return b;}
function noise(c,s){var b=c.createBuffer(1,c.sampleRate*s,c.sampleRate),d=b.getChannelData(0),i;for(i=0;i<d.length;i++)d[i]=Math.random()*2-1;return b;}
/* çelik gövde içi: kısa, tınılı yankı */
function kabin(c){var sr=c.sampleRate,n=Math.round(sr*.42),b=c.createBuffer(2,n,sr),r=rnd(99),M=[173,262,347,521,744,1130],ch,i,m,d,t,v,j;
for(ch=0;ch<2;ch++){d=b.getChannelData(ch);for(i=0;i<n;i++){t=i/sr;v=(r()*2-1)*(Math.exp(-t/.065)*.55+Math.exp(-t/.02)*.45)*.5;for(m=0;m<6;m++)v+=Math.sin(6.2832*M[m]*(1+ch*.004)*t+m)*Math.exp(-t/(.09-m*.008))*.045;d[i]=v*(t<.002?t/.002:1);}
[[.0031,.5],[.0052,-.42],[.0079,.36],[.0113,-.3],[.0167,.24],[.0231,.18]].forEach(function(q){j=Math.round(q[0]*sr*(1+ch*.07));for(i=0;i<24;i++)d[j+i]+=q[1]*Math.exp(-i/6)*(i%2?-1:1);});}return b;}
function filt(type,f,q){var x=S.ctx.createBiquadFilter();x.type=type;x.frequency.value=f;if(q)x.Q.value=q;return x;}
function kazanc(v,dest){var g=S.ctx.createGain();g.gain.value=v;if(dest)g.connect(dest);return g;}
function loop(b,dest){var c=S.ctx,s=c.createBufferSource(),g=kazanc(0,dest);s.buffer=b;s.loop=true;s.connect(g);s.start(0,Math.random()*b.duration*.9);return {s:s,g:g};}
function osc(tip,f,dest){var c=S.ctx,o=c.createOscillator(),g=kazanc(0,dest);o.type=tip;o.frequency.value=f;o.connect(g);o.start();return {o:o,g:g};}
/* gürültü -> süzgeç -> kazanç */
function hav(tip,f,q,dest){var c=S.ctx,s=c.createBufferSource(),x=filt(tip,f,q),g=kazanc(0,dest);s.buffer=S.nz;s.loop=true;s.connect(x);x.connect(g);s.start(0,Math.random()*1.5);return {s:s,f:x,g:g};}
S.init=function(){var C=window.AudioContext||window.webkitAudioContext,c,k,p;
try{if(navigator.audioSession&&navigator.audioSession.type!='playback')navigator.audioSession.type='playback';}catch(e){}
try{if(!S.ctx&&C){c=S.ctx=new C();S.v=null;k=c.createDynamicsCompressor();k.threshold.value=-15;k.ratio.value=5;k.attack.value=.004;k.release.value=.2;p=S.kmp=c.createDynamicsCompressor();p.threshold.value=-5;p.ratio.value=20;p.knee.value=3;p.attack.value=.001;p.release.value=.09;
S.out=c.createGain();S.out.gain.value=S.on?1:0;/* telefon hoparlörü 150 Hz altını veremez: o bas sıkıştırıcıyı boşuna yormasın, duyulan orta bölge öne çıksın */if(KUCUK){S.hp=filt('highpass',135,.7);S.md=filt('peaking',950,.6);S.md.gain.value=4.5;S.out.connect(S.hp);S.hp.connect(S.md);S.md.connect(k);}else S.out.connect(k);k.connect(p);p.connect(c.destination);
/* makine sesleri: tank içinde boğuk ve gövdeden gelen uğultulu, dışarıda açık */
S.mach=c.createGain();S.in=filt('lowpass',16000);S.alt=filt('lowshelf',130);S.alt.gain.value=0;S.mach.connect(S.in);S.in.connect(S.alt);S.alt.connect(S.out);
/* bölme içi sesler: anahtarlar, pompa, hidrolik; çelik gövde yankısıyla */
S.ic=c.createGain();S.ic.connect(S.out);S.rv=c.createConvolver();S.rv.buffer=kabin(c);S.rvg=kazanc(.3,S.out);S.ic.connect(S.rv);S.mach.connect(kazanc(.12,S.rv));S.rv.connect(S.rvg);
S.rad=filt('highpass',380);p=filt('lowpass',3300);S.rad.connect(p);p.connect(S.out);
S.nz=noise(c,2);S.L=null;S.ck=null;}
if(S.ctx&&S.ctx.state!='running'){p=S.ctx.resume();if(p&&p.catch)p.catch(function(){});}}catch(e){}};
S.wake=function(){var c=S.ctx,t=performance.now(),k=S.ck,old;if(c&&(c.state=='closed'||(k&&t-k.t>1200&&((k.r&&c.currentTime-k.c<.01)||(!k.r&&c.state!='running'))))){old=c;S.ctx=null;try{if(old.state!='closed')old.close();}catch(e){}}
S.init();c=S.ctx;if(c&&(!S.ck||S.ck.x!=c||t-S.ck.t>1200))S.ck={x:c,t:t,c:c.currentTime,r:c.state=='running'};};
S.set=function(on){S.on=on;if(on)S.wake();if(S.ctx)S.out.gain.setTargetAtTime(on?1:0,S.ctx.currentTime,.03);};
function kur(c){var L={E:{sp:0,r:150,b:0,p:0,vn:0,st:0,el:0,tl:0},e:[],t:[],G:[]},m=S.mach,i,f;hesapla();
/* motor: altı devir bandı çapraz geçişle; yük arttıkça ses açılır */
L.ef=filt('lowpass',1200,.6);L.eg=kazanc(.3,m);L.ef.connect(L.eg);for(i=0;i<RB.length;i++)L.e.push(loop(tampon(c,HZ.e[i]),L.ef));
/* küçük hoparlörde bas duyulmaz: bas, kırpılıp orta frekanslarda harmoniklerine çevrilerek de verilir */
L.wx=filt('lowpass',260,.7);L.ws=c.createWaveShaper();(function(){var n=1024,k=new Float32Array(n),i,x;for(i=0;i<n;i++){x=i/(n-1)*2-1;k[i]=Math.tanh(x*5.5)*.9+.1*x*x;}L.ws.curve=k;L.ws.oversample='2x';})();L.wy=filt('highpass',230,.7);L.wz=filt('lowpass',1500,.7);L.wg=kazanc(.2,m);L.ef.connect(L.wx);L.wx.connect(L.ws);L.ws.connect(L.wy);L.wy.connect(L.wz);L.wz.connect(L.wg);
/* dişli ve yardımcı tahrik vınlaması: motor devriyle yükselen iki ton */
L.dv=filt('bandpass',600,1.2);L.dvg=kazanc(0,m);L.dv.connect(L.dvg);L.d1=c.createOscillator();L.d1.type='sawtooth';L.d2=c.createOscillator();L.d2.type='sawtooth';L.d3=c.createOscillator();L.d3.type='triangle';L.d1.connect(L.dv);L.d2.connect(L.dv);L.d3.connect(L.dv);L.d1.start();L.d2.start();L.d3.start();
L.fn=hav('bandpass',420,.7,m);L.ft=osc('triangle',300,m);L.em=hav('bandpass',240,.5,m);
/* turbo ıslığı boğulmadan duyulsun */
L.tb=kazanc(0,S.out);f=filt('bandpass',4000,3);f.connect(L.tb);L.t1=c.createOscillator();L.t2=c.createOscillator();L.t1.connect(f);L.t2.connect(f);L.t1.start();L.t2.start();L.tbf=f;
/* palet: yavaş ve hızlı bakla döngüsü, zemin uğultusu, gıcırtı, şanzıman vınlaması */
L.t.push(loop(tampon(c,HZ.t[0]),m));L.t.push(loop(tampon(c,HZ.t[1]),m));L.ru=hav('lowpass',115,.7,m);L.q=hav('bandpass',2600,14,m);L.sz=osc('triangle',140,m);
/* kule: hidrolik motor, çember dişlisi, yükseliş, takat pompası, stabilizasyon, elektronik, vantilatör, telsiz */
L.hf=filt('bandpass',600,2.4);L.hg=kazanc(0,S.ic);L.hf.connect(L.hg);L.h1=c.createOscillator();L.h1.type='sawtooth';L.h2=c.createOscillator();L.h2.type='square';f=kazanc(.3,L.hf);L.h1.connect(L.hf);L.h2.connect(f);L.h1.start();L.h2.start();
L.dg=hav('bandpass',175,1.4,S.ic);L.yk=hav('bandpass',1500,1.5,S.ic);
L.pf=filt('lowpass',1700,.8);L.pg=kazanc(0,S.ic);L.pf.connect(L.pg);L.p1=c.createOscillator();L.p1.type='sawtooth';L.p2=c.createOscillator();L.p2.type='square';f=kazanc(.25,L.pf);L.p1.connect(L.pf);L.p2.connect(f);L.p1.start();L.p2.start();L.ph=hav('bandpass',950,.8,S.ic);
L.sb=osc('sawtooth',117,null);f=filt('lowpass',420,.7);L.sb.g.connect(f);f.connect(S.ic);L.sh=hav('bandpass',2300,2,S.ic);
L.e4=osc('sine',400,S.ic);L.e12=osc('sine',1200,S.ic);L.vn=hav('bandpass',640,.6,S.ic);L.vh=osc('triangle',60,S.ic);L.th=hav('bandpass',1900,.5,S.ic);
L.w=hav('bandpass',420,.5,S.out);
L.G=[L.eg,L.wg,L.dvg,L.fn.g,L.ft.g,L.em.g,L.tb,L.t[0].g,L.t[1].g,L.ru.g,L.q.g,L.sz.g,L.hg,L.dg.g,L.yk.g,L.pg,L.ph.g,L.sb.g,L.sh.g,L.e4.g,L.e12.g,L.vn.g,L.vh.g,L.th.g,L.w.g];return L;}
function yum(E,k,h,dt,tc){E[k]+=(h-E[k])*Math.min(1,dt/tc);return E[k];}
/* sürekli sesler. o: run, rpm 0-1, load 0-1, mrs, v m/sn, yaw, tv ve ev rad/sn, pmp, stab, elek, vant, tel, tvol, inside */
S.tick=function(o){var c=S.ctx,L=S.L,t,i,E,dt,r,ld,x,w,v,tv,ev,ic,lr,u;if(!c||c.state!='running')return;t=c.currentTime;if(!L){if(!HZ.e&&HZ.w)return;/* döngüler hesaplanıyor: bir iki kare sonra */try{L=S.L=kur(c);}catch(e){S.L=null;return;}}
E=L.E;dt=Math.min(.12,Math.max(.001,t-(L.t0||t-.016)));L.t0=t;ic=!!o.inside;
if(o.run&&!E.run){nb(170,.8,.1,.55,0,S.mach);nb(520,1,.05,.3,.02,S.mach);}if(!o.run&&E.run){pg(41,.11,.4,.75,S.mach);nb(140,.9,.08,.3,.8,S.mach);}E.run=o.run;
yum(E,'sp',o.run?1:0,dt,o.run?.22:.6);r=yum(E,'r',o.run?725+o.rpm*1675:130,dt,o.run?.085:.5);ld=o.run?Math.max(0,Math.min(1,o.load||0)):0;
for(i=0;i<RB.length;i++){x=r<=RB[i]?(i?(r-RB[i-1])/(RB[i]-RB[i-1]):1):(i<RB.length-1?(RB[i+1]-r)/(RB[i+1]-RB[i]):1);w=Math.sin(Math.max(0,Math.min(1,x))*1.5708);
L.e[i].g.gain.setTargetAtTime(w*E.sp,t,.05);L.e[i].s.playbackRate.setTargetAtTime(Math.max(.12,r/RB[i]),t,.05);}
L.ef.frequency.setTargetAtTime(1500+ld*2700+o.rpm*1500,t,.1);L.eg.gain.setTargetAtTime(.25+ld*.17+o.rpm*.1,t,.1);L.wg.gain.setTargetAtTime(E.sp*(.2+ld*.1),t,.1);
u=r/60;L.d1.frequency.setTargetAtTime(u*18,t,.06);L.d2.frequency.setTargetAtTime(u*18.11,t,.06);L.d3.frequency.setTargetAtTime(u*27,t,.06);L.dv.frequency.setTargetAtTime(u*22,t,.08);L.dvg.gain.setTargetAtTime(E.sp*(.016+.05*o.rpm+.02*ld),t,.12);
L.fn.g.gain.setTargetAtTime(E.sp*(.015+.15*o.rpm*o.rpm),t,.2);L.fn.f.frequency.setTargetAtTime(300+o.rpm*520,t,.2);L.ft.o.frequency.setTargetAtTime(r*.42,t,.08);L.ft.g.gain.setTargetAtTime(E.sp*o.rpm*o.rpm*.012,t,.2);
L.em.g.gain.setTargetAtTime(E.sp*ld*.11,t,.12);
yum(E,'b',ld*(.3+.7*o.rpm),dt,.75);u=2600+5600*E.b;L.t1.frequency.setTargetAtTime(u,t,.1);L.t2.frequency.setTargetAtTime(u*1.071,t,.1);L.tbf.frequency.setTargetAtTime(u*1.03,t,.1);L.tb.gain.setTargetAtTime(E.sp*E.b*E.b*(ic?.012:.03),t,.15);
/* palet */
v=Math.abs(o.v||0);lr=v/.176;x=Math.max(0,Math.min(1,Math.log(Math.max(lr,1)/11)/Math.log(42/11)));u=Math.min(1,v/1.2)*(.16+.08*Math.min(1,v/8));
L.t[0].s.playbackRate.setTargetAtTime(Math.max(.1,lr/11),t,.08);L.t[1].s.playbackRate.setTargetAtTime(Math.max(.1,lr/42),t,.08);L.t[0].g.gain.setTargetAtTime(u*Math.cos(x*1.5708),t,.1);L.t[1].g.gain.setTargetAtTime(u*Math.sin(x*1.5708),t,.1);
L.ru.g.gain.setTargetAtTime(Math.min(.5,v*.055),t,.15);L.q.g.gain.setTargetAtTime(Math.min(.3,Math.max(0,v-1.5)*.015+Math.abs(o.yaw||0)*Math.min(1,v+.4)*.3),t,.2);L.q.f.frequency.setTargetAtTime(2200+v*60+300*Math.sin(t*3.1),t,.1);
L.sz.o.frequency.setTargetAtTime(120+v*62+ld*30,t,.1);L.sz.g.gain.setTargetAtTime(E.sp*Math.min(1,v/1.5)*.02*(1+ld),t,.15);
/* kule */
tv=Math.abs(o.tv||0);ev=Math.abs(o.ev||0);u=150+tv*1500;L.h1.frequency.setTargetAtTime(u,t,.06);L.h2.frequency.setTargetAtTime(u*1.5,t,.06);L.hf.frequency.setTargetAtTime(u*2.2,t,.06);L.hg.gain.setTargetAtTime(tv>.004?.06+.15*Math.min(1,tv/.42):0,t,.05);
L.dg.g.gain.setTargetAtTime(Math.min(.32,tv*.8),t,.06);L.yk.g.gain.setTargetAtTime(Math.min(.16,ev*1.3),t,.05);
if(!!o.pmp!=!!E.pon){E.pon=!!o.pmp;S.ses('role',.7);}yum(E,'p',o.pmp?1:0,dt,o.pmp?.2:.42);u=64+308*E.p+3*Math.sin(t*41);L.p1.frequency.setTargetAtTime(u,t,.03);L.p2.frequency.setTargetAtTime(u*2.02,t,.03);L.pg.gain.setTargetAtTime(.15*E.p*E.p,t,.04);L.ph.g.gain.setTargetAtTime(.055*E.p,t,.05);
yum(E,'st',o.stab?1:0,dt,.5);L.sb.g.gain.setTargetAtTime(.02*E.st,t,.1);L.sh.g.gain.setTargetAtTime(.008*E.st,t,.1);
yum(E,'el',o.elek?1:0,dt,.9);L.e4.o.frequency.setTargetAtTime(120+280*E.el,t,.05);L.e4.g.gain.setTargetAtTime(.006*E.el,t,.1);L.e12.o.frequency.setTargetAtTime(360+840*E.el,t,.05);L.e12.g.gain.setTargetAtTime(.002*E.el,t,.1);
yum(E,'vn',o.vant?1:0,dt,o.vant?.9:1.6);L.vn.g.gain.setTargetAtTime(.075*E.vn*E.vn,t,.1);L.vn.f.frequency.setTargetAtTime(260+400*E.vn,t,.1);L.vh.o.frequency.setTargetAtTime(22+70*E.vn,t,.1);L.vh.g.gain.setTargetAtTime(.02*E.vn,t,.1);
L.th.g.gain.setTargetAtTime(o.tel?.004+.022*(o.tvol==null?.5:o.tvol):0,t,.04);
/* dışarıda rüzgâr; içeride boğukluk, gövde uğultusu ve yankı */
L.w.g.gain.setTargetAtTime(ic?.012:.07+.03*Math.sin(t*.37)*Math.sin(t*.9),t,.4);S.in.frequency.setTargetAtTime(ic?(o.inside=='sur'?2900:3300):16000,t,.12);S.alt.gain.setTargetAtTime(ic?3:0,t,.2);S.rvg.gain.setTargetAtTime(ic?.3:0,t,.15);S.ic.gain.setTargetAtTime(ic?1:.18,t,.15);};
/* tek seferlik sesler: süzgeçli gürültü vuruşu ve sönen ton */
function nb(f,q,d,g,at,dest){var c=S.ctx,t=c.currentTime+(at||0),n=c.createBufferSource(),b=filt('bandpass',f,q),a=c.createGain();n.buffer=S.nz;a.gain.setValueAtTime(Math.max(.001,g),t);a.gain.exponentialRampToValueAtTime(.0008,t+d*5);n.connect(b);b.connect(a);a.connect(dest||S.ic);n.start(t,Math.random()*1.5);n.stop(t+d*5+.02);}
function pg(f,d,g,at,dest,tip){var c=S.ctx,t=c.currentTime+(at||0),o=c.createOscillator(),a=c.createGain();if(tip)o.type=tip;o.frequency.setValueAtTime(f,t);a.gain.setValueAtTime(.0001,t);a.gain.exponentialRampToValueAtTime(Math.max(.001,g),t+.002);a.gain.exponentialRampToValueAtTime(.0008,t+d*5);o.connect(a);a.connect(dest||S.ic);o.start(t);o.stop(t+d*5+.02);}
/* anahtar, düğme, kol sesleri: [tür, frekans, Q ya da süre, ...] */
var TIP={salter:[['n',3300,2,.006,.5,0],['p',1850,.01,.22,0],['n',950,1.4,.016,.34,.004],['p',235,.022,.3,.004]],
korumali:[['n',4300,3,.005,.22,0],['p',2500,.006,.1,0],['n',3300,2,.006,.5,.11],['p',1850,.01,.22,.11],['n',950,1.4,.016,.34,.114],['p',235,.022,.3,.114]],
dugme:[['n',1700,2,.01,.36,0],['p',430,.018,.22,0],['n',2500,2.5,.006,.14,.07]],
secici:[['n',1300,2.5,.013,.46,0],['p',310,.032,.36,0],['n',2650,3,.005,.2,.013]],
tambura:[['n',2900,4,.0035,.13,0],['p',900,.006,.05,0]],
kol:[['p',96,.085,.75,0],['n',650,2,.028,.5,0],['p',1240,.045,.2,.003],['n',2100,3,.011,.26,.07],['p',150,.05,.3,.07]],
pedal:[['p',72,.065,.4,0],['n',300,1,.028,.2,0]],
kapak:[['n',500,.8,.07,.42,0],['p',181,.5,.34,0],['p',437,.4,.2,0],['p',712,.3,.14,0],['p',1130,.2,.08,0],['p',64,.12,.42,0]],
kilit:[['p',140,.09,.5,0],['n',900,2,.028,.4,0],['p',1650,.055,.15,.01],['n',2400,3,.008,.2,.09]],
cark:[['n',1500,3,.007,.2,0],['p',520,.014,.15,0]],
pompa:[['n',700,1.2,.1,.24,0],['n',1800,2,.045,.12,.03],['p',120,.05,.2,0]],
role:[['n',2500,3,.004,.4,0],['p',600,.018,.3,0],['n',1200,2,.009,.3,.024],['p',180,.03,.25,.024]],
fren:[['n',1800,2,.009,.36,0],['p',260,.038,.32,0],['n',700,1.5,.02,.2,.01]],
telsiz:[['n',2000,.7,.08,.22,0],['n',3200,1,.02,.14,.005]]};
S.ses=function(k,g){var c=S.ctx,L=TIP[k]||TIP.salter,v=g==null?1:g,d=1+(Math.random()-.5)*.12;if(!c||c.state!='running')return;try{L.forEach(function(q){if(q[0]=='n')nb(q[1]*d,q[2],q[3],q[4]*v,q[5]);else pg(q[1]*d,q[2],q[3]*v,q[4]);});}catch(e){}};
S.clack=function(k){S.ses(k||'salter');};
/* marş: marş motoru vınlar, motor sıkıştırma vuruşlarıyla döner */
S.marsKes=function(){var g=S.stg,c=S.ctx;if(g&&c){g.gain.cancelScheduledValues(c.currentTime);g.gain.setTargetAtTime(0,c.currentTime,.05);}};
S.starter=function(){var c=S.ctx,t,o,g,f,l,i;if(!c||c.state!='running')return;try{t=c.currentTime;g=S.stg=kazanc(1,S.mach);
o=c.createOscillator();o.type='sawtooth';o.frequency.setValueAtTime(150,t);o.frequency.exponentialRampToValueAtTime(250,t+.34);for(i=0;i<13;i++){o.frequency.setValueAtTime(250,t+.36+i*.105);o.frequency.linearRampToValueAtTime(224,t+.41+i*.105);o.frequency.linearRampToValueAtTime(250,t+.46+i*.105);}
f=filt('bandpass',780,1.5);l=c.createGain();l.gain.setValueAtTime(.0001,t);l.gain.exponentialRampToValueAtTime(.12,t+.08);l.gain.setValueAtTime(.12,t+1.62);l.gain.exponentialRampToValueAtTime(.0001,t+1.78);o.connect(f);f.connect(l);l.connect(g);o.start(t);o.stop(t+1.8);
for(i=0;i<15;i++){nb(210,1,.028,.5,.12+i*.105,g);pg(58,.032,.5,.12+i*.105,g);}S.ses('role');}catch(e){}};
function boom(f0,f1,d,g0,cut,ng,at){var c=S.ctx,t=c.currentTime+(at||0),o=c.createOscillator(),g=c.createGain(),n=c.createBufferSource(),f=filt('lowpass',cut),h=c.createGain();o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+d*.6);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(g0,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g);g.connect(S.out);o.start(t);o.stop(t+d);
n.buffer=S.nz;n.loop=true;f.frequency.setValueAtTime(cut,t);f.frequency.exponentialRampToValueAtTime(90,t+d*1.5);h.gain.setValueAtTime(.0001,t);h.gain.exponentialRampToValueAtTime(ng,t+.008);h.gain.exponentialRampToValueAtTime(.0001,t+d*1.7);n.connect(f);f.connect(h);h.connect(S.out);n.start(t);n.stop(t+d*1.8);}
S.sis=function(){if(S.ctx)boom(210,70,.22,.4,1500,.5);};
S.darbe=function(g){if(S.ctx)boom(75,32,.28,.5*g,500,.3*g);};
S.tone=function(f0,f1,d,g0,type){var c=S.ctx,t,o,g;if(!c)return;t=c.currentTime;o=c.createOscillator();g=c.createGain();o.type=type||'sine';o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+d);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(g0,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g);g.connect(S.out);o.start(t);o.stop(t+d+.02);};
S.shut=function(){if(S.v)S.v.forEach(function(x){try{x&&x.stop();}catch(e){}});S.v=null;};
S.stopAll=function(){S.shut();if(S.L&&S.ctx){var t=S.ctx.currentTime;S.L.G.forEach(function(g){g.gain.setTargetAtTime(0,t,.05);});S.L.e.forEach(function(q){q.g.gain.setTargetAtTime(0,t,.05);});S.L.E.sp=0;S.L.E.run=false;}};
['pointerdown','pointerup','touchend','keydown'].forEach(function(n){document.addEventListener(n,function(){S.wake();},{capture:true,passive:true});});
document.addEventListener('visibilitychange',function(){if(document.hidden)S.stopAll();else if(S.ctx){S.ck=null;S.init();}});
window.addEventListener('pageshow',function(){if(S.ctx){S.ck=null;S.init();}});
})();
