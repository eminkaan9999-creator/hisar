/* Sürüş sesleri: motor, palet, kule, marş, sis havanı. Tek ses motoru; iPhone kesintilerinden sonra kendini yeniden kurar. */
(function(){
'use strict';
var S=window.SES={ctx:null,on:true,buf:{},pend:{},v:null,ck:null};
function noise(c,s){var b=c.createBuffer(1,c.sampleRate*s,c.sampleRate),d=b.getChannelData(0),i;for(i=0;i<d.length;i++)d[i]=Math.random()*2-1;return b;}
function norm(b){var d=b.getChannelData(0),m=0,i;for(i=0;i<d.length;i++)m=Math.max(m,Math.abs(d[i]));for(i=0;i<d.length;i++)d[i]/=m||1;return b;}
/* V12 dizel: 1200 devirde 16 iş çevrimi, çevrim başına 12 ateşleme */
function engineLoop(c){var sr=c.sampleRate,n=Math.round(sr*1.6),b=c.createBuffer(1,n,sr),d=b.getChannelData(0),cy=[],i,k,r,q,t,a,v,L=Math.round(sr*.07),R=[[64,.03,.8],[128,.02,.8],[305,.01,.55],[660,.005,.34],[1350,.0026,.2]];
for(i=0;i<12;i++)cy.push(.62+Math.random()*.6);
for(k=0;k<192;k++){q=Math.round((k+(Math.random()-.5)*.1)*sr/120);a=cy[k%12]*(.9+Math.random()*.2);
for(i=0;i<L;i++){t=i/sr;v=(Math.random()*2-1)*Math.exp(-t/.006)*.42;for(r=0;r<5;r++)v+=R[r][2]*Math.exp(-t/R[r][1])*Math.sin(6.2832*R[r][0]*t);d[(q+i+n)%n]+=v*a;}}return norm(b);}
function trackLoop(c){var sr=c.sampleRate,n=sr,b=c.createBuffer(1,n,sr),d=b.getChannelData(0),i,k,q,t,a,L=Math.round(sr*.03);
for(k=0;k<40;k++){q=Math.round((k+(Math.random()-.5)*.25)*sr/40);a=.4+Math.random()*.6;for(i=0;i<L;i++){t=i/sr;d[(q+i+n)%n]+=a*((Math.random()*2-1)*Math.exp(-t/.004)*.7+Math.sin(6.2832*(820+k%5*70)*t)*Math.exp(-t/.007)*.5+Math.sin(6.2832*2150*t)*Math.exp(-t/.003)*.3);}}return norm(b);}
/* döngü sesleri yüklenirken hesaplanır; sürüş sırasında bekletmez */
var HZ={};S.hazirla=function(){var f={sampleRate:44100,createBuffer:function(k,n){var a=new Float32Array(n);return {getChannelData:function(){return a;}};}};try{HZ.e=engineLoop(f).getChannelData(0);HZ.t=trackLoop(f).getChannelData(0);}catch(e){}};
function dongu(c,k,yap){var a=HZ[k],b;if(!a)return yap(c);b=c.createBuffer(1,a.length,44100);b.getChannelData(0).set(a);return b;}
function loop(b,g0,dest){var c=S.ctx,s=c.createBufferSource(),g=c.createGain();s.buffer=b;s.loop=true;g.gain.value=g0||0;s.connect(g);g.connect(dest||S.out);s.start();return {s:s,g:g};}
function filt(type,f,q){var x=S.ctx.createBiquadFilter();x.type=type;x.frequency.value=f;if(q)x.Q.value=q;return x;}
S.init=function(){var C=window.AudioContext||window.webkitAudioContext,c,k,p;
try{if(navigator.audioSession&&navigator.audioSession.type!='playback')navigator.audioSession.type='playback';}catch(e){}
try{if(!S.ctx&&C){c=S.ctx=new C();S.v=null;k=c.createDynamicsCompressor();k.threshold.value=-12;k.ratio.value=6;k.attack.value=.003;k.release.value=.22;
S.out=c.createGain();S.out.gain.value=S.on?1.35:0;S.out.connect(k);k.connect(c.destination);
/* tank içi boğukluğu: makine sesleri bu süzgeçten geçer, dışarıda açılır */
S.mach=c.createGain();S.in=filt('lowpass',16000);S.mach.connect(S.in);S.in.connect(S.out);
S.rad=filt('highpass',380);p=filt('lowpass',3300);S.rad.connect(p);p.connect(S.out);
S.nz=noise(c,2);S.L=null;S.ck=null;}
if(S.ctx&&S.ctx.state!='running'){p=S.ctx.resume();if(p&&p.catch)p.catch(function(){});}}catch(e){}};
S.wake=function(){var c=S.ctx,t=performance.now(),k=S.ck,old;if(c&&(c.state=='closed'||(k&&t-k.t>1200&&((k.r&&c.currentTime-k.c<.01)||(!k.r&&c.state!='running'))))){old=c;S.ctx=null;try{if(old.state!='closed')old.close();}catch(e){}}
S.init();c=S.ctx;if(c&&(!S.ck||S.ck.x!=c||t-S.ck.t>1200))S.ck={x:c,t:t,c:c.currentTime,r:c.state=='running'};};
S.set=function(on){S.on=on;if(on)S.wake();if(S.ctx)S.out.gain.setTargetAtTime(on?1.35:0,S.ctx.currentTime,.03);};
/* sürekli sesler: rpm 0-1, hız m/s, kule dönüş 0-1, içeride mi */
S.tick=function(o){var c=S.ctx,L=S.L,t,r;if(!c||c.state!='running')return;t=c.currentTime;
if(!L)try{L=S.L={};L.e=loop(dongu(c,'e',engineLoop),0,S.mach);L.ef=filt('lowpass',900);L.e.g.disconnect();L.e.g.connect(L.ef);L.ef.connect(S.mach);L.t=loop(dongu(c,'t',trackLoop),0,S.mach);
L.w=loop(S.nz,0);L.w.g.disconnect();L.wf=filt('bandpass',420,.5);L.w.g.connect(L.wf);L.wf.connect(S.out);L.x=loop(S.nz,0);L.x.g.disconnect();L.xf=filt('bandpass',500,.6);L.x.g.connect(L.xf);L.xf.connect(S.mach);
L.h=c.createOscillator();L.h.type='sawtooth';L.hg=c.createGain();L.hg.gain.value=0;L.hf=filt('bandpass',900,2);L.h.connect(L.hf);L.hf.connect(L.hg);L.hg.connect(S.out);L.h.start();
L.q=loop(S.nz,0);L.q.g.disconnect();L.qf=filt('bandpass',2600,14);L.q.g.connect(L.qf);L.qf.connect(S.mach);}catch(e){S.L=null;return;}
r=o.run?1:0;L.e.s.playbackRate.setTargetAtTime(Math.max(.2,(o.run?725+o.rpm*1675:180)/1200),t,.1);L.ef.frequency.setTargetAtTime(650+o.rpm*2600+o.load*900,t,.12);L.e.g.gain.setTargetAtTime(r*(.22+o.rpm*.26+o.load*.12),t,.15);
L.x.g.gain.setTargetAtTime(r*(.05+o.rpm*.14+o.load*.1),t,.15);L.xf.frequency.setTargetAtTime(280+o.rpm*800,t,.2);
var v=Math.abs(o.v);L.t.s.playbackRate.setTargetAtTime(Math.max(.12,v*.15),t,.08);L.t.g.gain.setTargetAtTime(Math.min(.26,v*.045),t,.1);
L.q.g.gain.setTargetAtTime(Math.min(.35,Math.max(0,v-1.5)*.02+Math.abs(o.yaw)*Math.min(1,v+.4)*.35),t,.2);L.qf.frequency.setTargetAtTime(2200+v*60+300*Math.sin(t*3.1),t,.1);
L.hg.gain.setTargetAtTime(r*Math.min(.05,o.slew*.09),t,.05);L.h.frequency.setTargetAtTime(210+o.slew*260,t,.08);
L.w.g.gain.setTargetAtTime(o.inside?.02:.075+.03*Math.sin(t*.37)*Math.sin(t*.9),t,.4);S.in.frequency.setTargetAtTime(o.inside?1500:16000,t,.12);};
S.marsKes=function(){var g=S.stg,c=S.ctx;if(g&&c){g.gain.cancelScheduledValues(c.currentTime);g.gain.setTargetAtTime(0,c.currentTime,.05);}};
S.starter=function(){var c=S.ctx,t,o,g,f,i;if(!c)return;t=c.currentTime;o=c.createOscillator();g=c.createGain();f=filt('lowpass',1300);o.type='sawtooth';o.frequency.setValueAtTime(58,t);o.frequency.exponentialRampToValueAtTime(128,t+1.5);S.stg=g;g.gain.setValueAtTime(.0001,t);for(i=0;i<14;i++){g.gain.linearRampToValueAtTime(.2,t+.05+i*.11);g.gain.linearRampToValueAtTime(.07,t+.1+i*.11);}g.gain.linearRampToValueAtTime(.0001,t+1.7);o.connect(f);f.connect(g);g.connect(S.out);o.start(t);o.stop(t+1.75);};
function boom(f0,f1,d,g0,cut,ng,at){var c=S.ctx,t=c.currentTime+(at||0),o=c.createOscillator(),g=c.createGain(),n=c.createBufferSource(),f=filt('lowpass',cut),h=c.createGain();o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+d*.6);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(g0,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g);g.connect(S.out);o.start(t);o.stop(t+d);
n.buffer=S.nz;n.loop=true;f.frequency.setValueAtTime(cut,t);f.frequency.exponentialRampToValueAtTime(90,t+d*1.5);h.gain.setValueAtTime(.0001,t);h.gain.exponentialRampToValueAtTime(ng,t+.008);h.gain.exponentialRampToValueAtTime(.0001,t+d*1.7);n.connect(f);f.connect(h);h.connect(S.out);n.start(t);n.stop(t+d*1.8);}
S.sis=function(){if(S.ctx)boom(210,70,.22,.4,1500,.5);};
S.darbe=function(g){if(S.ctx)boom(75,32,.28,.5*g,500,.3*g);};
S.clack=function(){var c=S.ctx,t,i;if(!c)return;for(i=0;i<2;i++){t=c.currentTime+i*.16;var n=c.createBufferSource(),f=filt('bandpass',i?1500:760,1.3),g=c.createGain();n.buffer=S.nz;g.gain.setValueAtTime(.7,t);g.gain.exponentialRampToValueAtTime(.001,t+.1);n.connect(f);f.connect(g);g.connect(S.out);n.start(t,i*.3);n.stop(t+.12);}};
S.tone=function(f0,f1,d,g0,type){var c=S.ctx,t,o,g;if(!c)return;t=c.currentTime;o=c.createOscillator();g=c.createGain();o.type=type||'sine';o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+d);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(g0,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g);g.connect(S.out);o.start(t);o.stop(t+d+.02);};
S.shut=function(){if(S.v)S.v.forEach(function(x){try{x&&x.stop();}catch(e){}});S.v=null;};
S.stopAll=function(){S.shut();if(S.L&&S.ctx){var t=S.ctx.currentTime;[S.L.e.g,S.L.t.g,S.L.x.g,S.L.q.g,S.L.w.g,S.L.hg].forEach(function(g){g.gain.setTargetAtTime(0,t,.05);});}};
['pointerdown','pointerup','touchend','keydown'].forEach(function(n){document.addEventListener(n,function(){S.wake();},{capture:true,passive:true});});
document.addEventListener('visibilitychange',function(){if(document.hidden)S.stopAll();else if(S.ctx){S.ck=null;S.init();}});
window.addEventListener('pageshow',function(){if(S.ctx){S.ck=null;S.init();}});
})();
