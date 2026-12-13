'use strict'
const $=id=>document.getElementById(id)
const paths={
map:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16M15 5v16',
upload:'M12 16V3m-5 5 5-5 5 5M4 14v6h16v-6',save:'M12 3v13m-5-5 5 5 5-5M4 15v6h16v-6',left:'M20 12H4m7-7-7 7 7 7',right:'M4 12h16m-7-7 7 7-7 7',play:'M7 4l13 8-13 8Z',
ecg:'M2 12h5l3-9 4 18 3-9h5M5 4h2m11 16h2',
sun:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M17 12a5 5 0 1 0-10 0 5 5 0 1 0 10 0',
network:'M9 2h6v6H9zM2 16h6v6H2zm14 0h6v6h-6zM5 16v-4h14v4m-7-4V8',
flow:'M2 9h6v6H2zM16 9h6v6h-6zM5 6q7-8 14 0m0-4v4h-4m4 12q-7 8-14 0m0 4v-4h4',
bolt:'M14 2 4 14h7l-1 8 10-13h-7z',clock:'M22 12a10 10 0 1 0-20 0 10 10 0 1 0 20 0M12 6v6l4 3',
calc:'M4 4h16v16H4zM4 10h16M9 10v10m6-10v10M4 15h16',bars:'M4 20V9h4v11m3 0V4h4v16m3 0V12h4v8',print:'M6 9V3h12v6M6 17H3V9h18v8h-3M6 14h12v7H6z'}
const icon=(key,n=19)=>'<svg aria-hidden="true" viewBox="0 0 24 24" width="'+n+'" height="'+n+'" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[key]+'"/></svg>'
document.querySelectorAll('[data-i]').forEach(b=>{b.setAttribute('aria-label',b.textContent);b.insertAdjacentHTML('afterbegin',icon(b.dataset.i))})
const examples=[
['ecg','أجهزة طبية','صيانة أجهزة القلب','كم فنيًا نحتاج للحفاظ على توافر ثلاثة أجهزة بنسبة ٨٠٪؟','#057461','#ddf8ef'],
['sun','طاقة شمسية','تحديد عدد الألواح','كم لوحًا نحتاج لتغطية الحمل مع تغيّر الإشعاع الشمسي؟','#a95c06','#fff1d6'],
['network','شبكات','سعة منفذ الشبكة','ما أصغر سعة تكفي لقبول ٩٠٪ من الطلبات؟','#5545bf','#eeebff'],
['flow','ماركوف','حالة الجهاز','ما احتمال أن يعمل الجهاز بعد ٢٤ خطوة؟','#2855b8','#e6eefe'],
['bolt','طاقة كهربائية','توزيع الأحمال','كيف نوزّع الطلب بين مولّدين بأقل تكلفة؟','#99551d','#fff0e1'],
['clock','صيانة','أوقات أعطال متغيّرة','كيف يتغير التوافر إذا اختلف توزيع زمن الأعطال؟','#a23f62','#fce5ec']]
let expanded=false, current=0, cases=[], result=null, model=null, version=0,mode='formula',kind=0,started=false, running=false
const steps=['النمذجة','المحاكاة','التحسين','النتائج']
const flowText=['سمِّ المسألة وحدّد المعاملات وما تريد قياسه.','اختر حسابًا مباشرًا أو انتقالات محددة أو أحداثًا تتغيّر مع الزمن.','حدّد المتغيّرات وحدودها، ثم الهدف الأساسي والحد الإلزامي إن وُجد.','راجع القرار مع البدائل ومقدار تحقق كل قيد ونتيجة التحقق المستقل.']
$('workflow').innerHTML=steps.map((s,i)=>'<div><strong>'+(i+1)+'</strong><div><h3>'+s+'</h3><p>'+flowText[i]+'</p></div></div>').join('')
function guide(){$('guide').showModal()}
function showMore(){expanded=!expanded;cards()}
function cards(){
 $('cards').innerHTML=examples.slice(0,expanded?6:3).map(([ic,category,title,desc,tint,pale],i)=>'<button class="example" onclick="begin('+(i+1)+')" style="--t:'+tint+';--p:'+pale+'"><span class="topline"><span class="symbol">'+icon(ic,30)+'</span><small>'+category+'</small></span><strong>'+title+'</strong><p>'+desc+'</p><span class="mini">افتح المثال '+icon('left')+'</span></button>').join('')
 $('more').innerHTML=(expanded?'عرض أقل':'كل الأمثلة (٦)')+icon(expanded?'right':'left')
}
const section=(name,body)=>'<details><summary>'+name+'</summary>'+body+'</details>'
function words(id,label){return '<label>'+label+'<textarea rows="3" id="'+id+'"></textarea></label>'}
function inputs(a){return '<div class="grid">'+a.map(([id,label])=>'<label>'+label+'<input id="'+id+'" type="number" step="any" dir="ltr"></label>').join('')+'</div>'}
const fields={variables:['الرمز','الحد الأدنى','الحد الأعلى',['النوع','int','real']],constants:['رمز المعامل','القيمة'],metrics:['اسم المخرج','المعادلة'],random:['الاسم',['التوزيع','uniform','normal','exp','weibull'],'أ','ب'],states:['رمز الحالة','البداية','أعلى قيمة'],events:['اسم الحدث',['الساعة','rate','fixed','weibull'],'القيمة','شرط التفعيل','الشكل','تحديث الحالة'],constraints:['معادلة القيد'],references:['المخرج','متوسط مرجعي']}
const labels={int:'صحيح',real:'مستمر',uniform:'منتظم',normal:'طبيعي',exp:'أُسّي',weibull:'ويبل',rate:'معدل أُسّي',fixed:'مدة ثابتة'}
const hints={constants:['demand','100'],variables:['x','0','100'],metrics:['cost','(x - 4)**2'],events:['Arrival','','2','q < 10','1.5','q=q+1'],states:['q','0','10'],random:['G','','200','1000'],constraints:['x + y >= demand'],references:['cost','10']}
function add(key,values=[]){
 const row=document.createElement('div');row.className='row';row.style.setProperty('--n',fields[key].length)
 row.innerHTML=fields[key].map((f,i)=>'<label>'+(Array.isArray(f)?f[0]+'<select>'+f.slice(1).map(o=>'<option value="'+o+'" '+(values[i]===o?'selected':'')+'>'+labels[o]+'</option>').join('')+'</select>':f+'<input dir="ltr" autocomplete="off" placeholder="'+(hints[key]?.[i]??'')+'" value="'+esc(values[i]??'')+'">')+'</label>').join('')+'<button aria-label="حذف الصف" onclick="this.parentNode.remove();dirty()">×</button>'
 $(key).append(row)
 if(key==='events'){
  const edit=document.createElement('button')
  edit.className='event-title'
  row.prepend(edit)
  const draw=()=>{
   const [name,clock,value,condition,shape,update]=Array.from(row.querySelectorAll('input,select'),e=>e.value.trim())
   const visible=!row.classList.contains('fold')
   edit.setAttribute('aria-expanded',String(visible))
   const label=({Failure:'عطل جهاز',Repair:'اكتمال إصلاح',Arrival:'وصول طلب',Departure:'انتهاء الخدمة',Fail:'عطل',Restore:'استعادة التشغيل'})[name]||name||'حدث جديد'
   edit.innerHTML='<span>'+icon('clock')+esc(label)+'</span><bdi>'+esc(update||'')+'</bdi><span>'+(visible?'طيّ':'تعديل')+'</span>'
  }
  edit.addEventListener('click',()=>{row.classList.toggle('fold');draw()})
  row.addEventListener('input',draw)
  if(values.length)row.classList.add('fold')
  draw()
 }
 const sel=row.querySelector('select')
 if(key==='events'||key==='random'){
  sel.onchange=()=>{const cols=row.querySelectorAll('label'),v=sel.value
   if(key==='events'){cols[4].hidden=v!=='weibull';cols[2].firstChild.textContent=v==='fixed'?'المدة':v==='rate'?'المعدل':'المقياس'}
   else{const [a,b]={uniform:['الحد الأدنى','الحد الأعلى'],exp:['المتوسط',''],normal:['المتوسط','الانحراف المعياري'],weibull:['الشكل','المقياس']}[v];cols[2].firstChild.textContent=a;cols[3].firstChild.textContent=b;cols[3].hidden=!b}
  };sel.onchange()
 }
}
function group(key,title){return '<div class="group"><div id="'+key+'"></div><button class="link" onclick="add(\''+key+'\');dirty();$(\''+key+'\').lastChild.querySelector(\'input\').focus()">＋ '+title+'</button></div>'}
const choices=[['formula','calc','حساب مباشر','استخدم معادلاتك وحدها أو أضف مدخلات عشوائية.'],['events','clock','أحداث عبر الزمن','مثلاً وصول طلب أو تعطل جهاز وبدء إصلاحه.'],['markov','flow','انتقالات ماركوف','احسب احتمال كل حالة بعد عدد محدد من الخطوات.']]
const modeButtons=choices.map(([v,ic,h,p])=>'<button class="choice" id="mode-'+v+'" onclick="selectMode(\''+v+'\')"><span class="symbol">'+icon(ic,27)+'</span><strong>'+h+'</strong><p>'+p+'</p></button>').join('')
const equationHelp=section('كيف أكتب القانون؟','<p>استخدم رموزًا لاتينية فريدة. لحساب تكلفة تزداد كلما ابتعد المتغير عن ٤، سمِّ المخرج cost وأدخل المعادلة التالية. عرّف حدود المتغير في خطوة التحسين.</p><code>(x-4)**2</code><p>يمكنك استخدام الجمع والطرح والضرب والقسمة والأس، والمقارنات والدوال التالية.</p><code>min(a,b)   max(a,b)   abs(x)   sqrt(x)   log(x)   exp(x)   sin(x)   cos(x)   where(x>0,a,b)</code>')
const panels=[
[1,'problem','ما المسألة التي تريد حلّها؟','ابدأ باسم واضح يصف القرار. ستحدّد الأرقام والقوانين في الخطوة التالية.',
 '<label>اسم المسألة<input id="title" placeholder="مثال · تحديد عدد الفنيين في قسم الصيانة"></label>'+section('وصف النظام وافتراضاته',words('description','ما الذي يشمله النموذج؟ ما وحدات القياس؟'))+'<div id="context"></div>'],
[1,'known','ما القيم المعروفة؟','أضف القيم الثابتة فقط. اترك الخطوة فارغة إذا لم يحتج نموذجك إلى ثوابت.',
 '<div class="hint" id="knownhint"></div>'+group('constants','إضافة معامل ثابت')+section('مدخلات عشوائية اختيارية','<p>يسحب المختبر عينة مستقلة من كل توزيع في كل تكرار. استخدم قيمًا متسقة في وحداتها.</p>'+group('random','إضافة توزيع'))],
[1,'laws','ماذا تريد أن تقيس؟','أعطِ كل مخرج رمزًا واكتب قانون حسابه. يمكنك استخدام رموز ستحدّدها في المحاكاة أو التحسين.',
 '<div class="hint" id="metrichelp"></div>'+group('metrics','إضافة مخرج')+equationHelp],
[2,'type','كيف يتغيّر نظامك؟','اختر طريقة واحدة. سنعرض الإعدادات التي تحتاجها هذه الطريقة فقط.',
 '<div class="choices">'+modeButtons+'</div><div id="modehint"></div>'],
[2,'state','ما الحالات الممكنة؟','لكل حالة رقم ابتدائي وأعلى قيمة مسموحة. الحد الأدنى صفر.',group('states','إضافة حالة')],
[2,'rules','ما الذي يغيّر الحالة؟','حدّد وقت كل حدث وكيف تتغيّر الحالة عند وقوعه.',group('events','إضافة حدث')+section('دليل الساعات وشروط التفعيل','<p>أدخل معدلًا غير سالب للساعة الأسية أو مدة موجبة للثابتة. يحتاج ويبل إلى مقياس وشكل. يصبح الحدث نشطًا عندما يكون الشرط موجبًا. احتفظ بأسماء فريدة، وافصل التحديثات بفاصلة منقوطة.</p><code>q=q+1; busy=1</code><p>تحتفظ الساعات غير الأسية المفعّلة بزمنها المتبقي. للأحداث المتزامنة أولوية ترتيب الصفوف.</p>')],
[2,'chain','كيف تنتقل بين الحالات؟','صف واحد لكل حالة. افصل الاحتمالات بفاصلة واجعل مجموع كل صف واحدًا. يبدأ الترقيم من الصفر.',
 '<label>مصفوفة الانتقال<textarea id="matrix" dir="ltr" rows="4" placeholder="0.9,0.1&#10;0.4,0.6"></textarea></label>'+inputs([['initial','الحالة الابتدائية'],['steps','عدد الخطوات']])+'<small>استخدم الرمز state في معادلة المخرج للدلالة على الحالة النهائية.</small>'],
[2,'experiment','ما مدة التجربة ودقّتها؟','يمكنك البدء بالقيم المقترحة، ثم مراجعة فترات الثقة وحساسية النتائج بعد التشغيل.',
 '<div id="timefields">'+inputs([['duration','مدة القياس'],['warmup','مدة التهيئة قبله']])+'</div>'+inputs([['runs','عدد التكرارات'],['confidence','مستوى الثقة']])+section('ضبط الدقة والمقارنة النظرية',inputs([['precision','نصف عرض فترة الثقة المطلوب'],['seed','بذرة التوليد']])+group('references','متوسط مرجعي')+'<p>نستخدم عددًا ثابتًا من التكرارات بين ٣٠ و٣٠ ألفًا. يقدّر المختبر عدد التكرارات اللازم لتجربة لاحقة.</p>')+section('تفسير اختيار طريقة المحاكاة',words('mid','ما الذي يدعم هذا الاختيار؟'))],
[3,'bounds','ما الذي يمكنك تغييره؟','أدخل أسماء متغيرات القرار ونطاقها. استخدم الأعداد الصحيحة للمعدّات والأفراد والقيم المستمرة للكميات القابلة للتجزئة.',
 '<div id="tokens"></div>'+group('variables','متغير قرار')+'<small>لتقييم سيناريو ثابت يمكنك المتابعة دون إضافة متغيرات.</small>'],
[3,'goal','ما الهدف الأساسي؟','اختر تصغير قيمة أو تعظيمها. اضغط على أي رمز لاستخدامه في الهدف.',
 '<div id="chips" class="inline"></div><div class="inline"><label>الاتجاه<select id="sense"><option value="min">أقل قيمة</option><option value="max">أعلى قيمة</option></select></label><label style="flex:2">معادلة الهدف<input dir="ltr" placeholder="cost" id="objective"></label></div><label>اسم الهدف في التقرير<input id="label1" placeholder="التكلفة"></label>'+equationHelp],
[3,'limit','هل لديك حدّ إلزامي؟','يمكن تحسين الهدف الأول وحده، أو اشتراط حد أدنى أو أعلى لمقياس آخر قبل مقارنة البدائل.',
 '<label class="tint"><input type="checkbox" id="dual">تفعيل هدف ثانٍ بحد إلزامي</label><div id="second" hidden><label>اسم الهدف الثاني<input id="label2" placeholder="التوافر"></label><div class="grid"><label>المقياس<input id="objective2" dir="ltr" placeholder="availability"></label><label>شرط القبول<select id="sense2"><option value="max">لا يقل عن ≥</option><option value="min">لا يتجاوز ≤</option></select></label><label>الحد الإلزامي<input type="number" step="any" id="threshold"></label></div><small>إذا كانت المعادلة تقيس نسبة بين صفر وواحد، أدخل 0.8 لتمثيل ٨٠٪.</small></div>'+section('قيود إضافية','<p>اكتب مقارنة مباشرة أو تعبيرًا يجب أن يكون غير سالب.</p><code>x + y >= demand</code>'+group('constraints','إضافة قيد'))],
[3,'review','هل أنت جاهز للتشغيل؟','راجع إعداداتك قبل أن يقارن المختبر البدائل.', '<div id="summary"></div><div id="precheck">'+section('تتبّع يدوي قبل التشغيل','<p>توقّع أول حدث عند الحدود الدنيا للقرارات، ثم قارن حسابك بمسار تجريبي مستقل.</p>'+words('manual','الحساب اليدوي')+inputs([['guessTime','وقت أول حدث']])+'<label>اسم الحدث<input id="guessName" dir="ltr"></label><button id="preview">تحقّق من التوقع</button><div id="trace"></div>')+'</div>'],
[4,'results','نتيجة المسألة','', '<div class="actions"><button onclick="save(true)">تنزيل النتائج</button><button onclick="printReport()">طباعة التقرير</button></div><div id="report"></div>'+section('تفسير القرار وتقييم النموذج',words('defense','الافتراضات وحدود التطبيق')+words('final','متى يتغير القرار؟'))]
]
$('panels').innerHTML=panels.map(([stage,id,h,p,html])=>'<section hidden id="'+id+'"><div class="sub"></div><h2>'+h+'</h2><p class="intro">'+p+'</p>'+html+'</section>').join('')


