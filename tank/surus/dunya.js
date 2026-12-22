/* Dünya: parkur arazisi, gökyüzü, bitki örtüsü ve tank modeli. Eksenler: x sağ, y ileri (atış yönü), z yukarı; birim metre. */
(function(){
'use strict';
var T=THREE,D=window.DUNYA={};
function h2(i,j){var n=Math.imul(i,374761393)+Math.imul(j,668265263)|0;n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296;}
function vn(x,y){var i=Math.floor(x),j=Math.floor(y),fx=x-i,fy=y-j,u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy),a=h2(i,j),b=h2(i+1,j),c=h2(i,j+1),d=h2(i+1,j+1);return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v;}
function fb(x,y){return vn(x,y)*.5+vn(x*2.03+5,y*2.03+9)*.28+vn(x*4.1+3,y*4.1+1)*.14+vn(x*8.2,y*8.2+7)*.08;}
function ss(a,b,x){x=(x-a)/(b-a);x=x<0?0:x>1?1:x;return x*x*(3-2*x);}
D.ss=ss;D.fb=fb;D.vn=vn;
var seed=7;function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
/* parkur yolu ve engeller; engellerde yol y ekseni boyunca düzdür */
var pts=[[0,-90],[0,-40],[0,0],[-3,45],[-14,80],[-14,110],[-14,130],[-4,158],[0,172],[0,195],[0,215],[10,238],[14,252],[14,282],[14,305],[4,328],[0,345],[0,400],[0,418],[-8,438],[-8,455],[-8,492],[-8,515],[4,545],[10,580],[10,650],[10,740],[4,775],[0,800],[0,850],[0,900]];
var road=[];(function(){var n=pts.length,i,k,t,a,b,c,d;for(i=0;i<n-1;i++){a=pts[Math.max(0,i-1)];b=pts[i];c=pts[i+1];d=pts[Math.min(n-1,i+2)];for(k=0;k<4;k++){t=k/4;road.push([0,1].map(function(q){return .5*(2*b[q]+(c[q]-a[q])*t+(2*a[q]-5*b[q]+4*c[q]-d[q])*t*t+(3*b[q]-a[q]-3*c[q]+d[q])*t*t*t);}));}}road.push(pts[n-1]);})();
D.road=road;
D.eng={gecit:[92,120],hendek:[188,190.4],engel:[262,.8],egim:[352,396],su:[458,484],hizli:[590,740],dur:842};
function rd(x,y){if(Math.abs(x)>70||y<-120||y>920)return 99;var m=1e9,i,a,b,dx,dy,t,q;for(i=1;i<road.length;i++){a=road[i-1];b=road[i];if(Math.abs((a[1]+b[1])/2-y)>60)continue;dx=b[0]-a[0];dy=b[1]-a[1];t=((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy);t=t<0?0:t>1?1:t;q=(x-a[0]-dx*t)*(x-a[0]-dx*t)+(y-a[1]-dy*t)*(y-a[1]-dy*t);if(q<m)m=q;}return Math.sqrt(m);}
D.rd=rd;
function h0(x,y,r){var d=Math.abs(x),b=9*(1-ss(760,1000,y))+26*ss(960,2250,y),far=ss(2300,3300,y),k=y>850&&y<2300?.45:1,l=.3+.7*ss(4,15,r);
b+=far*(70+190*fb(x/420+9,y/420))+ss(230,1100,d)*(16+70*fb(x/260+4,y/260+2))*(1-.3*far)+ss(-150,-500,-(-y))*0;
if(y<-120)b+=ss(120,600,-y)*(20+50*fb(x/200,y/200));
return b+((fb(x/58+3.7,y/58+1.3)-.5)*4.2*k+(vn(x/13+9.1,y/13+4.2)-.5)*.75*k)*l+(vn(x/3.1+4,y/3.1)-.5)*.2;}
function H(x,y){var r=rd(x,y),z=h0(x,y,r),E=D.eng,w,q,zc;if(r>16)return z;w=1-ss(6,12,r);
/* yol boyunca yumuşatılmış taban */
if(y>184&&y<195){q=Math.min(ss(187.75,188.15,y),1-ss(190.25,190.65,y));z-=1.45*q*(1-ss(6.5,7.5,r));}
if(y>258&&y<290){q=ss(261.7,262.15,y)*(1-ss(270,286,y));z+=E.engel[1]*q*(1-ss(5.2,6.4,r));}
if(y>335&&y<412){q=ss(338,352,y)*(1-ss(396,410,y));z+=.24*Math.max(-8,Math.min(8,x))*q*w;}
if(y>440&&y<504){q=ss(446,460,y)*(1-ss(482,497,y));zc=D.suZ-1.05;z+=(zc-z)*q*(1-ss(10,16,r));}
return z;}
D.suZ=0;D.suZ=h0(-8,471,0)-.35;D.H=H;
/* ---- malzeme yardımcıları ---- */
D.uTm={value:0};
function mal(m,_,vs,fs,extra){m.onBeforeCompile=function(s){s.uniforms.uTm=D.uTm;if(extra)for(var k in extra)s.uniforms[k]=extra[k];if(vs)s.vertexShader=vs(s.vertexShader);if(fs)s.fragmentShader=fs(s.fragmentShader);};return m;}
var NG='float hc(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float vc(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hc(i),hc(i+vec2(1.,0.)),f.x),mix(hc(i+vec2(0.,1.)),hc(i+vec2(1.,1.)),f.x),f.y);}';
function cnv(w,h,f){var c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);return c;}
function tex(c,rep,srgb){var t=new T.CanvasTexture(c);if(rep)t.wrapS=t.wrapT=T.RepeatWrapping;if(srgb)t.encoding=T.sRGBEncoding;t.anisotropy=8;return t;}

/* ---- arazi ---- */
D.arazi=function(scene){var xs=[],ys=[],i,j,x,s;function add(a,from,to,st){for(var q=from;q<to-1e-6;q+=st)a.push(q);}
var out=[];x=110;s=4;while(x<2200){out.push(x);s*=1.17;x+=s;}out.push(2300);for(i=out.length-1;i>=0;i--)xs.push(-out[i]);add(xs,-108,-24,3);add(xs,-24,24,1);add(xs,24,109,3);xs=xs.concat(out);
out=[];x=94;s=4;while(x<900){out.push(x);s*=1.25;x+=s;}for(i=out.length-1;i>=0;i--)ys.push(-out[i]);add(ys,-90,186,2);add(ys,186,193,.2);add(ys,193,260,2);add(ys,260,264,.15);add(ys,264,930,2);add(ys,932,1000,5);add(ys,1000,2300,8);x=2300;s=10;while(x<5200){ys.push(x);s*=1.12;x+=s;}
var nx=xs.length,ny=ys.length,n=nx*ny,P=new Float32Array(n*3),C=new Float32Array(n*3),U=new Float32Array(n*2),I=new Uint32Array((nx-1)*(ny-1)*6),q=0,k=0,y,z,r,v,a,g=new T.BufferGeometry(),soil=[.43,.31,.19],straw=[.47,.38,.21],olive=[.27,.27,.14],road=[.52,.40,.265],c;
for(j=0;j<ny;j++)for(i=0;i<nx;i++){x=xs[i];y=ys[j];z=H(x,y);P[q*3]=x;P[q*3+1]=y;P[q*3+2]=z;U[q*2]=x/5;U[q*2+1]=y/5;r=rd(x,y);v=ss(.42,.68,fb(x/75+2,y/75));a=ss(.5,.72,fb(x/24+8,y/24+3));
c=[0,1,2].map(function(e){return soil[e]+(straw[e]-soil[e])*v;}).map(function(e,ii){return e+(olive[ii]-e)*a*.75;});var w=1-ss(2.6,6,r+(vn(x/3,y/3)-.5)*2);c=c.map(function(e,ii){return e+(road[ii]-e)*w*.85;});if(y>440&&y<504&&P[q*3+2]<D.suZ+.25&&Math.abs(x)<60)c=[.17,.125,.08];if(y>186.8&&y<191.6&&r<8)c=[.27,.18,.1];if(y>260.9&&y<264.5&&r<6.4)c=[.42,.41,.38];
var sh=.84+.32*fb(x/9,y/9);C[q*3]=c[0]*sh;C[q*3+1]=c[1]*sh;C[q*3+2]=c[2]*sh;q++;}
for(j=0;j<ny-1;j++)for(i=0;i<nx-1;i++){var b0=j*nx+i;I[k++]=b0;I[k++]=b0+1;I[k++]=b0+nx+1;I[k++]=b0;I[k++]=b0+nx+1;I[k++]=b0+nx;}
g.setAttribute('position',new T.BufferAttribute(P,3));g.setAttribute('color',new T.BufferAttribute(C,3));g.setAttribute('uv',new T.BufferAttribute(U,2));g.setIndex(new T.BufferAttribute(I,1));g.computeVertexNormals();
/* yakın toprak dokusu ve kabartısı */
var N=512,hh=new Float32Array(N*N);for(j=0;j<N;j++)for(i=0;i<N;i++){var e=0,am=.5,fr=8;for(k=0;k<5;k++){var ix=i/N*fr,iy=j/N*fr,x0=Math.floor(ix),y0=Math.floor(iy),fx=ix-x0,fy=iy-y0;fx=fx*fx*(3-2*fx);fy=fy*fy*(3-2*fy);var A=function(p,o){return h2((p%fr+fr)%fr+k*91,(o%fr+fr)%fr+k*37);};e+=am*((A(x0,y0)*(1-fx)+A(x0+1,y0)*fx)*(1-fy)+(A(x0,y0+1)*(1-fx)+A(x0+1,y0+1)*fx)*fy);am*=.55;fr*=2;}hh[j*N+i]=e;}
seed=99;for(k=0;k<420;k++){var cx=rnd()*N,cy=rnd()*N,rr=1.5+rnd()*rnd()*7;for(j=-9;j<=9;j++)for(i=-9;i<=9;i++){var dd=Math.hypot(i,j*1.2)/rr;if(dd<1){var id=((Math.floor(cy)+j+N)%N)*N+(Math.floor(cx)+i+N)%N;hh[id]=Math.max(hh[id],.62+.5*Math.sqrt(1-dd*dd));}}}
var al=cnv(N,N,function(G){var im=G.createImageData(N,N),d=im.data;for(var i=0;i<N*N;i++){var v=170+(hh[i]-.55)*230;if(hh[i]>.85)v=190+(hh[i]-.85)*120;d[i*4]=v;d[i*4+1]=v*.985;d[i*4+2]=v*.96;d[i*4+3]=255;}G.putImageData(im,0,0);});
var nm=cnv(N,N,function(G){var im=G.createImageData(N,N),d=im.data,i,j;for(j=0;j<N;j++)for(i=0;i<N;i++){var a=hh[j*N+(i+1)%N]-hh[j*N+(i+N-1)%N],b=hh[((j+1)%N)*N+i]-hh[((j+N-1)%N)*N+i],o=(j*N+i)*4,X=-a*5,Y=b*5,L=1/Math.hypot(X,Y,1);d[o]=(X*L*.5+.5)*255;d[o+1]=(Y*L*.5+.5)*255;d[o+2]=(L*.5+.5)*255;d[o+3]=255;}G.putImageData(im,0,0);});
var m=new T.MeshStandardMaterial({vertexColors:true,map:tex(al,1),normalMap:tex(nm,1),roughness:1,metalness:0});m.normalScale.set(.9,.9);
mal(m,'.17+tl*.32',null,function(f){return NG+'\n'+f.replace('#include <map_fragment>','vec4 t1=texture2D(map,vUv),t2=texture2D(map,vUv*.173+.31),t3=texture2D(map,vUv*.031+.7);diffuseColor.rgb*=(t1.rgb*1.3)*(t2.r*1.4)*(.5+t3.r*.7)*.5;');});
/* arazi parçalara ayrılır: görüş alanı dışındaki parçalar çizilmez */
var GR=new T.Group(),HC={},CS=280,nt=I.length/3,t,key;for(t=0;t<nt;t++){var ia=I[t*3]*3,ib=I[t*3+1]*3,ic=I[t*3+2]*3;key=Math.floor((P[ia]+P[ib]+P[ic])/3/CS)+','+Math.floor((P[ia+1]+P[ib+1]+P[ic+1])/3/CS);(HC[key]=HC[key]||[]).push(I[t*3],I[t*3+1],I[t*3+2]);}
var uzak={};Object.keys(HC).forEach(function(k2){if(HC[k2].length<2400){var c2=k2.split(','),u=(+c2[0]<0?'a':'b')+(+c2[1]<0?'a':+c2[1]>3?'c':'b');uzak[u]=(uzak[u]||[]).concat(HC[k2]);delete HC[k2];}});Object.keys(uzak).forEach(function(u){HC['u'+u]=uzak[u];});
Object.keys(HC).forEach(function(k2){var L=HC[k2],gg=new T.BufferGeometry(),b=new T.Box3(),v=new T.Vector3(),n;['position','color','uv','normal'].forEach(function(a2){gg.setAttribute(a2,g.getAttribute(a2));});gg.setIndex(new T.BufferAttribute(new Uint32Array(L),1));for(n=0;n<L.length;n++)b.expandByPoint(v.fromArray(P,L[n]*3));gg.boundingBox=b;gg.boundingSphere=b.getBoundingSphere(new T.Sphere());var M=new T.Mesh(gg,m);M.receiveShadow=true;M.matrixAutoUpdate=false;GR.add(M);});
GR.parca=GR.children.length;scene.add(GR);return GR;};

/* ---- gökyüzü ---- */
D.gok=function(scene){var u=D.sky={uS:{value:new T.Vector3()},uA:{value:new T.Color()},uB:{value:new T.Color()},uN:{value:0},uTm:D.uTm},m=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:u,vertexShader:'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}',
fragmentShader:NG+'uniform vec3 uS,uA,uB;uniform float uN,uTm;varying vec3 d;float f(vec2 p){float a=0.,b=.5;for(int i=0;i<5;i++){a+=b*vc(p);p=p*2.07+3.1;b*=.5;}return a;}void main(){vec3 v=normalize(d);float h=max(0.,v.z);vec3 c=mix(uB,uA,pow(h,.42));float s=max(0.,dot(v,uS));c+=vec3(1.,.72,.42)*pow(s,7.)*.28*(1.-uN)+vec3(1.,.93,.8)*(pow(s,900.)*3.+pow(s,90.)*.25)*(1.-uN*.9);if(v.z>.01){vec2 p=v.xy/(v.z+.13)*1.15+vec2(uTm*.0035,0.);float n=f(p),k=smoothstep(.5,.8,n)*smoothstep(.01,.16,v.z);float l=clamp((n-f(p+uS.xy*.12))*3.+.62,0.,1.2);c=mix(c,mix(vec3(.6,.63,.68),vec3(1.05,1.02,.97),l)*(1.-uN*.93),k*.86);if(uN>.5){vec2 q=v.xy/(v.z+.4)*95.;vec2 sc=fract(q)-.5;float st=step(.978,hc(floor(q)))*(1.-smoothstep(.04,.2,length(sc)));c+=st*(1.-k)*.55*hc(floor(q)+3.);}}gl_FragColor=vec4(pow(c,vec3(1./2.2)),1.);}'});
var M=new T.Mesh(new T.SphereGeometry(1,40,24),m);M.frustumCulled=false;M.renderOrder=3;M.gok=true;scene.add(M);};

