'use strict'
// Stages 3–5 freeze decision inputs. The optimizer retains its own domains.
let studyData=null, designRows=[], checkValues={}, selection=0, studyMetric='', studySig=''
const trustedNumber=x=>Number.isFinite(x)
function initStudio(){
 const th=$('themeToggle')
 paths.moon='M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10z'
 paths.down='M5 9l7 7 7-7'
 paths.up='M5 15l7-7 7 7'
 const setTheme=t=>{
  document.documentElement.dataset.theme=t
  th.title=t==='dark'?'الوضع الفاتح':'الوضع الداكن'
  th.setAttribute('aria-label',th.title)
  th.innerHTML=icon(t==='dark'?'sun':'moon',22)
 }
 setTheme(document.documentElement.dataset.theme==='light'?'light':'dark')
 th.onclick=()=>{setTheme(document.documentElement.dataset.theme==='dark'?'light':'dark')
  try{localStorage.setItem('ee703.theme',document.documentElement.dataset.theme)}catch{}}
 $('pageMove').onclick=()=>{
  const d=document.scrollingElement||document.documentElement
  const down=d.scrollHeight-window.innerHeight-window.scrollY>8
  window.scrollTo({top:down?Math.min(d.scrollHeight,window.scrollY+window.innerHeight*.8):0,
   behavior:window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
 }
 window.addEventListener('scroll',placeMove,{passive:true})
 window.addEventListener('resize',placeMove)
 if(window.ResizeObserver)new ResizeObserver(placeMove).observe(document.body)
 placeMove()
}
function placeMove(){
 const b=$('pageMove'),d=document.scrollingElement||document.documentElement
 b.hidden=d.scrollHeight<=window.innerHeight+12
 const down=d.scrollHeight-window.innerHeight-window.scrollY>8
 if(b.dataset.direction===(down?'down':'up'))return
 b.dataset.direction=down?'down':'up'
 b.title=down?'نزول في الصفحة':'العودة للأعلى'
 b.setAttribute('aria-label',b.title)
 b.innerHTML=icon(b.dataset.direction,20)
}
function demo(){if(cases.length){begin(1);run()}}
function setBusy(state,message=''){
 running=state
 for(const k of ['run','resume','next'])$(k).disabled=state
 $('workspace').setAttribute('aria-busy',String(state))
 if(state){
  $('status').innerHTML='<div class="wait">'+esc(message)+'</div>'
  window.scrollTo(0,0)
 }else if($('status').querySelector('.wait'))$('status').replaceChildren()
}
async function postModel(c){
 const response=await fetch('/solve',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(c)})
 const r=await response.json()
 if(!response.ok||r.error){
  const s=String(r.error||'')
  if(s.includes('outside bounds'))throw Error('قيمة سيناريو خارج حدود القرار. راجع '+s.split(':').at(-1))
  if(s.includes('decision type'))throw Error('أدخل عددًا صحيحًا لمتغير القرار المحدد كصحيح.')
  if(s.includes('performance measure'))throw Error('أضف معادلة المخرج في مرحلة النمذجة.')
  if(s.includes('duration and warm'))throw Error('مدة القياس موجبة والتهيئة لا تقل عن الصفر.')
  throw Error(translateError(s))
 }
 return r
}
function clearStudy(scope){
 studyData=null
 $('analysisPane').replaceChildren()
 if(scope!=='design')checkReset()
}
function initStudy(c){
 const x=c.study||{}
 checkValues=Object.create(null)
 for(const [k,v] of Object.entries(x.checkValues||{}))if(trustedNumber(v))checkValues[k]=v
 designRows=Array.isArray(x.scenarios)?x.scenarios.slice(0,6).map(s=>({name:String(s.name||''),values:Object.fromEntries(Object.entries(s.values||{}).filter(([,v])=>trustedNumber(v))),...Object.fromEntries(['duration','warmup','steps'].filter(k=>trustedNumber(s[k])).map(k=>[k,s[k]]))})):[]
 studySig='';selection=0;studyMetric=''
}
function saveStudy(){return {checkValues,scenarios:designRows}}
function missingNames(c){
 const known=new Set(['min','max','abs','sqrt','exp','log','sin','cos','where','state',...Object.keys(c.constants),...Object.keys(c.random),...Object.keys(c.states),...Object.keys(c.variables)])
 const code=[...Object.values(c.metrics),...c.matrix.flat(),...c.events.flatMap(e=>[e.value,e.enabled,...Object.values(e.set)])].join(' ')
 return [...new Set(code.match(/\b[A-Za-z][A-Za-z0-9_]*\b/g)||[])].filter(k=>!known.has(k))
}
function testVariables(c){
 const free=missingNames(c)
 return [...Object.keys(c.variables),...free]
}
function showTestInputs(){
 const c=read(false),names=testVariables(c)
 const el=$('testInputs')
 el.replaceChildren()
 if(!names.length)return
 el.innerHTML='<h3>قيم الاختبار</h3><p>ثبّت هذه القيم للتحقق فقط. يمكنك تغييرها في التجارب وتحديد نطاقها في التحسين.</p><div class="grid"></div>'
 names.forEach(k=>{
  const d=c.variables[k]
  const l=document.createElement('label')
  l.innerHTML='<bdi>'+esc(k)+'</bdi> '+(d?' · <bdi>['+fmt(d[0])+', '+fmt(d[1])+']</bdi>':' · رمز في المعادلة')+'<input type="number" dir="ltr" step="any">'
  const n=l.querySelector('input')
  n.value=checkValues[k]??d?.[0]??1
  n.oninput=()=>{checkValues[k]=n.value===''?null:+n.value;dirty('check')}
  el.querySelector('.grid').append(l)
 })
}
function studyInput(test=true){
 const c=read(false)
 for(const k of testVariables(c)){
  if(checkValues[k]===null)throw Error('أكمل قيمة الاختبار للمتغيّر '+k)
  const spec=c.variables[k]
  const v=checkValues[k]??spec?.[0]??1
  if(test&&spec&&(v<spec[0]||v>spec[1]||(spec[2]==='int'&&!Number.isInteger(v))))throw Error('راجع قيمة الاختبار ونطاق المتغيّر '+k)
  if(test)c.variables[k]=[v,v,spec?.[2]||'real']
  else if(!spec)c.variables[k]=[-1e100,1e100,'real']
 }
 return c
}
function designFields(c){
 const defs=[]
 for(const [k,d] of Object.entries(c.variables)){
  const val=checkValues[k]??(d[0]===-1e100?1:d[0])
  defs.push({k,low:d[0],hi:d[1],type:d[2],v:val})
 }
 for(const [k,v] of Object.entries(c.constants))defs.push({k,v})
 if(mode==='events')defs.push({k:'duration',t:'مدة القياس',v:c.duration},{k:'warmup',t:'التهيئة',v:c.warmup})
 if(mode==='markov')defs.push({k:'steps',t:'عدد الخطوات',v:c.steps})
 return defs
}
function getSetting(row,f){return f.t?(row[f.k]??f.v):(row.values[f.k]??f.v)}
function putSetting(row,f,v){if(f.t)row[f.k]=v;else row.values[f.k]=v}
function studyPlan(c){
 const fs=designFields(c),sig=JSON.stringify(fs)
 if(studySig&&sig!==studySig)designRows=[]
 studySig=sig
 if(designRows.length){
  for(const row of designRows)for(const k in row.values)if(!fs.some(f=>!f.t&&f.k===k))delete row.values[k]
  return fs
 }
 const base={name:'الأساس',values:{}}
 for(const f of fs)if(f.type)putSetting(base,f,f.v)
 let alt=structuredClone(base);alt.name='البديل ١'
 const factor=fs.find(f=>f.type&&f.low!==f.hi)||fs.find(f=>!f.type)
 if(kind===5&&c.variables.x&&c.variables.y&&c.constants.demand===100&&c.variables.x[1]===100&&c.variables.y[1]===100){
  base.values={x:50,y:50};alt.values={x:60,y:40}
 }else if(factor){
  const f=factor
  let v=f.type?(f.type==='int'?f.v+1:f.v+(f.hi===1e100?1:(f.hi-f.low)/2)):f.v*1.25||1
  if(v>f.hi)v=f.low
  if(f.t&&f.k==='steps')v=Math.max(1,Math.floor(f.v/2))
  if(f.t&&f.k==='duration')v=f.v*2
  putSetting(alt,f,+v.toPrecision(10))
 }
 designRows=factor?[base,alt]:[base]
 return fs
}
function showDesign(){
 const c=studyInput(false),fs=studyPlan(c),el=$('scenarioEditor')
 if(!Object.keys(c.metrics).length){el.innerHTML=msg('أضف مخرجًا للمقارنة أو انتقل مباشرة إلى التحسين.',true);return}
 const describe=(s,i)=>{
  const changed=fs.filter(f=>i?getSetting(s,f)!==getSetting(designRows[0],f):f.type||designRows.slice(1).some(r=>getSetting(r,f)!==getSetting(s,f)))
  return changed.length?changed.map(f=>esc(f.t||f.k)+' = '+esc(fmt(getSetting(s,f)))).join(' · '):(i?'نفس قيم الأساس':'قيم النموذج')
 }
 el.innerHTML='<div class="scenarioList">'+designRows.map((s,i)=>'<details class="scenario" '+(i===1||designRows.length===1?'open':'')+'><summary><span class="caseindex">'+(i?i:'●')+'</span><strong>'+esc(s.name)+'</strong><span dir="auto">'+describe(s,i)+'</span></summary><div class="scFields"></div></details>').join('')+'</div>'+
 '<div class="inline"><button class="link" id="newScenario" '+(designRows.length>=6?'disabled':'')+'>＋ إضافة بديل</button><button class="plain" id="resetDesign">إعادة المقترح</button></div><p class="designNote">التجربة تقيس المخرجات عند القيم المحددة. يجري فحص قيود التحسين في المرحلة السادسة.</p>'
 const summaries=()=>el.querySelectorAll('.scenario summary').forEach((e,i)=>{
  e.querySelector('strong').textContent=designRows[i].name
  e.querySelector('span:last-child').innerHTML=describe(designRows[i],i)
 })
 el.querySelectorAll('.scFields').forEach((box,i)=>{
  const r=designRows[i]
  box.innerHTML='<label>اسم '+(i?'البديل':'الحالة الأساسية')+'<input maxlength="65" value="'+esc(r.name)+'"></label><div class="grid"></div>'
  box.querySelector('input').oninput=e=>{r.name=e.target.value;dirty('design');summaries()}
  const extra=document.createElement('details')
  extra.innerHTML='<summary>بقية المعاملات وإعدادات الزمن</summary><div class="grid"></div>'
  const main=box.querySelector('.grid')
  fs.forEach(f=>{
   const label=document.createElement('label')
   const bound=f.type&&f.hi!==1e100?' <bdi>['+fmt(f.low)+', '+fmt(f.hi)+']</bdi>':''
   label.innerHTML='<bdi>'+esc(f.t||f.k)+'</bdi>'+bound+'<input dir="ltr" type="number" step="'+(f.type==='int'?'1':'any')+'">'
   const n=label.querySelector('input')
   n.value=getSetting(r,f)
   n.oninput=()=>{putSetting(r,f,n.value===''?null:+n.value);dirty('design');summaries()}
   const highlighted=f.type||fs.length<=2||designRows.slice(1).some(r=>getSetting(r,f)!==getSetting(designRows[0],f))
   if(highlighted)main.append(label)
   else extra.querySelector('.grid').append(label)
  })
  if(extra.querySelector('input'))box.append(extra)
  if(i){
   const del=document.createElement('button');del.className='plain remove';del.textContent='حذف هذا البديل'
   del.onclick=()=>{designRows.splice(i,1);dirty('design');showDesign()}
   box.append(del)
  }
 })
 $('newScenario').onclick=()=>{
  let i=designRows.length
  while(designRows.some(s=>s.name==='بديل '+i))i++
  const row=structuredClone(designRows[0]);row.name='بديل '+i;designRows.push(row)
  dirty('design');showDesign()
  const all=el.querySelectorAll('.scenario');all.forEach((e,i)=>e.open=i===all.length-1);all[all.length-1].querySelector('input').focus()
 }
 $('resetDesign').onclick=()=>{designRows=[];dirty('design');showDesign()}
}
async function runStudy(){
 if(running)return
 const v=version
 try{
  const c=studyInput(false)
  studyPlan(c)
  if(designRows.some(s=>!s.name.trim()||[...Object.values(s.values),...['duration','warmup','steps'].filter(k=>k in s).map(k=>s[k])].some(x=>!Number.isFinite(x))))throw Error('أكمل اسم كل سيناريو وقيمه.')
  if(new Set(designRows.map(r=>r.name.trim())).size<designRows.length)throw Error('استخدم اسمًا مختلفًا لكل بديل.')
  setBusy(true,'جارٍ تشغيل السيناريوهات وحساب الفروق…')
  const out=await postModel({...c,_experiment:true,scenarios:designRows})
  if(v!==version||current!=='design'||$('workspace').hidden)return
  out.modelInputs={variables:c.variables,constants:c.constants,states:c.states}
  studyData=out;selection=out.rows.length>1?1:0;studyMetric=Object.keys(c.metrics)[0]
  go('analysis')
 }catch(e){if(v===version)fail(e)}finally{setBusy(false)}
}
function showAnalysis(){
 if(!studyData){$('analysisPane').innerHTML=msg('شغّل التجارب أولًا.');return}
 paintStudy($('analysisPane'),false)
}
function finishStudy(){
 if(!studyData)return go('design')
 model=studyInput(false);result={studyOnly:true}
 $('report').innerHTML='<div id="finalStudy"></div>'+evidenceHTML()+section('تفاصيل النموذج والافتراضات',pre(read(false)))
 paintStudy($('finalStudy'),true)
 go('results')
}
function evidenceHTML(){
 const e=checkEvidence()
 const entries=e?.manual?.filter(v=>v.expectedEvent||v.expectedTime!=null)||[]
 return (studyData?section('إعدادات السيناريوهات',table(['الاسم','القيم','البذرة','عدد التكرارات'],studyData.rows.map(x=>[x.name,x.values,x.seed,x.runs]))):'')+
 (e?section('التحقق من النموذج',table(['المخرج','المتوسط','التحليلي','المرجع'],e.metrics.map(m=>[m.name,m.mean,m.analytic,m.reference]))+
 (entries.length?table(['التوقع','الزمن المتوقع','الحدث','الزمن','تطابق'],entries.map(v=>[v.expectedEvent,v.expectedTime,v.actualEvent,v.actualTime,v.match])):'')+'<p>'+esc($('manual').value)+'</p>'):'')
}