const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
const fmt=x=>typeof x==='number'?Number(x.toPrecision(7)):typeof x==='boolean'?(x?'نعم':'لا'):x==null?'—':typeof x==='object'?JSON.stringify(x,(k,v)=>typeof v==='number'?+v.toPrecision(6):v):x
const pre=x=>'<pre>'+esc(JSON.stringify(x,null,2))+'</pre>',msg=(x,w=false)=>'<div class="notice '+(w?'warn':'')+'">'+esc(x)+'</div>'
const table=(headers,rows)=>'<div class="table"><table><thead><tr>'+headers.map(x=>'<th>'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(x=>'<td>'+esc(fmt(x))+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
const numbers=['duration','warmup','steps','initial','runs','confidence','precision','seed','threshold']
const strings=['title','description','sense','objective','sense2','objective2','label1','label2','manual','mid','defense','final']
function dirty(){version++;result=null;$('report').innerHTML='';$('status').innerHTML='';$('trace').innerHTML=''}
$('pages').oninput=e=>{if(!['defense','final','manual','mid','guessName','guessTime'].includes(e.target.id))dirty()}
$('dual').onchange=()=>$('second').hidden=!$('dual').checked
function load(c){
 dirty();c={...cases[0],threshold:.8,sense2:'max',label1:'الهدف الأول',label2:'الهدف الثاني',...c}
 for(let k of [...numbers,...strings])$(k).value=c[k]??''
 $('dual').checked=!!c.objective2;$('dual').onchange()
 $('matrix').value=c.matrix.map(r=>r.join(',')).join('\n')
 for(let k in fields){
  $(k).innerHTML=''
  if(k==='events'){for(let e of c.events)add(k,[e.name,e.clock,e.value,e.enabled??1,e.shape??1,Object.entries(e.set).map(([s,v])=>s+'='+v).join(';')])}
  else if(k==='constraints'){for(let g of c.constraints)add(k,[g])}
  else for(let [name,v] of Object.entries(c[k]||{}))add(k,[name,...(Array.isArray(v)?v:[v])])
 }
 $('guessTime').value='';$('guessName').value='';switchTo(c)
}
function num(s){if(String(s).trim()===''||!Number.isFinite(+s))throw Error('أكمل القيم العددية');return +s}
function read(check=true){
 const c={}
 for(let k of strings)c[k]=$(k).value.trim()
 for(let k of numbers)c[k]=k==='threshold'&&!$('dual').checked?0:num($(k).value)
 if(!$('dual').checked)c.objective2=''
 if(check&&(!c.objective||($('dual').checked&&!c.objective2)))throw Error('أدخل معادلة كل هدف في المرحلة الثالثة')
 c.matrix=mode!=='markov'?[]:$('matrix').value.trim().split('\n').filter(x=>x.trim()).map(r=>r.split(',').map(x=>x.trim()))
 for(let k in fields){
  if(mode!=='events'&&(k==='events'||k==='states')){c[k]=k==='events'?[]:{};continue}
  let data=Array.from($(k).children,r=>Array.from(r.querySelectorAll('input,select'),x=>x.value.trim()))
  if(data.some(x=>!x[0]))throw Error('أكمل الصفوف الفارغة أو احذفها')
  if(k==='constraints'){c[k]=data.flat().map(g=>g.replaceAll('≥','>=').replaceAll('≤','<='));continue}
  if(new Set(data.map(r=>r[0])).size!==data.length)throw Error('تكرار في الأسماء')
  if(k==='events'){c[k]=data.map(([name,clock,value,en,shape,set])=>({name,clock,value,enabled:en||'1',shape:num(shape||1),set:Object.fromEntries(set.split(';').filter(x=>x.trim()).map(s=>{let i=s.indexOf('=');if(i<1)throw Error('اكتب تحديث الحالة بصيغة q=q+1');return [s.slice(0,i).trim(),s.slice(i+1).trim()]}))}));continue}
  c[k]=Object.fromEntries(data.map(([name,a,b,d])=>[name,k==='variables'?[num(a),num(b),d]:k==='states'?[num(a),num(b)]:k==='random'?[a,num(b),num(d||0)]:k==='metrics'?a:num(a)]))
 }
 return c
}
function fail(e){$('status').innerHTML=msg(e.message,true);window.scrollTo(0,0)}
function save(full){try{if(full&&!result)throw Error('شغّل المسألة أولًا');let c=read(false),a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(full?{model:c,result}:c,null,2)],{type:'application/json'}));a.download=full?'EE703-result.json':'EE703-model.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}catch(e){fail(e)}}
$('export').onclick=()=>save(false)
$('import').onchange=async e=>{try{let c=JSON.parse(await e.target.files[0].text());kind=0;load(c.model||c);e.target.value=''}catch(e){fail(e)}}
function plot(points,scatter=false){
 if(points.length<2)return ''
 let X=points.map(p=>p[0]),Y=points.map(p=>p[1]),x=v=>45+500*(v-Math.min(...X))/(Math.max(...X)-Math.min(...X)||1),y=v=>160-135*(v-Math.min(...Y))/(Math.max(...Y)-Math.min(...Y)||1)
 return '<svg class="plot" viewBox="0 0 600 195" dir="ltr"><path d="M40 10V165H560" fill="none" stroke="#8fa4a0"/>'+(scatter?'':'<polyline stroke="#138c76" fill="none" stroke-width="2" points="'+points.map(p=>x(p[0])+','+y(p[1])).join(' ')+'"/>')+points.map(([a,b])=>'<circle cx="'+x(a)+'" cy="'+y(b)+'" r="4" fill="#0c6657"><title>'+fmt(a)+' / '+fmt(b)+'</title></circle>').join('')+'<text x="42" y="186">'+fmt(Math.min(...X))+'</text><text x="550" y="186" text-anchor="end">'+fmt(Math.max(...X))+'</text><text x="44" y="16">'+fmt(Math.max(...Y))+'</text></svg>'
}
const traceTable=tr=>table(['الزمن','الحدث','الحالة قبله','الساعات قبل القفزة'],tr.map(r=>[r.time,r.event,r.before,r.clocks]))
const ar={events:'محاكاة أحداث متقطعة',markov:'انتقالات ماركوف',formula:'قوانين جبرية',sampling:'توليد العينات',replications:'تكرارات مستقلة',analytic:'مقارنة تحليلية',enumeration:'حصر شامل',hybrid:'بحث تفاضلي وتحسين محلي',evolution:'تطور تفاضلي',single:'تقييم ثابت',validation:'تحقق مستقل',integer:'صحيحة',mixed:'مختلطة',continuous:'مستمرة',evaluation:'تقييم فقط',stochastic:'عشوائية',affine:'خطية',general:'عامة','pareto-search':'بحث تقريبي عن جبهة باريتو',MILP:'تحسين خطي'}
function showComparison(c,r){
 const xs=Object.keys(c.variables), rows=r.candidates
 if(xs.length!==1||rows.length<2||rows.length>12||r.evaluated!==rows.length)return ''
 let key=xs[0], other=!!c.objective2
 const items=rows.slice().sort((a,b)=>a.x[key]-b.x[key])
 const val=a=>other?a.secondary:a.objective
 const max=Math.max(...items.map(val),other?c.threshold:0),min=Math.min(0,...items.map(val),other?c.threshold:0)
 if(max<=min)return ''
 const pct=v=>100*(v-min)/(max-min)
 const label=other?c.label2:c.label1
 return '<div class="comparison"><h3>مقارنة البدائل</h3><p>'+esc(label || 'قيمة الهدف')+(other?' · الخط المتقطع يمثّل الحد الإلزامي':'')+'</p>'+items.map(a=>{
 let start=Math.min(pct(0),pct(val(a))),w=Math.abs(pct(val(a))-pct(0)),chosen=r.feasible&&a.x[key]===r.solution.x[key]
 return '<div class="compare"><bdi>'+esc(key)+' = '+fmt(a.x[key])+'</bdi><div class="track"><div class="level" style="left:'+start+'%;width:'+w+'%;background:'+(a.feasible?(chosen?'#06775f':'#6383e7'):'#b2bccf')+'"></div>'+(other?'<span style="left:'+pct(c.threshold)+'%"></span>':'')+'</div><bdi>'+fmt(val(a))+'</bdi><strong class="'+(chosen?'selected':'')+'">'+(chosen?'المختار':a.feasible?'مستوفٍ':'مستبعد')+'</strong></div>'
 }).join('')+'</div>'
}
function render(c,r){
 let f=r.solution, exact=f.exact?.window, out='<h3>'+esc(c.title)+'</h3><p>'+esc(c.description)+'</p>'
 out+=msg(!r.feasible?'لم يثبت وجود قرار مستوفٍ في البحث والتحقق. القيم المعروضة للتشخيص.':r.certified?'قرار مستوفٍ ضمن النموذج والحدود المحددة.':'مرشح مستوفٍ وفق القيم المقدّرة. لا يوجد ضمان للأمثلية العالمية.',!r.feasible||!r.certified)
 const cardsData=Object.entries(f.x).filter(([k])=>k!==c.objective&&k!==c.objective2)
 cardsData.push([c.label1||c.objective,f.objective])
 if(c.objective2)cardsData.push([c.label2||c.objective2,f.secondary])
 out+='<div class="grid">'+cardsData.map(([k,v])=>'<div>'+esc(k)+'<bdi class="big">'+esc(fmt(v))+'</bdi></div>').join('')+'</div>'
 out+=showComparison(c,r)
 out+=section('كيف اختار المحرك الحل؟','<p>'+r.plan.map(k=>ar[k]||k).join(' ← ')+'</p><p>'+r.structure.map(k=>ar[k]||k).join(' · ')+' · عدد البدائل '+r.evaluated+' · الزمن بالثواني '+fmt(r.seconds)+'</p>')
 if(!r.converged)out+=msg('البحث تقريبي أو توقف قبل تأكيد التقارب. افحص الحدود وزد دقة البحث قبل الاعتماد.',true)
 if(r.applied_constraints.length)out+=section('هوامش القيود',table(['القيد','الهامش','مستوفى'],r.applied_constraints.map((g,i)=>[g,f.residuals[i],(c.objective2&&i===f.residuals.length-1)?secondaryOK(c,f):f.residuals[i]>=-1e-7])))
 if(c.objective2)out+=msg(c.label2+' '+(c.sense2==='max'?'≥ ':'≤ ')+c.threshold+' · '+(secondaryOK(c,f)?'الحد مستوفى':'الحد غير مستوفى'),!secondaryOK(c,f))
 if(f.threshold_supported==null&&!f.exact&&r.seed&&c.objective2&&f.intervals[c.objective2]){let [,lo,hi]=f.intervals[c.objective2];if(lo<=c.threshold&&hi>=c.threshold)out+=msg('فترة الثقة تشمل الحد الإلزامي. لا تكفي النتيجة لإثبات الالتزام الإحصائي.',true)}
 if(f.threshold_supported===false)out+=msg('التقدير وحده لا يثبت تحقق الحد. راجع فترة الثقة وزد عدد التكرارات.',true)
 if(f.exact)out+='<p>اعتمد القرار على المتوسط التحليلي للفترة المحددة. استُخدمت عينة مستقلة للتحقق.</p>'
 if(r.steady&&Object.keys(r.steady).length)out+='<div class="hint"><strong>عند التشغيل المستمر</strong><p>أفضل قرار بين البدائل المفحوصة</p><bdi>'+Object.entries(r.steady).map(([k,v])=>esc(k)+' = '+fmt(v)).join(', ')+'</bdi></div>'
 out+=section('المخرجات والتحقق',table(['المخرج','متوسط التحقق','الأدنى','الأعلى','التحليلي','المستقر','الخطأ المطلق'],Object.entries(f.intervals).map(([k,v])=>[k,v[0],r.seed?v[1]:null,r.seed?v[2]:null,exact?.metrics[k],f.exact?.steady?.metrics[k],r.errors[k]])))
 if(r.seed)out+='<p>مستوى الثقة '+fmt(c.confidence*100)+'٪ لكل مخرج على حدة. البذرة المستقلة '+r.seed+' . القرار المبني على متوسط عينة لا يضمن تحقق القيد احتماليًا.</p>'
 if(r.tests.length)out+=section('فحص المولد والتوزيعات',table(['المتغير','المتوسط النظري','التجريبي','الانحراف النظري','التجريبي','KS p','الارتباط'],r.tests.map(t=>[t.name,t.expected,t.mean,t.theoretical_sd,t.sd,t.KS,t.lag])))
 if(f.convergence)for(let k in f.intervals)out+=section('التقارب • '+esc(k),plot(f.convergence.map(z=>[z.n,z.values[k][0]]))+table(['التكرارات','المتوسط','الأدنى','الأعلى'],f.convergence.map(z=>[z.n,...z.values[k]]))+'<p>عدد التكرارات التقديري لتجربة لاحقة عند الدقة المختارة '+f.suggested[k]+'</p>')
 if(r.pilot.length)out+=section('حساسية التهيئة والمدة','<p>تجربة استطلاعية حتى ٣٠٠ تكرار. قارن المتوسطات والفواصل قبل اعتماد التشغيل المستقر. زيادة التهيئة تغيّر سؤال التجربة إذا كان المطلوب يوم التشغيل الأول.</p>'+table(['التهيئة','المدة','المخرج','المتوسط','الأدنى','الأعلى'],r.pilot.flatMap(z=>Object.entries(z.values).map(([k,v])=>[z.warmup,z.duration,k,...v]))))
 if(f.trace.length)out+=section('تتبع الحالة',c.matrix.length?table(['الخطوة','التحليلي','التجريبي'],f.trace.map(a=>[a.step,a.exact,a.simulation])):traceTable(f.trace))
 out+=section('الطرق والبدائل وتكلفة البحث',table(['الطريقة','الهدف الأول','مستوفى','اكتمال'],r.methods.map(x=>[ar[x.method]||x.method,x.objective,x.feasible,x.success]))+table(['القرار','الهدف الأول','الهدف الثاني','مستوفى','الأحداث أو الخطوات'],r.candidates.map(a=>[a.x,a.objective,a.secondary,a.feasible,a.events]))+'<p>تطور أفضل هدف أول حسب ترتيب الفحص. يعرض الجدول حتى ١٠٠ بديل.</p>'+plot(r.history.filter(z=>z.best!==null).map(z=>[z.index,z.best])))
 out+=section('تفاصيل النموذج والافتراضات',pre(c))
 $('report').innerHTML=out
}
async function run(preview=false){
 if(running)return;running=true;let v=version
 try{
 let c=read(!preview);if(preview&&!c.events.length)throw Error('أضف أحداثًا قبل التتبع')
 $('run').disabled=$('preview').disabled=true;window.scrollTo(0,0);$('status').innerHTML=msg('جارٍ حساب النموذج والتحقق من المدخلات…')
 let response=await fetch('/solve',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...c,_preview:preview})}),r=await response.json()
 if(v!==version)return
 if(!response.ok||r.error)throw Error(translateError(r.error))
 $('status').innerHTML=''
 if(preview){let a=r.trace[0];$('trace').innerHTML=($('guessTime').value?msg(Math.abs(+$('guessTime').value-a.time)<1e-5&&$('guessName').value.trim()===a.event?'التوقع صحيح':'راجع أصغر ساعة مفعلة وحالة النظام'):'' )+pre(r.inputs)+traceTable(r.trace)}
 else{model=c;result=r;render(c,r);go('results')}
 }catch(e){fail(e)}finally{running=false;$('run').disabled=$('preview').disabled=false}
}
$('preview').onclick=()=>run(true);$('run').onclick=()=>run()

