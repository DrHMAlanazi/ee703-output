// Independent trace and reference checks, scoped to step 3.
;(()=>{
'use strict'
let runID=0, evidence=null, chart=null, modelData=null, cursor=0, chosen=0, resize
const num=x=>Number.isFinite(x)?Number(x.toPrecision(6)):'—'
const b=x=>`<bdi>${esc(x)}</bdi>`
const pairs=obj=>Object.entries(obj).map(([key,v])=>b(`${key} = ${num(v)}`)).join(' · ')
const eventName=(row,c)=>row.time>=c.duration+c.warmup?'نهاية القياس':row.event
const tolerance=1e-4
const isEvent=c=>c.events.length>0
const isChain=c=>c.matrix.length>0
const modeOf=c=>isEvent(c)?'events':isChain(c)?'markov':'formula'

function clear(){
 runID++
 resize?.disconnect()
 evidence=chart=modelData=null
 cursor=chosen=0
}
window.checkEvidence=()=>evidence?structuredClone(evidence):null
window.checkReset=()=>{
 clear()
 const el=$('verifyPane')
 if(!el)return
 el.replaceChildren()
 if(!el.closest('[hidden]'))window.drawVerification()
}
window.drawVerification=()=>{
 const el=$('verifyPane')
 if(!el)return
 if(el.childElementCount&&evidence){drawChart();return}
 // Verification controls do not change the model or the optimization inputs.
 el.oninput=e=>e.stopPropagation()
 el.innerHTML='<button type="button" id="vvRun" class="primary">'+icon('play')+'تحقّق من النموذج</button><span role="status" id="vvStatus"></span><div id="vvOutput"></div>'
 $('vvRun').onclick=conduct
}
async function conduct(){
 const ticket=++runID
 const trigger=$('vvRun'),info=$('vvStatus'),out=$('vvOutput')
 trigger.disabled=true
 info.textContent='جارٍ فحص النموذج…'
 try{
  const c=studyInput()
  if(!Object.keys(c.metrics).length)throw Error('أضف مخرجًا بمعادلته في النمذجة كي تقارنه بمرجع. يمكنك متابعة التحسين مباشرة إذا كان لديك هدف فقط.')
  const missing=Object.keys(c.references||{}).filter(k=>!Object.hasOwn(c.metrics,k))
  if(missing.length)throw Error('أدخل اسم مخرج موجود للقيمة المرجعية. راجع '+missing.join('، '))
  // The single-path trace uses its own draws and must not be treated as a replication average.
  const sample=await postModel({...c,_experiment:true,scenarios:[{name:'الأساس',values:{}}]})
  if(ticket!==runID)return
  const preview=isEvent(c)?await postModel({...c,_preview:true}):null
  if(ticket!==runID)return
  const row=sample.rows[0], sol=row.solution
  const metrics=Object.entries(sol.intervals).map(([name,[mean,lo,hi]])=>{
   const analytic=sol.exact?.window?.metrics[name]??null
   const reference=c.references?.[name]??null
   return {name,mean,interval:sample.stochastic?[lo,hi]:null,analytic,reference,
     analyticError:analytic==null?null:Math.abs(mean-analytic),
     referenceError:reference==null?null:Math.abs(mean-reference)}
  })
  modelData=c
  evidence={mode:modeOf(c),decisions:Object.fromEntries(Object.entries(c.variables).map(([k,v])=>[k,v[0]])),
    seed:row.seed,runs:row.runs,confidence:sample.stochastic?sample.confidence:null,metrics,
    ...(preview?{trace:preview.trace,inputs:preview.inputs,traceSeed:c.seed,tolerance,manual:[]}: {})}
  if(preview)chart=preview.trace
  if(isChain(c)){
   const start=c.matrix.map((_,i)=>+(i===c.initial))
   chart=[{step:0,simulation:start,exact:start},...sol.trace]
  }
  const fixed=pairs(evidence.decisions)
  const intro=(fixed?'قيم الاختبار الثابتة '+fixed:'تجربة بقيم النموذج الحالية')+(sample.stochastic?' · '+b(row.runs)+' تكرار':'')
  info.textContent=''
  trigger.hidden=true
  out.innerHTML=`<p class="vvMeta">${intro}</p>`+
   (chart?.length?chartPanel(c):'')+
   (preview?manualPanel(c):'')+
   `<div class="vvCompare"><h3>${sample.stochastic?'كيف يقارن المتوسط بالمرجع؟':'كيف تقارن القيمة بالمرجع؟'}</h3>`+
   metrics.map(m=>comparison(m,c)).join('')+
   (sample.stochastic?`<small>كل فترة ثقة بمستوى ${b(num(sample.confidence*100)+'%')} تخص متوسط مخرج واحد. توافقها مع مرجع لا يثبت مطابقة النموذج للواقع.</small>`:'')+
   (metrics.some(m=>m.reference==null)?'<p class="vvMeta">يمكنك إدخال متوسط مرجعي من قياس خارجي أسفل الصفحة ثم إعادة الفحص.</p>':'')+'</div>'
  if(chart?.length)setupChart()
  if(preview)setupManual(c)
 }catch(err){
  if(ticket!==runID)return
  clear()
  info.textContent=''
  out.innerHTML=msg(err.message,true)
 }finally{trigger.disabled=false}
}

function comparison(m,c){
 const {name,mean,interval,analytic,reference}=m
 const refs=[]
 if(analytic!=null)refs.push(['الحل التحليلي',analytic,m.analyticError])
 if(reference!=null)refs.push(['المرجع المدخل',reference,m.referenceError])
 const lo=interval?.[0]??mean,hi=interval?.[1]??mean
 const points=[lo,hi,...refs.map(x=>x[1])]
 const min=Math.min(...points),max=Math.max(...points)
 const position=v=>max===min?50:5+90*(v-min)/(max-min)
 const tick=(v,cl)=>`<i class="${cl}" style="left:${position(v)}%"></i>`
 const baseline=interval?`متوسط المحاكاة ${b(num(mean))}`:`ناتج المعادلة ${b(num(mean))}`
 const compareRows=refs.map(([label,v,diff],i)=>{
  const outside=interval&&(v<lo||v>hi)
  const remark=interval?(outside?'خارج الفترة':'داخل الفترة'):''
  return `<p><i class="vvRef${i}"></i>${label} ${b(num(v))} · فرق مطلق ${b(num(diff))} <span${outside?' class="vvOutside"':''}>${remark}</span></p>`
 }).join('')
 return `<div class="vvMeasure"><h4>${b(name)}</h4>`+
  (!interval?`<code>${esc(c.metrics[name])}</code>`:'')+
  `<p><i class="vvDot"></i>${baseline}${interval?' · فترة الثقة '+b(`[${num(lo)}, ${num(hi)}]`):''}</p>`+
  (max>min?`<div class="vvAxis" dir="ltr" aria-hidden="true"><div style="left:${position(lo)}%;width:${position(hi)-position(lo)}%"></div>`+
   tick(mean,'vvDot')+refs.map(([,v],i)=>tick(v,'vvRef'+i)).join('')+
   `</div><div class="vvTicks" dir="ltr"><span>${num(min)}</span><span>${num(max)}</span></div>`:'')+
  compareRows+(!refs.length?'<small>لا يتوفر مرجع لهذا المخرج حتى الآن.</small>':'')+'</div>'
}

function chartPanel(c){
 const chain=isChain(c)
 const options=chain?c.matrix.map((_,i)=>'الحالة '+i):Object.keys(c.states)
 return `<div class="vvHeading"><h3>${chain?'احتمال الحالة عبر الخطوات':'مسار الحالة عبر الزمن'}</h3>`+
 (options.length>1?`<select aria-label="الحالة المعروضة" id="vvState">${options.map((s,i)=>`<option value="${i}">${esc(s)}</option>`).join('')}</select>`:b(options[0]))+'</div>'+
 `<p class="vvLegend"><i class="vvDot"></i>${chain?'المحاكاة <i class="vvRef0"></i> الحل التحليلي':'مسار واحد · الحالة قبل كل حدث'}</p>`+
 '<div id="vvCanvas" dir="ltr"></div>'+
 `<label class="vvScrub"><span id="vvReadout" aria-live="polite"></span><input id="vvRange" aria-label="${chain?'رقم الخطوة':'ترتيب الحدث'}" dir="ltr" type="range" min="0" max="${chart.length-1}" value="0" ${chart.length<2?'hidden':''}></label>`+
 (!chain?`<small>عرض لأول ${b(chart.length)} نقاط من مسار منفرد. يعبّر كل مقطع أفقي عن زمن بقاء الحالة على قيمتها.</small>`:'')
}
function setupChart(){
 cursor=isChain(modelData)?chart.length-1:0
 $('vvRange').value=cursor
 $('vvRange').oninput=e=>{cursor=+e.target.value;drawChart()}
 if($('vvState'))$('vvState').onchange=e=>{chosen=+e.target.value;drawChart()}
 if(typeof ResizeObserver!=='undefined'){
  resize?.disconnect()
  resize=new ResizeObserver(drawChart)
  resize.observe($('vvCanvas'))
 }
 drawChart()
}
function drawChart(){
 const canvas=$('vvCanvas')
 if(!canvas||!canvas.clientWidth||!chart?.length||!modelData)return
 const c=modelData,chain=isChain(c),key=Object.keys(c.states)[chosen]
 const times=chart.map(row=>chain?row.step:row.time)
 const values=chart.map(row=>chain?row.simulation[chosen]:row.before[key])
 const w=canvas.clientWidth,h=210,left=52,right=w-16,top=18,bottom=h-30
 const low=0,high=chain?1:Math.max(...values)||1,last=times.at(-1)||1
 const x=t=>left+t/last*(right-left),y=v=>bottom-(v-low)/(high-low)*(bottom-top)
 let art=''
 const tick=v=>Number(v.toPrecision(3))
 for(let i=0;i<=4;i++){
  const level=low+(high-low)*i/4
  art+=`<path class="vvGrid" d="M${left},${y(level)}H${right}"/><text text-anchor="end" x="${left-7}" y="${y(level)+4}">${chain?i*25+'%':tick(level)}</text>`
 }
 const count=w<430?2:4
 for(let i=0;i<=count;i++){
  const value=last*i/count
  art+=`<text text-anchor="${i===count?'end':'middle'}" x="${x(value)}" y="${bottom+21}">${tick(value)}</text>`
 }
 const path=chain?chart.map((row,i)=>(i?'L':'M')+x(row.step)+','+y(row.simulation[chosen])).join(''):
  'M'+left+','+y(values[0])+times.map((time,i)=>'V'+y(values[i])+'H'+x(time)).join('')
 art+=`<path class="vvArea" d="${path}V${bottom}H${left}Z"/><path class="vvLine" d="${path}"/>`
 if(chain)art+=`<path class="vvTheory" d="${chart.map((row,i)=>(i?'L':'M')+x(row.step)+','+y(row.exact[chosen])).join('')}"/>`
 const selected=chart[cursor],xx=x(times[cursor])
 art+=`<path class="vvCursor" d="M${xx},${top}V${bottom}"/><circle cx="${xx}" cy="${y(values[cursor])}" r="5"/>`
 canvas.innerHTML=`<svg role="img" aria-label="${chain?'مقارنة احتمال الحالة في المحاكاة مع الحل التحليلي':'قيمة الحالة قبل كل حدث'}" width="100%" height="${h}" viewBox="0 0 ${w} ${h}">${art}</svg>`
 const text=chain?`الخطوة ${b(selected.step)} · المحاكاة ${b(num(values[cursor]*100)+'%')} · التحليل ${b(num(selected.exact[chosen]*100)+'%')}`:
 `الزمن ${b(num(selected.time))} · ${b(eventName(selected,c))} · ${b(key+' = '+num(values[cursor]))}`
 $('vvReadout').innerHTML=text
 $('vvRange').setAttribute('aria-valuetext',$('vvReadout').textContent)
 canvas.onclick=e=>{
  const t=(e.clientX-canvas.getBoundingClientRect().left-left)*last/(right-left)
  cursor=times.reduce((best,v,i)=>Math.abs(v-t)<Math.abs(times[best]-t)?i:best,0)
  $('vvRange').value=cursor
  drawChart()
 }
}
function manualPanel(c){
 return `<details id="vvManual"><summary>تتبّع يدوي ومقارنة الأحداث</summary>
 <p>ابدأ بالزمن صفر. أضف أصغر مدة متبقية إلى زمن الخطوة السابقة. عند التساوي، اختر أول حدث في ترتيب القواعد. إذا وصلت إلى نهاية القياس عند ${b(num(c.warmup+c.duration))}، اختر نهاية القياس.</p>
 <small>المدد المتبقية أدناه مسحوبة للمسار المعروض. هامش المطابقة الزمني ${b(tolerance)} من وحدة الزمن.</small>
 <div id="vvRows"></div><div class="inline"><button id="vvAdd">＋ خطوة أخرى</button><button id="vvCheck" class="primary">قارن التتبّع</button></div>
 <p id="vvVerdict" role="status"></p></details>`
}
function setupManual(c){
 const rows=$('vvRows'),trace=evidence.trace
 const options=c.events.map((e,i)=>`<option value="${i}">${esc(e.name)}</option>`).join('')
 function invalidate(){
  evidence.manual=[]
  $('vvVerdict').textContent=''
  rows.querySelectorAll('output').forEach(el=>el.textContent='')
 }
 function addStep(){
  const i=rows.childElementCount,r=trace[i]
  if(!r)return
  invalidate()
  const clocks=r.clocks.map((v,j)=>b(c.events[j].name+' = '+(v==null?'—':Number(v.toPrecision(10))))).join(' · ')
  rows.insertAdjacentHTML('beforeend',`<div class="vvGuess"><strong>الخطوة ${i+1}</strong> · ${pairs(r.before)}
   <p>المدد المتبقية ${clocks}</p><div class="vvEntry"><label>الحدث المتوقع<select><option value="">اختر الحدث</option>${options}<option value="-1">نهاية القياس</option></select></label>
   <label>الزمن التراكمي<input dir="ltr" type="number" step="any" min="0"></label></div><output></output></div>`)
  $('vvAdd').hidden=rows.childElementCount===trace.length
 }
 rows.oninput=invalidate
 $('vvAdd').onclick=addStep
 $('vvCheck').onclick=()=>{
  const answers=Array.from(rows.children,(block,i)=>{
   const r=trace[i],event=block.querySelector('select').value,raw=block.querySelector('input').value
   const expectedTime=raw!==''&&Number.isFinite(+raw)&&+raw>=0?+raw:null
   const expectedEvent=event===''?null:event==='-1'?'end':c.events[+event].name
   const filled=expectedTime!==null&&expectedEvent!==null
   const match=filled?expectedEvent===r.event&&((event==='-1')===(r.time>=c.duration+c.warmup))&&Math.abs(expectedTime-r.time)<=tolerance:null
   const output=block.querySelector('output')
   output.textContent=match===null?'أكمل الحدث والزمن أولًا.':(match?'مطابق':'راجع حسابك')+' · '+eventName(r,c)+' @ '+Number(r.time.toPrecision(10))
   output.className=match?'vvOK':'vvOutside'
   return {expectedEvent,expectedTime,actualEvent:r.event,actualTime:r.time,match}
  })
  evidence.manual=answers
  const passed=answers.filter(x=>x.match===true).length
  const missing=answers.filter(x=>x.match===null).length
  $('vvVerdict').textContent=`تطابقت ${passed} من ${answers.length} خطوات مُضافة.`+(missing?` بقيت ${missing} خطوات غير مكتملة.`:'')
 }
 addStep()
}
})()

