
'use strict'
// SVG uses real coordinates, pointwise confidence intervals and a single cursor.
// Screen and print share the same chart data. No values are sent to a chart vendor.
const chartTones=['series-one','series-two','amber','bad']
const metricText=(k)=>({availability:'التوافر',queue:'طول الطابور',risk:'احتمال العجز',margin:'هامش القدرة',acceptance:'الوقت دون امتلاء',uptime:'احتمال التشغيل',cost:'التكلفة',charge_min:'زمن الشحن (دقيقة)',adapter_w:'قدرة الشاحن (واط)',initial_v:'الجهد الابتدائي (فولت)'})[k]||k
const ratioKey=(k)=>['availability','risk','acceptance','uptime'].includes(k)
function shortNum(v,ratio=false){
 if(!Number.isFinite(v))return '—'
 let n=ratio?v*100:v
 return (Math.abs(n)>99999||Math.abs(n)>0&&Math.abs(n)<.001?n.toExponential(2):String(Number(n.toFixed(ratio?2:3))))+(ratio?'%':'')
}
function tipVal(v,ratio=false){return '<bdi>'+shortNum(v,ratio)+'</bdi>'}
function varsText(d){return Object.entries(d||{}).map(([k,v])=>`<bdi>${esc(k)} = ${shortNum(v)}</bdi>`).join(' ، ')}
function optionsFor(names,labels,selected){
 return names.map((k,i)=>`<option value="${esc(k)}"${String(k)===String(selected)?' selected':''}>${esc(labels[i])}</option>`).join('')
}
function chartPane(parent,config){
 const {title,note='',series,xLabel='',labels,reference,ratio=false,band=false,log=false,scatter=false,pick=null}=config
 if(!series.length||!series[0].points.length)return
 const box=document.createElement('figure')
 box.className='diagram'
 const color=i=>'var(--'+chartTones[i%4]+')'
 box.innerHTML=`<div class="figtitle"><h3>${esc(title)}</h3><div class="legend">${series.map((s,i)=>`<span><i style="--tone:${color(i)}"></i>${esc(s.name)}</span>`).join('')}${reference!=null?`<span><i class="dashed"></i>${esc(config.refName||'الحد')} ${tipVal(reference,ratio)}</span>`:''}</div></div><div class="surface"></div><div class="axisTitle">${esc(xLabel)}</div><div class="readout" aria-live="polite"></div><figcaption>${esc(note)}</figcaption>`
 parent.append(box)
 const surface=box.querySelector('.surface'), readout=box.querySelector('.readout')
 const series0=series[0].points, count=series0.length
 let active=Math.max(0,Math.min(count-1,pick??count-1)),redrawWidth=0
 function paint(){
  const W=Math.max(236,Math.floor(surface.getBoundingClientRect().width||Math.min(877,window.innerWidth*.85-36)))
  if(redrawWidth===W)return
  redrawWidth=W
  const mobile=W<500,H=mobile?225:266
  const vals=series.flatMap(s=>s.points.flatMap(p=>[p.y,p.lo,p.hi])).filter(Number.isFinite)
  if(reference!=null)vals.push(reference)
  let min=Math.min(...vals),max=Math.max(...vals),pad=(max-min)*.16||Math.abs(max)*.08||1
  if(!vals.length)return
  min-=pad;max+=pad
  const stride=(max-min)/4, decade=10**Math.floor(Math.log10(stride))
  const tick=([1,1.25,1.5,2,2.5,3,4,5,6,8,10].find(n=>n*decade>=stride*.8)||10)*decade
  let yy=[]
  for(let i=0,start=Math.ceil(min/tick);i<8&&(start+i)*tick<=max;i++)yy.push((start+i)*tick)
  if(yy.length<2)yy=[min,max]
  const axisFont=parseFloat(getComputedStyle(surface).getPropertyValue('--axis-size'))||12
  const left=Math.max(...yy.map(v=>shortNum(v,ratio).length))*axisFont*.59+16, top=18,right=W-22,bottom=H-32
  const domain=series0.map(p=>log?Math.log(p.x):p.x)
  const lower=Math.min(...domain),upper=Math.max(...domain)
  const padX=scatter&&count<8?(right-left)/Math.max(4,count*2):0
  const x=i=>upper===lower?(left+right)/2:left+padX+(right-left-2*padX)*(domain[i]-lower)/(upper-lower)
  const y=v=>bottom-(bottom-top)*(v-min)/(max-min)
  const path=(pts,key='y')=>pts.map((p,i)=>`${x(i)},${y(p[key])}`).join(' ')
  const line=(x1,y1,x2,y2,extra='')=>`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" ${extra}/>`
  const xstr=i=>labels?.[i]??shortNum(series0[i].x)
  let drawing=yy.map(v=>line(left,y(v),right,y(v),'stroke="var(--line)"')+`<text x="${left-11}" y="${y(v)+4}" text-anchor="end">${shortNum(v,ratio)}</text>`).join('')
  let last=-Infinity
  for(let i=0;i<count;i++){
   const label=String(xstr(i)),gap=Math.max(mobile?42:50,label.length*axisFont*.61+14)
   if(i>0&&i<count-1&&(x(i)-last<gap||right-x(i)<gap))continue
   last=x(i)
   drawing+=`<text x="${x(i)}" y="${H-7}" text-anchor="${i===count-1&&label.length>4?'end':'middle'}">${esc(label)}</text>`
  }
  if(reference!=null)drawing+=line(left,y(reference),right,y(reference),'stroke="var(--amber)" stroke-width="1.8" stroke-dasharray="6 5"')
  series.forEach((s,j)=>{
   const c=color(j),pts=s.points
   if(band&&pts.length>1&&pts.every(p=>Number.isFinite(p.lo)&&Number.isFinite(p.hi)))drawing+=`<polygon points="${path(pts,'hi')} ${path(pts,'lo').split(' ').reverse().join(' ')}" fill="${c}" fill-opacity=".145"/>`
   if(!scatter&&!s.dots&&count>1)drawing+=`<polyline points="${path(pts)}" stroke="${c}" stroke-linejoin="round" stroke-linecap="round" stroke-width="${j?2.2:2.9}" fill="none" ${j?'stroke-dasharray="7 4"':''}/>`
   pts.forEach((p,i)=>{
    const X=x(i),Y=y(p.y)
    if(!band&&p.hi!=null&&p.hi!==p.lo)drawing+=`<path stroke="${c}" stroke-width="2" d="M${X} ${y(p.lo)}V${y(p.hi)}m-6 0h12M${X-6} ${y(p.lo)}h12"/>`
    if(p.selected)drawing+=`<circle cx="${X}" cy="${Y}" r="11" fill="none" stroke="${c}" stroke-width="1.7"/>`
    const r=p.selected?6:count>28?2.8:4.6
    if(count<48||p.selected||scatter||i===count-1||i===0)drawing+=`<circle cx="${X}" cy="${Y}" r="${r}" fill="${p.ok===false?'var(--paper)':c}" stroke="${p.ok===false?'var(--bad)':'var(--paper)'}" stroke-width="1.8"/>`
   })
  })
  surface.innerHTML=`<svg viewBox="0 0 ${W} ${H}" dir="ltr" aria-label="${esc(title)}" role="img">${drawing}<g class="pointer"></g></svg>`
  const svg=surface.firstChild
  const show=i=>{
   active=i
   const v=series0[i]
   const str=series.map((s,j)=>{
    const p=s.points[i]
    return `<span style="color:${color(j)}">${esc(s.name)} ${tipVal(p.y,ratio)}${p.lo==null?'':` <bdi>[${shortNum(p.lo,ratio)}, ${shortNum(p.hi,ratio)}]</bdi>`}</span>`
   }).join(' ')
   readout.innerHTML=`<strong dir="auto">${esc(v.label??xstr(i))}</strong> ${str}${v.ok==null?'':`<span class="${v.ok?'good':'caution'}">${v.selected?'القرار المختار':v.ok?'مستوفٍ':'غير مستوفٍ'}</span>`}`
   svg.querySelector('.pointer').innerHTML=line(x(i),top,x(i),bottom,'stroke="var(--muted)" stroke-dasharray="3 5" opacity=".65"')+
    series.map((s,j)=>`<circle cx="${x(i)}" cy="${y(s.points[i].y)}" r="7" stroke="${color(j)}" fill="var(--paper)" stroke-width="2.5"/>`).join('')
   if(count>1){surface.setAttribute('aria-valuenow',String(i+1));surface.setAttribute('aria-valuetext',readout.textContent)}
  }
  if(count>1){
   surface.tabIndex=0
   surface.setAttribute('role','slider')
   surface.setAttribute('aria-label',title+'، استخدم سهمي اليمين واليسار لاستعراض النقاط')
   surface.setAttribute('aria-valuemin','1');surface.setAttribute('aria-valuemax',String(count))
   const pointAt=e=>{
    const r=svg.getBoundingClientRect(),pos=(e.clientX-r.left)*W/r.width
    let i=0
    for(let j=1;j<count;j++)if(Math.abs(x(j)-pos)<Math.abs(x(i)-pos))i=j
    if(i!==active)show(i)
   }
   surface.onpointermove=e=>{if(e.pointerType==='mouse')pointAt(e)}
   surface.onclick=pointAt
   surface.onkeydown=e=>{
    const p={ArrowRight:active+1,ArrowLeft:active-1,Home:0,End:count-1}[e.key]
    if(p!=null){e.preventDefault();show(Math.min(count-1,Math.max(p,0)))}
   }
  }
  show(active)
 }
 paint()
 if(window.ResizeObserver){
  const watch=new ResizeObserver(()=>{if(!box.isConnected)watch.disconnect();else if(surface.clientWidth>0)paint()})
  watch.observe(surface)
 }
}
function metricSwitcher(parent,list,k,callback){
 if(list.length<2)return
 const l=document.createElement('label')
 l.className='switchMetric'
 l.innerHTML='المخرج<select>'+optionsFor(list,list.map(metricText),k)+'</select>'
 l.querySelector('select').onchange=e=>callback(e.target.value)
 parent.append(l)
}
function uncertainty(parent,f,k,c){
 if(!f.convergence?.length)return
 const q=f.exact?.window?.metrics?.[k]
 const p=f.convergence.map(a=>({x:a.n,y:a.values[k][0],lo:a.values[k][1],hi:a.values[k][2],label:a.n+' تكرار'}))
 chartPane(parent,{title:'هل استقرّ التقدير؟',series:[{name:metricText(k),points:p}],ratio:ratioKey(k),reference:q,refName:'المرجع التحليلي',band:true,log:true,xLabel:'عدد التكرارات على مقياس لوغاريتمي',note:`التظليل يبيّن فترة الثقة ${shortNum(c.confidence,true)} عند كل نقطة. التقديرات المتتابعة تستخدم أجزاءً متزايدة من نفس العينة.`})
}
function paintStudy(parent,report){
 const {rows,confidence,stochastic}=studyData
 const names=Object.keys(rows[0].solution.intervals),k=names.includes(studyMetric)?studyMetric:names[0],ratio=ratioKey(k)
 const selected=rows[selection]||rows[0],diff=selected.differences[k],delta=diff[0]
 const relative=ratio?Number((Math.abs(delta)*100).toFixed(2))+' نقطة مئوية':shortNum(Math.abs(delta))
 const head=!stochastic?(delta===0?'لم تتغيّر القيمة':`${esc(metricText(k))} ${delta>0?'أعلى':'أقل'} بمقدار ${relative}`):delta===0?'لم يتغيّر المتوسط':`متوسط ${esc(metricText(k))} ${delta>0?'أعلى':'أقل'} بمقدار ${relative}`
 parent.innerHTML=`<div class="chartTools"></div><h2 class="verdict">${rows.length===1?'نتيجة الحالة الأساسية':head}</h2><p>${rows.length>1?esc(selected.name)+' مقارنةً بـ'+esc(rows[0].name):esc(metricText(k))}${stochastic&&rows.length>1?' · '+(diff[1]<=0&&diff[2]>=0?'فترة الثقة للفرق تشمل الصفر. يصعب حسم اتجاه الأثر.':'فترة الثقة للفرق لا تشمل الصفر.') :''}</p>`
 const tools=parent.firstElementChild
 metricSwitcher(tools,names,k,m=>{studyMetric=m;paintStudy(parent,report)})
 if(rows.length>1){
  const lbl=document.createElement('label')
  lbl.className='switchMetric'
  lbl.innerHTML='مقارنة الأساس مع<select>'+optionsFor(rows.slice(1).map((r,i)=>i+1),rows.slice(1).map(r=>r.name),selection)+'</select>'
  lbl.querySelector('select').onchange=e=>{selection=+e.target.value;paintStudy(parent,report)}
  tools.append(lbl)
 }
 const namesX=rows.map((r,i)=>i?'B'+i:'A')
 const points=rows.map((r,i)=>{
  const [y,lo,hi]=r.solution.intervals[k]
  return {x:i,y,lo:stochastic?lo:null,hi:stochastic?hi:null,label:r.name,selected:r===selected}
 })
 const ser=[{name:stochastic?'متوسط العينة':'القيمة المحسوبة',points}]
 if(rows.every(r=>r.solution.exact?.window?.metrics[k]!=null))ser.push({name:'التحليلي',points:rows.map((r,i)=>({x:i,y:r.solution.exact.window.metrics[k]}))})
 const xLabel=rows.map((r,i)=>namesX[i]+' · '+r.name).join('    /    ')
 chartPane(parent,{title:metricText(k)+' حسب السيناريو',series:ser,ratio,scatter:true,labels:namesX,pick:selection,xLabel,note:stochastic?`الخط الرأسي يمثّل فترة ثقة ${shortNum(confidence,true)} للمتوسط. اختر نقطة لعرض قيمتها.`:'القيم حتمية عند هذه المدخلات.'})
 if(rows.length>1){
  chartPane(parent,{title:'الفرق عن الحالة الأساسية',reference:0,refName:'لا تغيّر',series:[{name:ratio?'نقطة مئوية':'الفرق بوحدة المخرج',points:rows.slice(1).map((r,i)=>{
   const [y,lo,hi]=r.differences[k].map(v=>ratio?v*100:v)
   return {x:i+1,y,lo:stochastic?lo:null,hi:stochastic?hi:null,label:r.name,selected:r===selected}
  })}],scatter:true,labels:namesX.slice(1),pick:selection-1,xLabel:'البديل مطروحًا منه الأساس',note:stochastic?'فترة ثقة مستقلة لكل مقارنة بطريقة ويلش. لا تشمل تصحيحًا لتعدد المقارنات.':'الإشارة السالبة تعني أن قيمة البديل أقل من الأساس.'})
 }
 uncertainty(parent,selected.solution,k,studyData)
 parent.insertAdjacentHTML('beforeend',reference(stochastic?'القيم وفترات الثقة':'قيم السيناريوهات',table(['السيناريو',stochastic?'المتوسط':'القيمة',...(stochastic?['الأدنى','الأعلى']:[]),'الفرق',...(stochastic?['أدنى فرق','أعلى فرق']:[])],rows.map(r=>[r.name,...r.solution.intervals[k].slice(0,stochastic?3:1),...r.differences[k].slice(0,stochastic?3:1)]))))
 if(!report)parent.insertAdjacentHTML('beforeend','<div class="inline studyEnd"><button onclick="go(\'design\')">تعديل التجربة</button><button class="link" onclick="finishStudy()">عرض التقرير دون تحسين</button></div>')
}
function paintResults(c,r,key){
 const el=$('visualReport'),f=r.solution,keys=Object.keys(f.metrics)
 const k=key||(keys.includes(c.objective2)?c.objective2:keys[0]),ratio=ratioKey(k)
 const xs=Object.keys(f.x),decision=varsText(f.x),certain=r.certified
 const names={k:'عدد الفنيين',panels:'عدد الألواح',capacity:'سعة المنفذ'}
 const single=xs.length===1,axis=xs[0]
 const phone=kind===PHONE_EXAMPLE&&single&&axis==='profile'&&['adapter_w','initial_v','charge_min'].every(m=>Number.isFinite(f.metrics[m]))
 const axisName=phone?'قدرة الشاحن (واط)':(kind&&single&&names[axis])||axis
 const main=phone?en(activePhone.name)+' · '+en(shortNum(f.metrics.adapter_w)+' W / '+shortNum(f.metrics.initial_v)+' V')+' · '+tipVal(f.metrics.charge_min)+' دقيقة'
   :single&&kind&&names[axis]?`${names[axis]} المقترح <bdi>${shortNum(f.x[axis])}</bdi>`:decision
 const title=!r.feasible?'لم نجد قرارًا يستوفي القيود':xs.length?main:`${esc(metricText(k||c.objective))} ${tipVal(f.metrics[k]??f.objective,ratio)}`
 const advice=!r.feasible?'القيم المعروضة للتشخيص. راجع القيود ونطاق المتغيّرات.':!xs.length?'تقييم مباشر للمدخلات المحددة.':!r.converged?'توقف البحث قبل تأكيد التقارب.':certain?'استوفى القرار القيود ضمن النطاق المحدد.':'مرشّح استوفى الاختبارات، وقد يوجد حل أفضل.'
 el.innerHTML=`<div class="verdictRow"><div><h2 class="verdict">${title}</h2><p>${advice}</p></div><div class="chartTools"></div></div>`
 metricSwitcher(el.querySelector('.chartTools'),keys,k,m=>paintResults(c,r,m))
 const rows=[...r.candidates]
 if(single)rows.sort((a,b)=>a.x[axis]-b.x[axis])
 const target=c.objective2&&k===c.objective2?c.threshold:null
 const windowValue=a=>a.exact?.window?.metrics?.[k]??a.metrics[k]??a.objective
 const byDecision=single&&rows.length>1
 if(byDecision){
  const points=rows.map(a=>({x:a.x[axis],y:windowValue(a),selected:r.feasible&&a.x[axis]===f.x[axis],ok:a.feasible,label:phone?shortNum(a.metrics.adapter_w)+' W · '+shortNum(a.metrics.initial_v)+' V':axisName+' = '+shortNum(a.x[axis])}))
  const ser=[{name:f.exact?'فترة القياس':r.seed?'عينة البحث':'القيمة',points}]
  const steady=rows.every(a=>a.exact?.steady?.metrics[k]!=null)
  if(steady)ser.push({name:'التشغيل المستمر',points:rows.map(a=>({x:a.x[axis],y:a.exact.steady.metrics[k]}))})
  chartPane(el,{title:`${metricText(k||c.objective)} حسب ${axisName}`,series:ser,labels:phone?rows.map(a=>shortNum(a.metrics.adapter_w)):undefined,pick:Math.max(0,points.findIndex(p=>p.selected)),reference:target,ratio,scatter:rows.length>18,xLabel:axisName,note:'حدّد نقطة لمقارنة القيم. الحلقة تشير للقرار المختار، والدائرة المفرغة لبديل يخالف قيدًا في فترة القياس.'})
  if(steady&&r.steady&&Object.keys(r.steady).length&&r.feasible&&r.steady[axis]!==f.x[axis]){
   el.insertAdjacentHTML('beforeend',`<p class="takeaway">عند التشغيل المستمر يتغير القرار إلى ${varsText(r.steady)} بين البدائل المفحوصة. راجع أثر الحالة الابتدائية قبل التعميم.</p>`)
  }
 }
 if(!single&&xs.length&&rows.length>1){
  const history=r.history.filter(z=>z.best!==null)
  if(history.length>1)chartPane(el,{title:'تطوّر أفضل هدف مستوفٍ للقيود',series:[{name:c.label1||c.objective,points:history.map(z=>({x:z.index,y:z.best}))}],xLabel:'ترتيب تقييم البدائل',note:'الأجزاء الأفقية تعني أن البحث لم يجد تحسّنًا في هذه الفترة.'})
 }
 if(xs.length&&!byDecision){
  const bounds=xs.map((name,i)=>{const [a,b]=c.variables[name];return {x:i,y:a===b?0:100*(f.x[name]-a)/(b-a),label:name+' = '+shortNum(f.x[name])+'  ['+shortNum(a)+', '+shortNum(b)+']'}})
  chartPane(el,{title:'موقع كل متغير ضمن حدوده',series:[{name:'نسبة النطاق (%)',points:bounds}],scatter:true,labels:xs.map((n,i)=>n.length>6?'x'+(i+1):n),xLabel:'من الحد الأدنى إلى الأعلى',note:'النطاق الثابت يظهر عند الصفر.'})
 }
 if(f.trace?.[0]?.step){
  chartPane(el,{title:'احتمال الحالة صفر عبر الخطوات',series:['simulation','exact'].map((key,i)=>({name:i?'التحليلي':'المحاكاة',points:f.trace.map(a=>({x:a.step,y:a[key][0]}))})),ratio:true,xLabel:'خطوة الانتقال'})
 }
 if(k&&f.convergence)uncertainty(el,f,k,c)
 if(k&&r.pilot.length){
  chartPane(el,{title:'حساسية النتيجة للتهيئة والمدة',series:[{name:metricText(k),points:r.pilot.map((s,i)=>{let [y,lo,hi]=s.values[k];return {x:i,y,lo,hi,label:`تهيئة ${s.warmup} · قياس ${s.duration}`}})}],reference:target,ratio,scatter:true,labels:r.pilot.map(s=>shortNum(s.warmup)+' / '+shortNum(s.duration)),xLabel:'زمن التهيئة / مدة القياس',note:`تجارب استطلاعية من ${r.pilot[0].runs} تكرار لكل إعداد. لا تحلّ محل قياس التشغيل المستمر.`})
 }
 if(!el.querySelector('figure')){
  const value=f.metrics[k]??f.objective
  chartPane(el,{title:metricText(k||c.objective),series:[{name:'القيمة',points:[{x:1,y:value,label:k||c.objective}]}],reference:c.references?.[k]??target,refName:c.references?.[k]!=null?'المرجع':'الحد',labels:['A'],ratio,xLabel:'التقييم المباشر'})
 }
 if(c.objective&&xs.length)el.insertAdjacentHTML('beforeend',`<p>${esc(c.label1||c.objective)} · <bdi>${esc(c.objective)} = ${shortNum(f.objective)}</bdi>${c.objective2?' &nbsp; | &nbsp; '+esc(c.label2||c.objective2)+' '+tipVal(f.secondary,ratioKey(c.objective2)):''}</p>`)
 if(studyData){
  const more=document.createElement('section')
  more.innerHTML='<h3>رسوم التجارب قبل التحسين</h3><div></div>'
  el.append(more)
  paintStudy(more.querySelector('div'),true)
 }
}