/* ---- bitki ve kaya ---- */
D.bitki=function(scene){var i,k,x,y,z,s,mt=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler(),v=new T.Vector3(),sc=new T.Vector3(),c=new T.Color();
function card(kind){return cnv(256,256,function(G){seed=kind*31+5;var n=kind==0?170:kind==1?110:260,i,a,l,x,y;G.lineCap='round';
for(i=0;i<n;i++){if(kind==1){x=128+(rnd()-.5)*110;l=70+rnd()*165;a=(x-128)/90+(rnd()-.5)*.5;G.strokeStyle=['#a3935a','#8a7c46','#bda96e','#6f6a38'][i%4];G.lineWidth=1.5+rnd()*2.5;G.beginPath();G.moveTo(128+(x-128)*.35,256);G.quadraticCurveTo(x,256-l*.6,x+a*40,256-l);G.stroke();}
else{a=rnd()*6.283;l=Math.sqrt(rnd());x=128+Math.cos(a)*l*(kind==2?96:112);y=(kind==2?128:158)+Math.sin(a)*l*(kind==2?108:96);var sh=1-(y-60)/240+(rnd()-.5)*.35;G.fillStyle='rgb('+[78,86,46].map(function(w){return Math.round(w*(.45+sh*.95));}).join()+')';G.beginPath();G.ellipse(x,y,7+rnd()*15,4+rnd()*8,rnd()*3.1,0,6.3);G.fill();}}
if(kind==2){G.globalCompositeOperation='destination-over';G.fillStyle='#463722';G.fillRect(121,150,14,106);}else if(kind==0){G.globalCompositeOperation='destination-over';G.strokeStyle='#4a3b25';G.lineWidth=5;for(i=0;i<6;i++){G.beginPath();G.moveTo(128,256);G.lineTo(60+i*27,150);G.stroke();}}});}
function geo(w,h){var p=[],u=[],n=[],ix=[],a,b;for(var j=0;j<3;j++){a=j*Math.PI/3;var cx=Math.cos(a)*w/2,cy=Math.sin(a)*w/2;b=p.length/3;p.push(-cx,-cy,-.08*h,cx,cy,-.08*h,cx,cy,h,-cx,-cy,h);u.push(0,0,1,0,1,1,0,1);for(var r=0;r<4;r++)n.push(0,-.25,.97);ix.push(b,b+1,b+2,b,b+2,b+3);}var g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));g.setIndex(ix);return g;}
function inst(kind,w,h,N,put,heat){var m=mal(new T.MeshLambertMaterial({map:tex(card(kind),0,1),alphaTest:.28,alphaToCoverage:true,side:T.DoubleSide}),heat||'.3+tl*.5',null,function(f){return f.split('gl_FrontFacing').join('true');}),M=new T.InstancedMesh(geo(w,h),m,N),n=0,t=0,o;seed=kind*77+3;while(n<N&&t++<N*30){o=put();if(!o)continue;z=H(o[0],o[1]);e.set(0,0,rnd()*3.14);q.setFromEuler(e);s=o[2];mt.compose(v.set(o[0],o[1],z),q,sc.set(s,s,s*(.8+rnd()*.4)));M.setMatrixAt(n,mt);var g=(kind==1?.42:.5)+rnd()*.3;c.setRGB(g*(1+rnd()*.12),g,g*.9);M.setColorAt(n,c);n++;}M.count=D.tel?Math.floor(n*.6):n;M.frustumCulled=false;scene.add(M);return M;}
function clear(x,y,d){return rd(x,y)>d+3&&!(y>436&&y<508&&Math.abs(x+8)<34);}
/* atış koridorunda görüşü kesecek yüksek bitki bırakılmaz */
var a=inst(0,2.6,1.35,1500,function(){var f=rnd()<.55,x=(rnd()-.5)*(f?200:1100),y=f?rnd()*980-90:rnd()*2300;if(!clear(x,y,6)||fb(x/40+5,y/40)<.42)return null;if(y>90&&Math.abs(x)<75&&rnd()<.75)return null;return [x,y,.5+rnd()*.75];});a.castShadow=true;
inst(1,1.1,.55,5200,function(){var x=(rnd()+rnd()-1)*95,y=rnd()*860-70;if(!clear(x,y,2.5)||fb(x/22+1,y/22)<.4)return null;return [x,y,.55+rnd()*.7];});
inst(2,6.5,5.2,420,function(){var x=(rnd()<.5?-1:1)*(230+rnd()*900),y=rnd()*2700-100;if(fb(x/130,y/130+4)<.5)return null;return [x,y,.6+rnd()*.7];},'.34+tl*.4');
var rg=new T.IcosahedronGeometry(1,0),p=rg.attributes.position;for(i=0;i<p.count;i++){k=.78+.44*vn(p.getX(i)*2.3+7,p.getY(i)*2.3+p.getZ(i)*3.1);p.setXYZ(i,p.getX(i)*k,p.getY(i)*k,p.getZ(i)*k*.62);}rg.computeVertexNormals();
var RM=new T.InstancedMesh(rg,mal(new T.MeshStandardMaterial({color:0x8a7f6d,roughness:1,flatShading:true}),'.26+tl*.2'),1100);seed=404;for(i=0,k=0;i<1100&&k++<9000;){x=(rnd()+rnd()-1)*(rnd()<.6?80:500);y=rnd()*1900-70;s=.09+rnd()*rnd()*rnd()*(Math.abs(x)>45?1.7:.45);if(!clear(x,y,3.2))continue;e.set(rnd()*.5,rnd()*.5,rnd()*6);q.setFromEuler(e);RM.setMatrixAt(i,mt.compose(v.set(x,y,H(x,y)+s*.12),q,sc.set(s,s*(.7+rnd()*.5),s)));var gg=.6+rnd()*.55;c.setRGB(gg,gg*.96,gg*.9);RM.setColorAt(i,c);i++;}RM.count=D.tel?Math.floor(i*.45):i;RM.frustumCulled=false;RM.castShadow=!D.tel;RM.receiveShadow=true;scene.add(RM);};

