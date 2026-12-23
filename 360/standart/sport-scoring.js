window.hisarSportScoring=(()=>{

 // Source: user-supplied IMG_2266.png, Diğer Birlikler table.
 // Times are converted from minute:second notation to seconds, never decimal minutes.
 const ageBands=[[17,25],[26,30],[31,35],[36,39],[40,44],[45,49],[50,120]];
 const branchCatalog=[['agility_seconds','Bomba Koşusu','saniye'],['throw_distance','Bomba Atma Mesafe','metre'],['throw_hits','Bomba Atma İsabet','isabet'],['sprint_seconds','Sürat Koşusu','saniye'],['pullups','Barfikste Kol Çekme','tekrar'],['pushups','Şınav','tekrar'],['situps','Mekik','tekrar'],['run_seconds','3000 m Koşu','saniye']];
 const standardRows={
  agility_seconds:{direction:'max',Erkek:[82,84,86,88,null,null,null],Kadın:[89,91,93,95,null,null,null]},
  throw_distance:{direction:'min',Erkek:[34,33,32,31,null,null,null],Kadın:[25,24,23,22,null,null,null]},
  throw_hits:{direction:'min',Erkek:[1,1,1,1,null,null,null],Kadın:[1,1,1,1,null,null,null]},
  sprint_seconds:{direction:'max',Erkek:[18.3,18.7,19.2,19.5,null,null,null],Kadın:[20,20.7,21.5,23,null,null,null]},
  pushups:{direction:'min',Erkek:[40,35,30,25,23,20,15],Kadın:[19,17,15,13,11,9,7]},
  situps:{direction:'min',Erkek:[45,40,35,30,25,20,15],Kadın:[40,35,30,25,20,15,10]},
  pullups:{direction:'min',Erkek:[7,6,5,4,null,null,null]},
  run_seconds:{direction:'max',Erkek:[890,950,1010,1070,1190,1280,1520],Kadın:[1160,1220,1280,1340,1430,1520,1670]}
 };
 const baselineRules=Object.entries(standardRows).flatMap(([branch,row])=>['Erkek','Kadın'].flatMap(gender=>(row[gender]||[]).flatMap((threshold,i)=>threshold===null?[]:[{branch,gender,threshold,direction:row.direction,min_age:ageBands[i][0],max_age:ageBands[i][1],group_name:i===6?'50+':ageBands[i].join('–'),kind:'',source:'Kullanıcının gönderdiği EK-7 · Diğer Birlikler'}])));
 function genderName(value){const g=String(value||'').trim().toLocaleLowerCase('tr');return ['e','erkek','male'].includes(g)?'erkek':['k','kadın','kadin','female'].includes(g)?'kadın':g;}
 function ageAt(birth,date){if(!/^\d{4}-\d{2}-\d{2}$/.test(birth||'')||!/^\d{4}-\d{2}-\d{2}$/.test(date||''))return null;const b=Date.parse(birth+'T00:00:00Z'),d=Date.parse(date+'T00:00:00Z');if(!Number.isFinite(b)||!Number.isFinite(d)||new Date(b).toISOString().slice(0,10)!==birth||new Date(d).toISOString().slice(0,10)!==date||b>d)return null;const age=Number(date.slice(0,4))-Number(birth.slice(0,4))-(date.slice(5)<birth.slice(5)?1:0);return age>=0&&age<=120?age:null;}
 function validateRule(rule){for(const key of ['min_age','max_age','threshold'])if(rule[key]===''||rule[key]===null||rule[key]===undefined||!Number.isFinite(Number(rule[key])))throw Error('Yaş aralığını ve başarı sınırını doldurun.');if(!Number.isInteger(Number(rule.min_age))||!Number.isInteger(Number(rule.max_age))||Number(rule.min_age)<0||Number(rule.max_age)>120||Number(rule.min_age)>Number(rule.max_age)||Number(rule.threshold)<0||!['min','max'].includes(rule.direction)||!String(rule.group_name||'').trim())throw Error('Yaş aralığı, grup adı ve başarı ölçütünü kontrol edin.');return {...rule,min_age:Number(rule.min_age),max_age:Number(rule.max_age),threshold:Number(rule.threshold)};}
 function resolve(test,person,key,rules=[]){
  const age=ageAt(person?.birth_date,test.test_date);
  if(age===null)return {eligible:false,reason:'Doğum tarihi eksik / geçersiz'};
  const gender=genderName(person?.gender);
  const applicable=r=>r.branch===key&&age>=Number(r.min_age)&&age<=Number(r.max_age)&&!r.kind&&(!r.gender||genderName(r.gender)===gender);
  const custom=rules.filter(applicable),matches=(custom.length?custom:baselineRules).filter(applicable);
  if(!matches.length)return {eligible:false,reason:!gender?'Cinsiyet bilgisi eksik':'Yaşa uygun ölçüt yok',age};
  const score=r=>(r.gender?1:0),best=Math.max(...matches.map(score)),chosen=matches.filter(r=>score(r)===best);
  if(chosen.length!==1)return {eligible:false,reason:'Ölçütler çakışıyor',age};
  return {eligible:true,age,rule:chosen[0]};
 }
 function evaluate(test,person,key,rules=[]){
  const result=resolve(test,person,key,rules),raw=test.measurements?.[key];
  if(raw===null||raw===undefined||raw==='')return {...result,eligible:false,reason:'Ölçüm bekleniyor'};
  if(!Number.isFinite(Number(raw))||Number(raw)<0)return {...result,eligible:false,reason:'Geçersiz ölçüm'};
  if(key==='throw_hits'&&(!Number.isInteger(Number(raw))||Number(raw)>2))return {...result,eligible:false,reason:'İsabet sayısı 0, 1 veya 2 olmalı'};
  if(!result.eligible)return result;
  const value=Number(raw),threshold=Number(result.rule.threshold),passed=result.rule.direction==='max'?value<=threshold:value>=threshold;
  return {...result,value,passed,difference:Number(Math.abs(value-threshold).toFixed(4))};
 }
 function parseTime(raw){if(raw===null||raw===undefined||String(raw).trim()==='')return null;let s=String(raw).trim();const seconds=s.match(/^(\d+)\s*(?:sn|saniye)$/i);if(seconds)return Number(seconds[1]);if(/^\d{1,2}$/.test(s))return Number(s);if(/^\d{3,6}$/.test(s))s=s.slice(0,-2)+':'+s.slice(-2);if(/^\d+:([0-5]\d)$/.test(s)){const [m,sec]=s.split(':').map(Number);return m*60+sec;}return null;}
 function formatTime(seconds){if(seconds===null||seconds===undefined||!Number.isFinite(Number(seconds)))return '';const whole=Math.round(Number(seconds));return Math.floor(whole/60)+':'+String(whole%60).padStart(2,'0');}
 function summarize(tests,people,branch,rules){const latest=new Map();for(const test of tests.filter(t=>t.state==='Tamamlandı')){const key=JSON.stringify([test.person_id,test.session_id||test.test_date,test.kind]);const old=latest.get(key);if(!old||test.test_date>old.test_date||test.test_date===old.test_date&&Number(test.id)>Number(old.id))latest.set(key,test);}const groups=new Map(),missing=[];for(const test of latest.values()){const person=people.find(p=>Number(p.id)===Number(test.person_id)),result=evaluate(test,person,branch,rules);if(!result.eligible){missing.push({test,...result});continue;}const groupKey=JSON.stringify([test.session_id||test.test_date,test.unit||person?.unit||'',test.kind,result.rule.group_name,result.rule.min_age,result.rule.max_age,result.rule.gender||'']);if(!groups.has(groupKey))groups.set(groupKey,{session:test.session_id||test.test_date,unit:test.unit||person?.unit||'',kind:test.kind,group:result.rule.group_name,min_age:result.rule.min_age,max_age:result.rule.max_age,gender:result.rule.gender||'',count:0,passed:0});const group=groups.get(groupKey);group.count++;if(result.passed)group.passed++;}return {groups:[...groups.values()].map(g=>({...g,failed:g.count-g.passed,percent:g.count?g.passed/g.count*100:null,failed_percent:g.count?(g.count-g.passed)/g.count*100:null})),missing};}
 function summarizePersonnel(tests,people,rules=[],options={}){
  const latest=new Map(),groups=new Map(),missing=[];
  for(const test of tests.filter(t=>t.state==='Tamamlandı')){const key=JSON.stringify([test.person_id,test.kind,options.bySession?test.session_id||test.test_date:'period']);const old=latest.get(key);if(!old||test.test_date>old.test_date||test.test_date===old.test_date&&Number(test.id)>Number(old.id))latest.set(key,test);}
  for(const test of latest.values()){
   const person=people.find(p=>Number(p.id)===Number(test.person_id)),age=ageAt(person?.birth_date,test.test_date),band=ageBands.find(([min,max])=>age!==null&&age>=min&&age<=max);
   if(!band){missing.push({test,reason:'Doğum tarihi eksik / geçersiz veya yaş bandı dışında'});continue;}
   const keys=options.branch?[options.branch]:Object.keys(test.measurements||{}),results=keys.map(key=>evaluate(test,person,key,rules)),eligible=results.filter(r=>r.eligible);
   const session=options.bySession?test.session_id||test.test_date:'Seçili tarih aralığı';const unit=test.unit||person?.unit||'',gender=person?.gender||'';const key=JSON.stringify([session,unit,test.kind,band[0],gender]);
   if(!groups.has(key))groups.set(key,{session,unit,kind:test.kind,group:band[0]===50?'50+':band.join('–'),min_age:band[0],max_age:band[1],gender,participants:0,count:0,passed:0,failed:0,excluded:0,partial:0});
   const g=groups.get(key);g.participants++;
   if(!eligible.length){g.excluded++;missing.push({test,reason:results.length?[...new Set(results.map(r=>r.reason))].join(', '):'Ölçüm bulunmuyor'});continue;}
   g.count++;if(eligible.every(r=>r.passed))g.passed++;else g.failed++;
   if(!options.branch&&(eligible.length<(test.selected_branches?.length||branchCatalog.filter(([key])=>resolve(test,person,key,rules).eligible).length)||eligible.length<results.length))g.partial++;
  }
  return {groups:[...groups.values()].sort((a,b)=>a.min_age-b.min_age||a.unit.localeCompare(b.unit,'tr')).map(g=>({...g,percent:g.count?g.passed/g.count*100:0,failed_percent:g.count?g.failed/g.count*100:0})),missing};
 }
 return {branchCatalog,standardRows,ageBands,summarizePersonnel,ageAt,validateRule,evaluate,summarize,baselineRules,resolve,parseTime,formatTime};
})();
