// node magaza/test.cjs <derlenmiş klasör> [ekran görüntüsü klasörü]
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path'),assert=require('assert/strict');
const root=path.resolve(process.argv[2]),shot=process.argv[3],apps=JSON.parse(fs.readFileSync(path.join(__dirname,'uygulamalar.json')));
const T={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.mp3':'audio/mpeg'};
const IOS='Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 Version/19.0 Mobile/15E148 Safari/604.1',AND='Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/140.0 Mobile Safari/537.36';
(async()=>{const s=http.createServer((q,r)=>{let f=path.join(root,decodeURIComponent(new URL(q.url,'http://x').pathname));if(f.endsWith('/'))f+='index.html';if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory())return r.writeHead(404).end();r.writeHead(200,{'Content-Type':T[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)});
await new Promise(r=>s.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+s.address().port;
const b=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const open=async(ua,w,h)=>{const c=await b.newContext({userAgent:ua,viewport:{width:w,height:h},isMobile:true,hasTouch:true,deviceScaleFactor:2}),p=await c.newPage(),eksik=[],hata=[];await c.route(u=>u.hostname!=='127.0.0.1',r=>r.abort());p.on('response',r=>{if(r.status()===404)eksik.push(r.url())});p.on('pageerror',e=>hata.push(e.message));return{c,p,eksik,hata}};
try{
 for(const [w,h] of [[320,640],[390,844],[844,390]]){const {c,p,eksik}=await open(IOS,w,h);
  for(const y of ['/',...apps.map(a=>`/yukle/${a.yol}/`)]){await p.goto(base+y);await p.waitForLoadState('networkidle');assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),y+' taşma '+w);assert(await p.evaluate(()=>[...document.images].every(i=>i.naturalWidth)),y);if(shot&&w===390)await p.screenshot({path:`${shot}/m${y.replace(/\//g,'_')}.png`});}
  assert.deepEqual(eksik,[]);await c.close();}
 console.log('PASS mağaza sayfaları: 320, 390 px ve yatay');
 for(const a of apps){
  let x=await open(IOS,390,844);await x.p.goto(base+`/yukle/${a.yol}/`);await x.p.getByRole('link',{name:'Yükle',exact:true}).click();await x.p.getByText('Ana Ekrana Ekle',{exact:true}).waitFor({timeout:20000});assert.equal(new URL(x.p.url()).search,'');
  if(shot)await x.p.screenshot({path:`${shot}/i_${a.yol}.png`});await x.p.getByText('Yüklemeden aç').click();assert.equal(await x.p.getByText('Yüklemeden aç').count(),0);
  assert.deepEqual(x.eksik,[],a.yol);assert.deepEqual(x.hata,[],a.yol);await x.c.close();
  x=await open(AND,390,844);await x.p.goto(base+`/${a.yol}/?yukle=1`,{waitUntil:'domcontentloaded'});await x.p.getByText('Yüklemeden aç').waitFor();
  await x.p.evaluate(()=>{const e=new Event('beforeinstallprompt',{cancelable:true});e.prompt=()=>{window.soruldu=1};e.userChoice=Promise.resolve({outcome:'accepted'});dispatchEvent(e)});await x.p.locator('#kur').click();await x.p.waitForFunction(()=>window.soruldu===1);assert.equal(await x.p.getByText('Yüklemeden aç').count(),0);await x.c.close();
  x=await open(AND,390,844);await x.p.goto(base+`/${a.yol}/`,{waitUntil:'domcontentloaded'});await x.p.waitForTimeout(400);assert.equal(await x.p.getByText('Yüklemeden aç').count(),0);await x.c.close();
  console.log('PASS '+a.ad+': iPhone yönergesi, Android yükleme, normal açılış');}
}finally{await b.close();s.close()}process.exit()})().catch(e=>{console.error(e);process.exit(1)});