/* ---- tank ---- */
function b64(s,A){var b=atob(s),n=b.length,u=new Uint8Array(n),i;for(i=0;i<n;i++)u[i]=b.charCodeAt(i);return new A(u.buffer);}
D.tank=function(){var M=TEAT_MODEL,P=b64(M.p,Int16Array),N=b64(M.nr,Int8Array),C=b64(M.c,Uint8Array),W=b64(M.w,Float32Array),I=b64(M.i,M.wide?Uint32Array:Uint16Array),n=M.n,p=new Float32Array(n*3),nn=new Float32Array(n*3),c=new Float32Array(n*3),mt=new Float32Array(n),w=new Float32Array(n*3),i,b,ix=[[],[],[],[]];
for(i=0;i<n*3;i++){p[i]=P[i]/4000;nn[i]=N[i]/127;}var AO=M.ao?b64(M.ao,Uint8Array):null;/* köşe başına ortam kapanması: girintiler, kutu dipleri ve yürüyen aksam koyulaşır */
for(i=0;i<n;i++){var ak=AO?AO[i]/255*1.16:1;for(b=0;b<3;b++)c[i*3+b]=Math.pow(C[i*4+b]/255,2.2)*1.25*ak;mt[i]=C[i*4+3]/10;w[i*3]=W[i*4+1];w[i*3+1]=W[i*4+2];w[i*3+2]=W[i*4+3];}
for(i=0;i<I.length;i+=3){var a0=I[i],b0=I[i+1],c0=I[i+2],q=function(v,k){return p[v*3+k];},ux=q(b0,0)-q(a0,0),uy=q(b0,1)-q(a0,1),uz=q(b0,2)-q(a0,2),vx=q(c0,0)-q(a0,0),vy=q(c0,1)-q(a0,1),vz=q(c0,2)-q(a0,2),dt=0,e;
if(mt[a0]==2)continue;/* palet, aşağıda gerçek baklalardan kurulur */
for(e=0;e<3;e++){var v=[a0,b0,c0][e]*3;dt+=(uy*vz-uz*vy)*nn[v]+(uz*vx-ux*vz)*nn[v+1]+(ux*vy-uy*vx)*nn[v+2];}ix[W[a0*4]].push(a0,dt<0?c0:b0,dt<0?b0:c0);}
var A={position:new T.BufferAttribute(p,3),normal:new T.BufferAttribute(nn,3),color:new T.BufferAttribute(c,3),aM:new T.BufferAttribute(mt,1),aW:new T.BufferAttribute(w,3)},uD={value:new T.Vector2()},uS={value:new Float32Array(14)},R={root:new T.Group(),dist:uD,sus:uS};
var mat=mal(new T.MeshStandardMaterial({vertexColors:true,roughness:.82,metalness:.12}),'(vMt>.5&&vMt<2.5?.62:.42)+smoothstep(-1.2,-3.,vO.y)*.42*step(vO.z,1.75)+tl*.2',function(v){return 'attribute float aM;attribute vec3 aW;uniform vec2 uD;uniform float uS[14];varying float vMt;float sus(float y,float sd){int o=sd<0.?0:7;float f=clamp((y+1.93)/.81,0.,5.),i=floor(f);int a=int(i);float p=0.,q=0.;for(int k=0;k<7;k++){if(k==a)p=uS[k+o];if(k==a+1)q=uS[k+o];}return mix(p,q,f-i);}varying vec3 vO;varying vec2 vK;\n'+v.replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nfloat dd=position.x<0.?uD.x:uD.y;float wa=-dd*aW.z,wc=cos(wa),ws=sin(wa);if(aW.z>0.)objectNormal.yz=vec2(wc*objectNormal.y-ws*objectNormal.z,ws*objectNormal.y+wc*objectNormal.z);').replace('#include <begin_vertex>','#include <begin_vertex>\nvMt=aM;vO=position;vK=vec2(0.);if(aW.z>0.){vec2 e=transformed.yz-aW.xy;transformed.yz=aW.xy+vec2(wc*e.x-ws*e.y,ws*e.x+wc*e.y);}else if(aM>1.5&&aM<2.5)vK=vec2(aW.x-dd,aW.y);\nif(aW.z>0.&&aW.y<.45)transformed.z+=sus(aW.x,position.x);else if(aM>1.5&&aM<2.5&&position.z<.3)transformed.z+=sus(position.y,position.x)*(1.-smoothstep(2.3,2.9,abs(position.y)));');},
function(f){return 'varying float vMt;varying vec3 vO;varying vec2 vK;float h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}\n'+
f.replace('#include <color_fragment>','#include <color_fragment>\nfloat q1=n3(vO*5.3),q2=n3(vO*17.),q3=n3(vO*1.3+3.);vec3 dst=vec3(.27,.195,.125);float du=0.;if(vMt<.5){diffuseColor.rgb*=.8+.4*q3;diffuseColor.rgb*=.92+.16*q2;du=clamp((1.-smoothstep(.25,1.4,vO.z))*.5*(.3+.8*q2)+smoothstep(.5,.85,q3)*.14,0.,.8);diffuseColor.rgb*=1.-.45*smoothstep(-2.2,-3.2,vO.y)*step(1.3,vO.z)*step(vO.z,1.72)*q1;}else if(vMt<1.5){du=.06+.2*q1;}else if(vMt<2.5){float fr=fract(vK.x/.165),pd=smoothstep(.05,.13,fr)*(1.-smoothstep(.86,.95,fr));diffuseColor.rgb*=.35+.9*pd;du=.2+.35*q1;}else if(vMt>3.5){du=.12*q1;}diffuseColor.rgb=mix(diffuseColor.rgb,dst*(.8+.4*q2),du);')
.replace('#include <roughnessmap_fragment>','float roughnessFactor=vMt>2.5&&vMt<3.5?.12:(vMt>3.5&&vMt<4.5?.5:roughness);');},{uD:uD,uS:uS});
function part(k,ox,oy,oz){var g=new T.BufferGeometry(),a;for(a in A)g.setAttribute(a,A[a]);g.setIndex(ix[k]);var m=new T.Mesh(g,mat);m.castShadow=true;m.receiveShadow=true;m.frustumCulled=false;m.position.set(-ox,-oy,-oz);var G=new T.Group();G.position.set(ox,oy,oz);G.add(m);return G;}
R.hull=part(0,0,0,0);R.turret=part(1,0,0,0);R.gun=part(2,0,1.5,1.92);R.cup=part(3,M.cup[0],M.cup[1],2.4);R.root.add(R.hull);R.root.add(R.turret);R.turret.add(R.gun);R.turret.add(R.cup);
/* ek ayrıntılar: namlu ısı kılıfı kelepçeleri, motor üstü panjurları, kule yanında yedek paletler (aynı malzeme, tek örgü) */
(function(){function L(r,g,b){return [Math.pow(r/255,2.2)*1.25,Math.pow(g/255,2.2)*1.25,Math.pow(b/255,2.2)*1.25];}
var OD=L(45,48,31),O2=L(38,41,26),KY=L(14,15,12),ME=L(48,48,46),CL=L(40,37,33),RB=L(22,22,20),E=new T.Euler(),MX=new T.Matrix4();
function Y(){this.p=[];this.n=[];this.c=[];this.m=[];}
Y.prototype.g=function(G,x,y,z,cl,mt,rx,ry,rz){if(G.index){var G2=G.toNonIndexed();G.dispose();G=G2;}MX.makeRotationFromEuler(E.set(rx||0,ry||0,rz||0)).setPosition(x,y,z);G.applyMatrix4(MX);var P=G.attributes.position,Q=G.attributes.normal,i;for(i=0;i<P.count;i++){this.p.push(P.getX(i),P.getY(i),P.getZ(i));this.n.push(Q.getX(i),Q.getY(i),Q.getZ(i));this.c.push(cl[0],cl[1],cl[2]);this.m.push(mt||0);}G.dispose();return this;};
Y.prototype.k=function(a,b,c,x,y,z,cl,mt,rx,ry,rz){return this.g(new T.BoxGeometry(a,b,c),x,y,z,cl,mt,rx,ry,rz);};
Y.prototype.s=function(r,h,x,y,z,cl,mt,rx,ry,rz,n){return this.g(new T.CylinderGeometry(r,r,h,n||14),x,y,z,cl,mt,rx,ry,rz);};
Y.prototype.ek=function(G,o){var g=new T.BufferGeometry(),n=this.m.length;if(!n)return;g.setAttribute('position',new T.BufferAttribute(new Float32Array(this.p),3));g.setAttribute('normal',new T.BufferAttribute(new Float32Array(this.n),3));g.setAttribute('color',new T.BufferAttribute(new Float32Array(this.c),3));g.setAttribute('aM',new T.BufferAttribute(new Float32Array(this.m),1));g.setAttribute('aW',new T.BufferAttribute(new Float32Array(n*3),3));var m=new T.Mesh(g,mat);m.castShadow=true;m.receiveShadow=true;m.frustumCulled=false;m.position.set(-o[0],-o[1],-o[2]);G.add(m);};
var h=new Y(),t=new Y(),gn=new Y(),i,j;
/* namlu: ısı kılıfının kelepçeleri ve ağız bileziği */
[2.72,2.98,4.62,4.92,5.22,5.52].forEach(function(y){var r=y>5.3?.147:.1365;gn.s(r,.04,0,y,1.93,O2);gn.k(.03,.05,.022,0,y,1.93+r+.006,ME,4);});gn.s(.152,.06,0,5.99,1.93,O2);
/* motor üstü: panjurlu kapaklar (kule arkasındaki sepetin altında ve gerisinde) */
for(i=0;i<2;i++)[-1,1].forEach(function(s){var cx=s*.52,cy=-2.36-i*.6;h.k(.92,.54,.012,cx,cy,1.576,O2);for(j=0;j<8;j++)h.k(.86,.042,.01,cx,cy-.224+j*.064,1.588,KY,0,.5);[-1,1].forEach(function(q){h.k(.92,.028,.022,cx,cy+q*.27,1.585,OD);h.k(.028,.54,.022,cx+q*.46,cy,1.585,OD);});});
/* kule yanları: yedek palet baklaları ve tutma çubuğu */
[-1,1].forEach(function(s){[[-.98,1.435],[-1.15,1.42],[-1.32,1.4]].forEach(function(q){t.k(.045,.15,.2,s*q[1],q[0],2.02,CL,4);t.k(.02,.11,.07,s*(q[1]+.03),q[0],2.07,RB,1);t.k(.02,.11,.07,s*(q[1]+.03),q[0],1.97,RB,1);});t.k(.02,.56,.025,s*1.455,-1.15,2.02,O2,0,0,0,s*.1);});
h.ek(R.hull.children[0].parent,[0,0,0]);t.ek(R.turret,[0,0,0]);gn.ek(R.gun,[0,1.5,1.92]);})();
/* flama: kule arkasında, dalgalanır */
var fg=new T.PlaneGeometry(.75,.46,10,4),fm=mal(new T.MeshLambertMaterial({color:0x033a12,side:T.DoubleSide}),'.35',function(v){return 'uniform float uTm;\n'+v.replace('#include <begin_vertex>','#include <begin_vertex>\nfloat fk=position.x+.375;transformed.z+=sin(fk*9.-uTm*8.)*.09*fk*1.6;transformed.y-=fk*fk*.12;');});
var pole=new T.Mesh(new T.CylinderGeometry(.013,.013,1.5,6),new T.MeshStandardMaterial({color:0x333333}));pole.rotation.x=Math.PI/2;pole.position.set(-.62,-.85,3.1);var fl=new T.Mesh(fg,fm);fl.rotation.set(Math.PI/2,0,-2.4);fl.position.set(-.9,-1.12,3.6);R.turret.add(pole);R.turret.add(fl);
/* palet: her bakla ayrı parça. Lastik takoz, çelik gövde, kılavuz diş ve uç bağlantıları; yol tekerlerini ve zemini izler. */
(function(){var pos=[],nor=[],co=[],N=80,lk,g=new T.BufferGeometry();function box(x,y,z,a,b,c,cl){var G=new T.BoxGeometry(a*2,b*2,c*2).toNonIndexed(),P=G.attributes.position,Q=G.attributes.normal,i;for(i=0;i<P.count;i++){pos.push(P.getX(i)+x,P.getY(i)+y,P.getZ(i)+z);nor.push(Q.getX(i),Q.getY(i),Q.getZ(i));co.push(cl[0],cl[1],cl[2]);}}
var ru=[.016,.015,.014],st=[.06,.05,.042],sh=[.17,.155,.14];
box(0,0,0,.31,.058,.017,st);box(-.155,0,-.031,.14,.05,.018,ru);box(.155,0,-.031,.14,.05,.018,ru);[-.27,-.155,-.04,.04,.155,.27].forEach(function(x){box(x,0,-.05,.012,.046,.004,st);});
box(0,0,.05,.026,.036,.045,sh);[-1,1].forEach(function(s){box(s*.333,0,.002,.02,.074,.027,sh);});box(0,.07,0,.32,.012,.012,sh);box(0,-.07,0,.32,.012,.012,sh);
g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));g.setAttribute('color',new T.Float32BufferAttribute(co,3));
lk=new T.InstancedMesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.75,metalness:.35}),N*2);lk.castShadow=lk.receiveShadow=true;lk.frustumCulled=false;R.root.add(lk);
var wy=[-1.93,-1.12,-.31,.5,1.31,2.12],mx=new T.Matrix4(),el=mx.elements,ds=new T.Color();for(var i=0;i<N*2;i++){var v=.85+.5*vn(i*3.7,1);ds.setRGB(v*1.1,v,v*.88);lk.setColorAt(i,ds);}
R.links=function(){for(var s=0;s<2;s++){var o=s*7,S=uS.value,pa=[],L=[0],i,k,a,b,f,u,st0,xc=s?1.46:-1.46,ty,tz,l,n,sg,z=[];
for(i=0;i<6;i++)z.push(.035+S[o+i]);
pa.push([2.5,z[5]*.6+.055]);for(i=5;i>=0;i--){pa.push([wy[i]+.12,z[i]]);pa.push([wy[i]-.12,z[i]]);}pa.push([-2.35,z[0]*.55+.09]);
[250,228,206,184,162,140,118,98].forEach(function(d){a=d*Math.PI/180;pa.push([-3.02+.345*Math.cos(a),.64+.345*Math.sin(a)]);});
[[-2.25,.972],[-1.5,1.005],[-.8,.955],[-.1,1.005],[.6,.95],[1.3,1.005],[2.15,.945]].forEach(function(q){pa.push(q);});
[88,66,44,22,0,-22,-44,-66].forEach(function(d){a=d*Math.PI/180;pa.push([2.98+.335*Math.cos(a),.6+.335*Math.sin(a)]);});
n=pa.length;for(i=0;i<n;i++){b=pa[(i+1)%n];L.push(L[i]+Math.hypot(b[0]-pa[i][0],b[1]-pa[i][1]));}
st0=L[n]/N;f=((s?uD.value.y:uD.value.x)/.165)%1;if(f<0)f+=1;k=0;
for(i=0;i<N;i++){u=(i+f)*st0;while(k<n-1&&L[k+1]<u)k++;a=pa[k];b=pa[(k+1)%n];l=L[k+1]-L[k]||1;var t=(u-L[k])/l;ty=(b[0]-a[0])/l;tz=(b[1]-a[1])/l;
/* yerel eksenler: x sağ, y yol yönünün tersi, z palet içi */
el[0]=1;el[1]=0;el[2]=0;el[3]=0;el[4]=0;el[5]=-ty;el[6]=-tz;el[7]=0;el[8]=0;el[9]=tz;el[10]=-ty;el[11]=0;el[12]=xc;el[13]=a[0]+(b[0]-a[0])*t;el[14]=a[1]+(b[1]-a[1])*t;el[15]=1;lk.setMatrixAt(s*N+i,mx);}}lk.instanceMatrix.needsUpdate=true;};R.links();})();
/* işaretler: bayrak ve taktik numara */
function lev(w,h,W,H,f,x,y,z,rx,ry,rz){var M=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({map:tex(cnv(W,H,f),0,1),transparent:true,roughness:.85,polygonOffset:true,polygonOffsetFactor:-2}));M.rotation.order='ZXY';M.rotation.set(rx,ry,rz);M.position.set(x,y,z);R.turret.add(M);}
function bay(G,w,h){G.fillStyle='#b01626';G.fillRect(0,0,w,h);G.fillStyle='#ece6da';G.beginPath();G.arc(h*.5,h*.5,h*.25,0,6.3);G.fill();G.fillStyle='#b01626';G.beginPath();G.arc(h*.5625,h*.5,h*.2,0,6.3);G.fill();G.fillStyle='#ece6da';G.beginPath();for(var i=0;i<5;i++){var a=Math.PI+i*4*Math.PI/5;G[i?'lineTo':'moveTo'](h*.8208+Math.cos(a)*h*.125,h*.5+Math.sin(a)*h*.125);}G.closePath();G.fill();}
lev(.3,.2,192,128,bay,.42,-3.156,1.92,Math.PI/2,0,0);lev(.4,.2,192,96,function(G,w,h){G.fillStyle='#d9d2b4';G.font='700 58px Arial Narrow,Arial';G.textAlign='center';G.textBaseline='middle';G.fillText('HİSAR',w/2,h/2+4);},0,-3.001,1.92,Math.PI/2,0,0);
R.flag=fm;R.mat=mat;return R;};