function secondaryOK(c,f){return f.residuals.at(-1)>=-32*Number.EPSILON*Math.max(1,Math.abs(c.threshold),Math.abs(f.secondary))}
function translateError(m=''){
 if(m.includes('positive run length'))return 'أضف مخرجًا واحدًا على الأقل في النمذجة وتحقّق من مدة القياس والحالات والأحداث.'
 if(m.includes('Use distinct variable names'))return 'استخدم رموزًا لاتينية فريدة للثوابت والقرارات والحالات والمخرجات. تجنب الفراغات وابدأ بحرف.'
 if(m.includes('variable bounds'))return 'راجع الحدود. الحد الأدنى لا يتجاوز الأعلى، والمتغير الصحيح يحتاج إلى حدّين صحيحين.'
 if(m.includes('Unknown variable'))return 'عرّف الرمز التالي أولًا ضمن الثوابت أو الحالات أو متغيرات القرار. '+m.split(':').at(-1)
 if(m.includes('constraint'))return 'أدخل قيدًا واحدًا في كل سطر، باستخدام ≥ أو ≤ أو المساواة. مثال x >= 2'
 if(m.includes('sample count'))return 'اختر عددًا صحيحًا من ٣٠ إلى ٣٠ ألف تكرار ومستوى ثقة أكبر من ٠٫٥ وأقل من ١.'
 if(m.includes('SyntaxError'))return 'راجع المعادلات والأقواس. استخدم نجمة للضرب ونجمتين للأس.'
 if(m.includes('Distribution'))return 'راجع معاملات التوزيع. يجب أن يتجاوز الحد الأعلى الأدنى، وأن تكون مقاييس التشتت موجبة.'
 if(m.includes('KeyError'))return 'رمز غير معرّف. راجع أسماء المتغيرات والقوانين. '+m.split(':').at(-1)
 if(/matrix|Markov/.test(m))return 'تحقق من عدد الحالات ومجموع كل صف في المصفوفة ومن خلو النموذج من المدخلات العشوائية الإضافية.'
 if(/State outside/.test(m))return 'تجاوزت الحالة حدودها. تحقق من شرط التفعيل ومعادلة التحديث.'
 if(/Busy/.test(m))return 'يجري تنفيذ تجربة أخرى. أعد المحاولة بعد لحظات.'
 if(/Reduce|Shorten/.test(m))return 'تجاوز الحساب سعة التجربة. قلّل المدة أو التكرارات أو عدد البدائل.'
 return 'راجع المعادلات وحدود المدخلات. '+m
}
function home(){
 $('home').hidden=false;$('workspace').hidden=true;$('export').hidden=true;$('open').hidden=false;$('status').innerHTML=''
 if(started){$('continue').hidden=false;$('try').hidden=true}
 window.scrollTo(0,0)
}
function enter(){$('home').hidden=true;$('workspace').hidden=false;$('export').hidden=false;$('open').hidden=true}
function begin(i){
 if(!cases.length)return
 kind=i
 const c=structuredClone(cases[i]);if(!i)c.title=''
 load(c)
}
function switchTo(c){
 started=true;enter()
 $('resume').hidden=!kind
 $('context').innerHTML=kind?'<div class="tint"><h3>'+esc(examples[kind-1][2])+'</h3><p>'+esc(examples[kind-1][3])+'</p><small>عدّل القيم في الخطوات التالية أو شغّل المثال كما هو.</small></div>':'<p>يمكنك حفظ المسألة في أي وقت واستيرادها لاحقًا من جهازك.</p>'
 $('knownhint').textContent=['مثال · إذا كان الطلب ثابتًا، أضف معاملًا بالرمز demand وقيمة 100.','عدد الأجهزة، ومتوسط ساعات التشغيل قبل العطل، ومتوسط ساعات الإصلاح. عند تغيير عدد الأجهزة حدّث أعلى قيمة لحالة الأعطال أيضًا.','قيمة الحمل المطلوب وقدرة اللوح بالواط. حدّد نطاق الإشعاع من المدخلات العشوائية.','معدّل الوصول ومعدّل الخدمة بوحدة زمن واحدة.','تعتمد هذه الحالة على مصفوفة انتقال فقط. تابع دون إضافة معاملات.','الطلب الكلي المطلوب توزيعه بين المولدات.','زمن العطل والإصلاح محددان داخل أحداث المحاكاة.'][kind]
 $('metrichelp').textContent=['يمكنك تخطي هذه الخطوة إذا كنت ستكتب دالة الهدف مباشرة.','التوافر هو الجزء العامل من الأجهزة، وطول الطابور هو عدد الأجهزة المعطلة التي تنتظر فنيًا.','الهامش هو القدرة المتولدة بعد طرح الحمل. يقيس المخرج الثاني نسبة حالات العجز.','المخرج الأول هو نسبة الوقت دون امتلاء المنفذ. المخرج الثاني متوسط عدد الطلبات في النظام.','الناتج يساوي واحدًا عندما يكون الجهاز سليمًا في نهاية التجربة.','تمثل المعادلة تكلفة المولد الأول مضافًا إليها ضعف مربع حمل المولد الثاني.','يكون الجهاز متاحًا عندما تكون حالة الانشغال صفرًا.'][kind]
 selectMode(c.events.length?'events':c.matrix.length?'markov':'formula',true)
 for(const el of document.querySelectorAll('#panels details'))el.open=false
 for(const id of ['random','constraints','references'])if($(id).children.length)$(id).closest('details').open=true
 go('problem')
}
function selectMode(m,initial=false){
 mode=m
 for(let [v] of choices){let b=$('mode-'+v);b.classList.toggle('chosen',v===m);b.setAttribute('aria-pressed',String(v===m))}
 $('modehint').innerHTML='<div class="hint">'+({formula:'لن تحتاج إلى إدخال حالات أو أحداث. ننتقل إلى تصميم التجربة عند وجود مدخلات عشوائية، وإلا نتابع إلى التحسين.',events:'ستحدّد الحالة الابتدائية، ثم توقيت الأحداث وكيف تُحدّث الحالة.',markov:'سنقارن تكرار الحالة النهائية بالاحتمال النظري المستخرج من المصفوفة.'})[m]+'</div>'
 if(!initial){dirty();progress()}
}
function route(){return panels.filter(([,id])=>{
 if(['rules','state'].includes(id))return mode==='events'
 if(id==='chain')return mode==='markov'
 if(id==='experiment')return mode!=='formula'||$('random').children.length>0
 return true
})}
function summary(){
 const c=read()
 const rows=[['problem','المسألة',c.title],['laws','المخرجات',Object.keys(c.metrics).join(' , ')||'دالة الهدف مباشرة'],['type','طريقة الحساب',choices.find(q=>q[0]===mode)[2]],['bounds','متغيرات القرار',Object.entries(c.variables).map(([k,v])=>k+' ∈ ['+v[0]+', '+v[1]+']').join(' · ')||'تقييم ثابت'],['goal',c.sense==='min'?'تصغير':'تعظيم',c.objective]]
 if(c.objective2)rows.push(['limit',c.label2||'الحد الإلزامي',c.objective2+(c.sense2==='max'?' ≥ ':' ≤ ')+c.threshold])
 if(c.constraints.length)rows.push(['limit','القيود',c.constraints.join('  /  ')])
 $('summary').innerHTML=rows.map(([to,k,v])=>'<div class="stepsum"><div><small>'+esc(k)+'</small><strong dir="auto">'+esc(v)+'</strong></div><button class="plain link" onclick="go(\''+to+'\')">تعديل</button></div>').join('')
 $('precheck').hidden=mode!=='events'
}
function progress(){
 const seq=route(),i=seq.findIndex(q=>q[1]===current)
 if(i<0)return
 const stage=seq[i][0],sub=seq.filter(q=>q[0]===stage),j=sub.findIndex(q=>q[1]===current)
 $(current).querySelector('.sub').textContent=steps[stage-1]+(sub.length===1?'':'   /   '+(j+1)+' من '+sub.length)
 $('dots').innerHTML=sub.map((_,k)=>'<i class="'+(k===j?'on':'')+'"></i>').join('')
 $('steps').innerHTML=steps.map((s,k)=>{const done=k+1<stage,on=k+1===stage
 return (k?'<i class="'+(k<stage?'done':'')+'"></i>':'')+'<button class="'+(on?'on':done?'done':'')+'" aria-current="'+(on?'step':'false')+'" onclick="jump('+(k+1)+')"><strong>'+(done?'✓':k+1)+'</strong>'+s+'</button>'}).join('')
 $('next').hidden=current==='review'
 $('run').hidden=current!=='review'
 $('next').innerHTML=(current==='results'?'مسألة جديدة':seq[i+1]?.[0]!==stage?'إلى '+steps[stage]:'التالي')+icon('left')
 $('back').innerHTML=icon('right')+(current==='problem'?'الرئيسية':'السابق')
 $('resume').hidden=!kind||stage>=3
}
function suggestDecisions(){
 const used=new Set(['min','max','abs','sqrt','exp','log','sin','cos','where','state',...symbols('random'),...symbols('constants'),...symbols('metrics'),...symbols('states'),...symbols('variables')])
 const expr=[...document.querySelectorAll('#metrics .row label:nth-child(2) input,#events .row label:nth-child(n+3) input,#constraints input,#objective,#objective2')].map(x=>x.value).join(' ')
 const missing=Array.from(new Set(expr.match(/\b[A-Za-z][A-Za-z0-9_]*\b/g)||[])).filter(k=>!used.has(k))
 if(!missing.length)return
 let box=document.createElement('div');box.className='hint'
 box.textContent='رموز في القوانين لم تُعرّف بعد. اختر ما يمثّل قرارًا أو عُد لإضافة ثابت.'
 const buttons=document.createElement('div');buttons.className='inline';box.append(buttons)
 for(const name of missing){
  const b=document.createElement('button');b.textContent='＋ '+name
  b.onclick=()=>{if(!symbols('variables').includes(name)){add('variables',[name,'','','real']);dirty();$('variables').lastChild.querySelectorAll('input')[1].focus()}b.remove();if(!buttons.children.length)box.remove()}
  buttons.append(b)
 }
 $('tokens').append(box)
}
function symbols(key){return Array.from($(key).children,r=>r.querySelector('input').value.trim()).filter(Boolean)}
function go(id){
 try{
 if(id==='review')summary()
 $('name').textContent=$('title').value||'مسألة جديدة'
 current=id
 for(let [,key] of panels)$(key).hidden=key!==id
 $('status').innerHTML='';$('timefields').hidden=mode!=='events'
 if(id==='goal'){
  $('chips').replaceChildren()
  for(let name of [...symbols('metrics'),...symbols('variables'),...symbols('constants')]){
   let b=document.createElement('button');b.className='chip';b.textContent=name;b.onclick=()=>{$('objective').value=name;dirty()};$('chips').append(b)
  }
 }
 if(id==='bounds'){
  let names=symbols('metrics')
  $('tokens').innerHTML=names.length?'<p>المخرجات المعرّفة حتى الآن</p><code>'+esc(names.join('  ·  '))+'</code>':'';suggestDecisions()
 }
 progress();window.scrollTo(0,0)
 }catch(e){fail(e)}
}
function jump(stage){
 if(stage===4&&!result)return go('review')
 let target=route().find(q=>q[0]===stage);if(target)go(target[1])
}
function back(){let list=route(),i=list.findIndex(q=>q[1]===current);if(i<=0)home();else go(list[i-1][1])}
function next(){
 try{
 if(current==='results')return begin(0)
 if(current==='problem'&&!$('title').value.trim())throw Error('سمِّ المسألة حتى تتمكن من تمييزها عند الحفظ.')
 if(current==='type'&&mode!=='formula'&&!symbols('metrics').length){go('laws');throw Error('أضف مخرجًا تريد قياسه في المحاكاة قبل المتابعة.')}
 if(current==='type'&&mode==='markov'&&$('random').children.length)throw Error('تتطلب مصفوفة ماركوف مدخلات ثابتة. عدّل المدخلات في النمذجة أو استخدم الأحداث.')
 if(current==='laws'&&Array.from($('metrics').children).some(row=>!row.querySelectorAll('input')[1].value.trim()))throw Error('أكمل معادلة المخرج أو احذف الصف الفارغ.')
 if(current==='experiment'&&(!Number.isInteger(+$('runs').value)||+$('runs').value<30||+$('runs').value>30000||+$('confidence').value<=.5||+$('confidence').value>=1))throw Error('اختر عددًا صحيحًا من ٣٠ إلى ٣٠ ألف تكرار، ومستوى ثقة بين ٠٫٥ و١ دون الطرفين.')
 if(current==='bounds'&&Object.values(read(false).variables).some(([a,b,t])=>a>b||(t==='int'&&(!Number.isInteger(a)||!Number.isInteger(b)))))throw Error('راجع حدود القرار ونوعه. الحد الأدنى لا يتجاوز الأعلى، والحدود الصحيحة لا تقبل كسورًا.')
 if(current==='state'&&!$('states').children.length)throw Error('أضف حالة واحدة على الأقل.')
 if(current==='rules'&&!$('events').children.length)throw Error('أضف حدثًا واحدًا على الأقل.')
 if(current==='chain'&&!$('matrix').value.trim())throw Error('أدخل مصفوفة الانتقال.')
 if(current==='goal'&&!$('objective').value.trim())throw Error('اختر رمزًا أو اكتب معادلة الهدف.')
 if(current!=='review'&&current!=='problem')read(false)
 let list=route(),i=list.findIndex(q=>q[1]===current);go(list[i+1][1])
 }catch(e){fail(e)}
}
function printReport(){
 const closed=Array.from(document.querySelectorAll('#results details:not([open])'))
 closed.forEach(el=>el.open=true);window.addEventListener('afterprint',()=>closed.forEach(el=>el.open=false),{once:true});window.print()
}
$('resume').onclick=()=>run()
$('title').addEventListener('input',()=>{$('name').textContent=$('title').value||'مسألة جديدة'})
fetch('/cases.json').then(r=>r.json()).then(data=>{cases=data;cards();$('start').disabled=false}).catch(fail)