/* ---- parçacıklar: toz, duman, alev, izli mermi ---- */
D.parca=function(scene,N,add){var g=new T.BufferGeometry(),P=new Float32Array(N*3),C=new Float32Array(N*4),Z=new Float32Array(N*2),L=[],i,u={uK:{value:600},uT:{value:null}};for(i=0;i<N;i++)L.push(null);
u.uT.value=tex(cnv(128,128,function(G){var im=G.createImageData(128,128),d=im.data,i,j;for(j=0;j<128;j++)for(i=0;i<128;i++){var r=Math.hypot(i-63.5,j-63.5)/63.5,a=add?Math.pow(Math.max(0,1-r),2.2):Math.max(0,1-r-.35*(fb(i/17,j/17)-.4)*1.8);a=Math.min(1,a*1.25);var o=(j*128+i)*4;d[o]=d[o+1]=d[o+2]=add?255:205+50*fb(i/11+4,j/11);d[o+3]=a*255;}G.putImageData(im,0,0);}));
g.setAttribute('position',new T.BufferAttribute(P,3));g.setAttribute('aC',new T.BufferAttribute(C,4));g.setAttribute('aZ',new T.BufferAttribute(Z,2));
var m=new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,blending:add?T.AdditiveBlending:T.NormalBlending,vertexShader:'attribute vec4 aC;attribute vec2 aZ;uniform float uK;varying vec4 c;varying float r;void main(){c=aC;r=aZ.y;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;float s=aZ.x*uK/max(.1,-p.z);gl_PointSize=clamp(s,'+(add?'2.5':'0.')+',900.);if(aC.a<=0.)gl_Position=vec4(2.,2.,2.,1.);}',
fragmentShader:'uniform sampler2D uT;varying vec4 c;varying float r;void main(){vec2 p=gl_PointCoord-.5;float a=cos(r),b=sin(r);vec4 t=texture2D(uT,vec2(a*p.x-b*p.y,b*p.x+a*p.y)+.5);vec3 k=c.rgb*t.rgb;gl_FragColor=vec4(k,t.a*c.a);if(gl_FragColor.a<.004)discard;}'});
var M=new T.Points(g,m),h=0;M.frustumCulled=false;M.renderOrder=add?6:5;scene.add(M);
return {u:u,emit:function(x,y,z,vx,vy,vz,life,r0,r1,al,cr,cg,cb,drag,gr){L[h]={x:x,y:y,z:z,vx:vx,vy:vy,vz:vz,a:0,L:life,r0:r0,r1:r1,al:al,c:[cr,cg,cb],d:drag==null?1.4:drag,g:gr||0,q:Math.random()*6.28};h=(h+1)%N;},
step:function(dt){for(var i=0;i<N;i++){var p=L[i],o=i*4,t,k;if(!p){C[o+3]=0;continue;}p.a+=dt;t=p.a/p.L;if(t>=1){L[i]=null;C[o+3]=0;continue;}k=Math.exp(-dt*p.d);p.vx*=k;p.vy*=k;p.vz=p.vz*k-p.g*dt;p.x+=p.vx*dt+(add?0:1.1*dt*t);p.y+=p.vy*dt;p.z+=p.vz*dt;P[i*3]=p.x;P[i*3+1]=p.y;P[i*3+2]=p.z;C[o]=p.c[0];C[o+1]=p.c[1];C[o+2]=p.c[2];C[o+3]=p.al*(add?1-t:Math.min(1,t*9)*(1-t));Z[i*2]=(p.r0+(p.r1-p.r0)*Math.sqrt(t))*2;Z[i*2+1]=p.q;}
g.attributes.position.needsUpdate=g.attributes.aC.needsUpdate=g.attributes.aZ.needsUpdate=true;}};};
/* palet izi şeridi */
D.iz=function(scene,N){var g=new T.BufferGeometry(),P=new Float32Array(N*12),U=new Float32Array(N*8),I=[],i,h=0;for(i=0;i<N;i++){var b=i*4;I.push(b,b+1,b+2,b+1,b+3,b+2);}g.setAttribute('position',new T.BufferAttribute(P,3));g.setAttribute('uv',new T.BufferAttribute(U,2));g.setIndex(I);
var c=cnv(64,64,function(G){G.clearRect(0,0,64,64);for(var j=0;j<4;j++){G.fillStyle='rgba(40,26,14,.62)';G.fillRect(3,j*16+2,58,8);G.fillStyle='rgba(60,42,24,.32)';G.fillRect(3,j*16+10,58,6);}});
var m=mal(new T.MeshBasicMaterial({map:tex(c,1),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-6,side:T.DoubleSide}),'.36'),M=new T.Mesh(g,m);M.frustumCulled=false;M.renderOrder=1;scene.add(M);
return {m:m,add:function(a,b,s0,s1){var o=h*12,u=h*8,q=[a[0],a[1],b[0],b[1]],i;for(i=0;i<4;i++){P[o+i*3]=q[i][0];P[o+i*3+1]=q[i][1];P[o+i*3+2]=H(q[i][0],q[i][1])+.035;U[u+i*2]=i%2;U[u+i*2+1]=(i<2?s0:s1)/.66;}h=(h+1)%N;g.attributes.position.needsUpdate=true;g.attributes.uv.needsUpdate=true;}};};
})();
