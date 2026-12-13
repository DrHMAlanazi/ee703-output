'use strict'
const $=id=>document.getElementById(id)
const paths={
info:'M12 22a10 10 0 1 0 0-20 10 10 0 1 0 0 20M12 11v5M12 7v.5',
bulb:'M9 18h6M10 21h4M8 15c0-2-3-3-3-7a7 7 0 0 1 14 0c0 4-3 5-3 7M12 10v5',
exit:'M6 6l12 12M18 6 6 18',expand:'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6',
map:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16M15 5v16',
upload:'M12 16V3m-5 5 5-5 5 5M4 14v6h16v-6',save:'M12 3v13m-5-5 5 5 5-5M4 15v6h16v-6',left:'M20 12H4m7-7-7 7 7 7',right:'M4 12h16m-7-7 7 7-7 7',play:'M7 4l13 8-13 8Z',
phone:'M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM10 19h4M13 6l-4 6h5l-3 4',
ecg:'M2 12h5l3-9 4 18 3-9h5M5 4h2m11 16h2',
sun:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M17 12a5 5 0 1 0-10 0 5 5 0 1 0 10 0',
network:'M9 2h6v6H9zM2 16h6v6H2zm14 0h6v6h-6zM5 16v-4h14v4m-7-4V8',
flow:'M2 9h6v6H2zM16 9h6v6h-6zM5 6q7-8 14 0m0-4v4h-4m4 12q-7 8-14 0m0 4v-4h4',
bolt:'M14 2 4 14h7l-1 8 10-13h-7z',clock:'M22 12a10 10 0 1 0-20 0 10 10 0 1 0 20 0M12 6v6l4 3',
calc:'M4 4h16v16H4zM4 10h16M9 10v10m6-10v10M4 15h16',bars:'M4 20V9h4v11m3 0V4h4v16m3 0V12h4v8',print:'M6 9V3h12v6M6 17H3V9h18v8h-3M6 14h12v7H6z'}
const icon=(key,n=19)=>'<svg aria-hidden="true" viewBox="0 0 24 24" width="'+n+'" height="'+n+'" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[key]+'"/></svg>'
document.querySelectorAll('[data-i]').forEach(b=>{b.setAttribute('aria-label',b.textContent);b.insertAdjacentHTML('afterbegin',icon(b.dataset.i))})
// Keep the study ID independent of its display order.
const examples=[
[1,'ecg','أجهزة طبية','صيانة أجهزة القلب','كم فنيًّا نحتاج ليبلغ متوسط توافر الأجهزة الثلاثة ٨٠٪؟'],
[PHONE_EXAMPLE,'phone','إلكترونيات','مقارنة شواحن الآيفون','أيّ شاحن يوصل الآيفون من ٢٠٪ إلى ٨٠٪ في أقصر وقت؟'],
[2,'sun','طاقة شمسية','تحديد عدد الألواح','كم لوحًا نحتاج ليزيد متوسط القدرة على الحمل بمقدار ٥٠ واط على الأقل؟'],
[3,'network','شبكات','سعة منفذ الشبكة','ما أصغر سعة يبقى معها المنفذ دون امتلاء ٩٠٪ من الوقت؟'],
[4,'flow','ماركوف','حالة الجهاز','ما احتمال أن يعمل الجهاز بعد ٢٤ خطوة؟'],
[5,'bolt','طاقة كهربائية','توزيع الأحمال','كيف نوزّع الطلب بين مولّدين بأقل تكلفة؟'],
[6,'clock','صيانة','أوقات أعطال متغيّرة','كيف يتغيّر تقدير التوافر إذا ضاعفنا مدة القياس؟']]
let current=0, cases=[], result=null, model=null, version=0,mode='formula',kind=0,started=false, running=false
$('workflow').innerHTML=stageNames.map((s,i)=>'<div><strong>'+(i+1)+'</strong><div><h3>'+en(s)+'</h3><p>'+stageQuestions[i]+'</p></div></div>').join('')
function guide(){$('guide').showModal()}
function cards(){
 $('cards').innerHTML=examples.map(([id,ic,category,title,desc])=>'<button class="example" onclick="begin('+id+')"><span class="topline"><span class="symbol">'+icon(ic,30)+'</span><small>'+category+'</small></span><strong>'+title+'</strong><p>'+desc+'</p><span class="mini">افتح المثال '+icon('left')+'</span></button>').join('')

}
const section=(name,body)=>'<div class="open-section"><h3>'+name+'</h3>'+body+'</div>'
const reference=(name,body)=>infoLink(name,body)
function words(id,label,hint='',rows=2){return '<label>'+en(label)+'<textarea rows="'+rows+'" id="'+id+'" placeholder="'+hint+'"></textarea></label>'}
function inputs(a){return '<div class="grid">'+a.map(([id,label])=>'<label>'+en(label)+'<input id="'+id+'" type="number" step="any" dir="ltr"></label>').join('')+'</div>'}
const fields={
 variables:['Decision Variable','Lower Bound','Upper Bound',['Type','int','real']],
 constants:['Parameter','Value'],metrics:['Output','Equation'],
 random:['Random Variable',['Distribution','uniform','normal','exp','weibull'],'Lower Bound','Upper Bound'],
 states:['State Variable','Initial Value','Maximum Value'],
 events:['Event',['Clock','rate','fixed','weibull'],'Rate','Enabling Condition','Shape','State Update'],
 constraints:['Constraint'],references:['Output','Reference Value']
}
const labels={int:'Integer',real:'Continuous',uniform:'Uniform',normal:'Normal',exp:'Exponential',weibull:'Weibull',rate:'Exponential',fixed:'Fixed'}
const hints={constants:['power','5'],variables:['hours','1','8'],metrics:['energy','power * hours'],events:['Arrival','','2','q < 10','1.5','q=q+1'],states:['q','0','10'],random:['G','','200','1000'],constraints:['x + y >= demand'],references:['energy','10']}
function removeRow(button,key){
 button.parentElement.remove()
 if(!$(key).children.length)add(key)
 dirty()
}
function add(key,values=[]){
 const row=document.createElement('div')
 row.className='row'
 row.style.setProperty('--n',fields[key].length)
 row.innerHTML=fields[key].map((f,i)=>'<label>'+en(Array.isArray(f)?f[0]:f)+(Array.isArray(f)?
   '<select lang="en" dir="ltr">'+f.slice(1).map(o=>'<option value="'+o+'" '+(values[i]===o?'selected':'')+'>'+labels[o]+'</option>').join('')+'</select>':
   '<input dir="ltr" autocomplete="off" placeholder="'+(hints[key]?.[i]??'')+'" value="'+esc(values[i]??'')+'">')+'</label>').join('')+
   '<button type="button" aria-label="حذف الصف" onclick="removeRow(this,\''+key+'\')">×</button>'
 $(key).append(row)
 if(key==='events'||key==='random'){
  const sel=row.querySelector('select')
  sel.onchange=()=>{
   const cols=row.querySelectorAll('label'),v=sel.value
   if(key==='events'){
    cols[4].hidden=v!=='weibull'
    cols[2].firstChild.textContent=v==='fixed'?'Duration':v==='rate'?'Rate':'Scale'
   }else{
    const [a,b]={uniform:['Lower Bound','Upper Bound'],exp:['Mean',''],normal:['Mean','Standard Deviation'],weibull:['Shape','Scale']}[v]
    cols[2].firstChild.textContent=a;cols[3].firstChild.textContent=b;cols[3].hidden=!b
   }
  }
  sel.onchange()
 }
 return row
}
// A visible blank line is a place to type, never a model component.
function filledRows(key){
 return Array.from($(key).children).filter(row=>Array.from(row.querySelectorAll('input')).some(x=>!x.closest('label').hidden&&x.value.trim()))
}
function group(key,title){return '<div class="group"><div id="'+key+'"></div><button class="link" onclick="add(\''+key+'\').querySelector(\'input\').focus();dirty()">＋ '+title+'</button></div>'}
const choices=[
 ['formula','calc','Equations / Monte Carlo','احسب المخرجات من المعادلات. أضف مدخلات عشوائية لتكرار التجربة مع عينات مختلفة.'],
 ['events','clock','Discrete-Event Simulation','تتبّع تغيّر الحالة عند كل حدث، مثل عطل جهاز أو اكتمال إصلاحه.'],
 ['markov','flow','Markov Chain','احسب احتمالات الحالات بعد عدد محدّد من الخطوات باستخدام مصفوفة الانتقال.']
]
const modeButtons=choices.map(([v,ic,h,p])=>'<button class="choice" id="mode-'+v+'" onclick="selectMode(\''+v+'\')"><span class="symbol">'+icon(ic,26)+'</span><strong>'+en(h)+'</strong><p>'+p+'</p></button>').join('')
const equationHelp=infoLink('دليل كتابة المعادلات','<p>استخدم رمزًا مختلفًا لكل متغيّر. لحساب طاقة مضخة من قدرتها وزمن تشغيلها، أدخل المعادلة التالية.</p><code>power * hours</code><p>استخدم نجمة للضرب ونجمتين للأس. يمكنك أيضًا استخدام المقارنات والدوال التالية.</p><code>min(a,b)   max(a,b)   abs(x)   sqrt(x)   log(x)   exp(x)   sin(x)   cos(x)   where(x>0,a,b)</code>')
const panels=[
[1,'problem','','سمِّ النظام، وحدّد ما يدخل في نطاق دراستك وما تفترضه عن طريقة عمله.',
 '<label>'+en('Model Name')+'<input id="title" required placeholder="اسم النموذج"></label>'+
 words('description','System Boundaries & Assumptions','ما الذي يشمله النموذج؟ ما الذي ستستبعده؟ وما وحدات القياس؟',3)],
[1,'known','ما القيم الثابتة؟ وأيّها يتغيّر من تجربة إلى أخرى؟','أدخل القيم المعروفة، واختر توزيعًا للمدخلات العشوائية إن وجدت. اترك الصفوف التي لا تحتاجها فارغة.',
 '<div class="hint" id="knownhint"></div>'+group('constants','إضافة ثابت')+section(en('Random-Number Generation and Distribution Sampling'),'<p>يأخذ المحاكي عينة مستقلة من كل توزيع في كل تكرار.</p>'+group('random','إضافة توزيع'))],
[1,'laws','ماذا تريد أن تقيس؟ وكيف تحسبه؟','اكتب رمزًا لكل مخرج ومعادلة حسابه. يمكنك استخدام متغيّر لم تحدّد قيمته بعد.',
 '<div class="hint" id="metrichelp"></div>'+group('metrics','إضافة مخرج')+equationHelp],
[2,'type','','اختر طريقة الحساب التي تمثّل سلوك النظام. ستظهر إعدادات الطريقة المختارة فقط.',
 '<div class="choices">'+modeButtons+'</div><div id="modehint"></div>'],
[2,'state','كيف تصف حالة النظام عند بدء المحاكاة؟','أعطِ كل حالة رمزًا وقيمة ابتدائية وحدًّا أعلى. الحد الأدنى للحالة صفر.',group('states','إضافة حالة')],
[2,'rules','ما الأحداث التي تغيّر حالة النظام؟','لكل حدث، حدّد متى يمكن أن يقع، ومدة انتظاره أو معدّله، وكيف تتغيّر الحالة بعده.',
 group('events','إضافة حدث')+infoLink('دليل توقيت الأحداث وشروط وقوعها','<h3>'+en('Generalized Semi-Markov Processes')+'</h3><p>أدخل معدلًا غير سالب للتوزيع الأُسّي، أو مدة موجبة للزمن الثابت. يتطلّب توزيع ويبل معاملَي الشكل والمقياس. يتفعّل الحدث عندما تكون قيمة شرطه موجبة. افصل تحديثات الحالات بفاصلة منقوطة.</p><code>q=q+1; busy=1</code><p>تحتفظ الساعات غير الأُسّية المفعّلة بزمنها المتبقي. تُنفَّذ الأحداث المتزامنة حسب ترتيب الصفوف.</p>')],
[2,'chain','ما احتمال الانتقال من كل حالة إلى الحالات الأخرى؟','خصّص صفًا لكل حالة وافصل الاحتمالات بفواصل. يجب أن يكون مجموع كل صف واحدًا. يبدأ ترقيم الحالات من الصفر.',
 '<label>'+en('Transition Matrix')+'<textarea id="matrix" dir="ltr" rows="4" placeholder="0.9,0.1&#10;0.4,0.6"></textarea></label>'+inputs([['initial','Initial State'],['chainSteps','Number of Steps']])+'<small>استخدم الرمز '+en('state')+' في المعادلة للدلالة على الحالة النهائية.</small>'],
[2,'experiment','كيف ستضبط المحاكاة وتقيس دقّتها؟','حدّد عدد التكرارات ومستوى الثقة. تستطيع البدء بالقيم المقترحة ومراجعة الدقة بعد التشغيل.',
 '<div id="timefields">'+inputs([['duration','Run Length'],['warmup','Warm-up Period']])+'</div>'+inputs([['runs','Number of Replications'],['confidence','Confidence Level'],['precision','Target Half-Width'],['seed','Random Seed']])+'<small>أدخل مستوى الثقة كنسبة بين ٠٫٥ و١، مثل ٠٫٩٥. عدد التكرارات ثابت بين ٣٠ و٣٠ ألفًا. يستخدم المحاكي الدقة المطلوبة لتقدير عدد التكرارات لتجربة لاحقة.</small>'+words('mid','Method Selection','لماذا اخترت هذه الطريقة لتمثيل النظام؟')],
[3,'validation','','اختبر حالة تعرف نتيجتها وقارنها بحساب يدوي. لتقييم تمثيل الواقع، قارن المخرجات بقياسات مستقلة إن توفرت.',
 '<div id="testInputs"></div>'+section(en('Validation Data'),'<p>أدخل متوسطًا مرجعيًا للمقارنة إذا توفر لديك قياس مستقل.</p>'+group('references','إضافة قياس مرجعي'))+'<div id="verifyPane"></div>'+words('manual','Verification Notes','وثّق حسابك اليدوي وما تحققت منه وما لم تختبره.')],
[4,'design','','أدخل قيم النظام قبل التغيير، ثم جرّب القيم الجديدة في سيناريو آخر. إذا أردت قياس أثر عامل واحد، غيّر قيمته وحدها.',
 '<div id="scenarioEditor"></div>'],
[5,'analysis','','قارن النتائج على الرسم. راجع مقدار الفرق وفترة الثقة له، وتابع استقرار التقدير مع زيادة التكرارات.',
 '<div id="analysisPane"></div>'],
[6,'optChoice','','اختر ما تريد تقليله أو زيادته وحدّد القيود، أو اكتفِ بمقارنة السيناريوهات التي جرّبتها.',
 '<div class="choices duo"><button class="choice" onclick="go(&quot;bounds&quot;)"><span class="symbol">'+icon('flow',26)+'</span><strong>ابدأ التحسين</strong><p>حدّد متغيرات القرار والهدف والقيود للبحث عن أفضل خيار.</p></button><button class="choice" id="studyOnly" onclick="finishStudy()"><span class="symbol">'+icon('bars',26)+'</span><strong>تقرير المقارنة</strong><p>اعرض تقرير التجارب واكتفِ بالمقارنة.</p></button></div>'],
[6,'bounds','ما المتغيرات التي تستطيع التحكّم فيها؟','أدخل رمز كل متغيّر وأصغر وأكبر قيمة مسموحة له. استخدم أعدادًا صحيحة للأفراد والمعدات وقيمًا مستمرة للكميات القابلة للتجزئة.',
 '<div id="tokens"></div>'+group('variables','إضافة متغيّر قرار')+'<small>إذا تركت المتغيّرات فارغة سيقيّم المحاكي القيم الثابتة فقط.</small>'],
[6,'goal','ما القيمة التي تريد تقليلها أو زيادتها؟','اختر اتجاه التحسين، ثم اكتب دالة الهدف أو اختر رمزًا من الرموز المتاحة.',
 '<div id="chips" class="inline"></div><div class="inline"><label>'+en('Direction')+'<select id="sense" dir="ltr" lang="en"><option value="min">Minimize</option><option value="max">Maximize</option></select></label><label style="flex:2">'+en('Objective Function')+'<input dir="ltr" placeholder="energy" id="objective"></label></div><label>'+en('Objective Name')+'<input id="label1" placeholder="اسم الهدف في التقرير"></label>'+equationHelp],
[6,'limit','ما الشروط التي يجب أن يحققها القرار؟','إذا كان لديك هدف ثانٍ، حدّد له حدًّا إلزاميًا. سيبحث المحاكي عن أفضل قيمة للهدف الأول ضمن هذه الشروط.',
 '<label class="tint"><input type="checkbox" id="dual">تطبيق حدّ إلزامي على الهدف الثاني</label><div id="second"><label>'+en('Secondary Objective')+'<input id="label2" placeholder="اسم المقياس في التقرير"></label><div class="grid"><label>'+en('Performance Measure')+'<input dir="ltr" placeholder="availability" id="objective2"></label><label>'+en('Condition')+'<select id="sense2" dir="ltr"><option value="max">≥ Minimum</option><option value="min">≤ Maximum</option></select></label><label>'+en('Threshold')+'<input type="number" step="any" id="threshold" dir="ltr"></label></div><small>أدخل ٠٫٨ لتمثيل ٨٠٪ إذا كان المقياس بين صفر وواحد. يُطبّق الحد عند تفعيله فقط.</small></div>'+section(en('Additional Constraints'),'<p>اكتب شرطًا واحدًا في كل صف، مثل '+en('x + y >= demand')+'.</p>'+group('constraints','إضافة قيد'))],
[6,'review','هل تعكس هذه الإعدادات القرار الذي تريد اتخاذه؟','راجع الهدف والمتغيّرات والحدود والقيود قبل بدء البحث.', '<div id="summary"></div>'],
[7,'results','','قارن الخيارات على الرسوم وتحقّق من استيفاء القيود. وثّق أسباب القرار وحدود تطبيقه قبل طباعة التقرير.',
 '<div id="report"></div><div class="report-notes">'+words('defense','Assumptions & Limitations','ما الافتراضات التي يستند إليها الاستنتاج؟')+words('final','Interpretation','متى يمكن أن يتغيّر القرار؟')+'</div><div class="actions downloads"><button onclick="save(true)">'+icon('save')+'تنزيل البيانات</button><button onclick="printReport()">'+icon('print')+'طباعة التقرير</button></div>']
]
$('panels').innerHTML=panels.map(([stage,id,h,p,html],i)=>'<section hidden id="'+id+'"><div class="sub"></div><h2 tabindex="-1">'+h+'</h2><p class="intro">'+p+'</p>'+
 (panels[i-1]?.[0]!==stage?'<div class="stage-example"><span>'+icon('bulb',18)+'مثال</span><span class="example-copy"></span></div>':'')+html+'</section>').join('')

const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
const fmt=x=>typeof x==='number'?Number(x.toPrecision(7)):typeof x==='boolean'?(x?'نعم':'لا'):x==null?'—':typeof x==='object'?JSON.stringify(x,(k,v)=>typeof v==='number'?+v.toPrecision(6):v):x
const pre=x=>'<pre>'+esc(JSON.stringify(x,null,2))+'</pre>',msg=(x,w=false)=>'<div class="notice '+(w?'warn':'')+'">'+esc(x)+'</div>'
const table=(headers,rows)=>'<div class="table"><table><thead><tr>'+headers.map(x=>'<th>'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(x=>'<td>'+esc(fmt(x))+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
const numbers=['duration','warmup','chainSteps','initial','runs','confidence','precision','seed','threshold']
const strings=['title','description','sense','objective','sense2','objective2','label1','label2','manual','mid','defense','final']
function dirty(scope='core'){
 version++;result=null;model=null;$('report').innerHTML='';$('status').innerHTML=''
 if(scope!=='goal'&&current!=='bounds'&&current!=='goal'&&current!=='limit'||scope==='reset')clearStudy(scope)
}
$('pages').oninput=e=>{
 if(['defense','final','manual','mid'].includes(e.target.id)||e.target.closest('#verifyPane,#testInputs,#scenarioEditor,#analysisPane,#report'))return
 dirty(e.target.closest('#goal,#limit')?'goal':'core')
}
$('dual').onchange=()=>$('second').classList.toggle('active-limit',$('dual').checked)
$('second').addEventListener('input',()=>{ $('dual').checked=true;$('dual').onchange() })
function load(c){
 $('charge').hidden=true
 $('phoneOptions')?.remove()
 dirty('reset');c={...cases[0],threshold:.8,sense2:'max',label1:'الهدف الأول',label2:'الهدف الثاني',...c}
 for(let k of [...numbers,...strings])$(k).value=c[k==='chainSteps'?'steps':k]??''
 $('dual').checked=!!c.objective2;$('dual').onchange()
 $('matrix').value=c.matrix.map(r=>r.join(',')).join('\n')
 for(let k in fields){
  $(k).innerHTML=''
  if(k==='events'){for(let e of c.events)add(k,[e.name,e.clock,e.value,e.enabled??1,e.shape??1,Object.entries(e.set).map(([s,v])=>s+'='+v).join(';')])}
  else if(k==='constraints'){for(let g of c.constraints)add(k,[g])}
  else for(let [name,v] of Object.entries(c[k]||{}))add(k,[name,...(Array.isArray(v)?v:[v])])
 }
 for(const k in fields)if(!$(k).children.length)add(k)
 focusWanted=true
 initStudy(c);switchTo(c)
}
function num(s){if(String(s).trim()===''||!Number.isFinite(+s))throw Error('أكمل القيم العددية');return +s}
function read(check=true){
 const c={}
 for(let k of strings)c[k]=$(k).value.trim()
 for(let k of numbers)c[k==='chainSteps'?'steps':k]=k==='threshold'&&!$('dual').checked?0:num($(k).value)
 if(!$('dual').checked)c.objective2=''
 if(check&&(!c.objective||($('dual').checked&&!c.objective2)))throw Error('أدخل معادلة كل هدف في مرحلة التحسين')
 c.matrix=mode!=='markov'?[]:$('matrix').value.trim().split('\n').filter(x=>x.trim()).map(r=>r.split(',').map(x=>x.trim()))
 for(let k in fields){
  if(mode!=='events'&&(k==='events'||k==='states')){c[k]=k==='events'?[]:{};continue}
  let data=Array.from(filledRows(k),r=>Array.from(r.querySelectorAll('input,select'),x=>x.value.trim()))
  if(data.some(x=>!x[0]))throw Error('أكمل اسم المتغيّر في الصف الذي بدأت تعبئته.')
  if(k==='constraints'){c[k]=data.flat().map(g=>g.replaceAll('≥','>=').replaceAll('≤','<='));continue}
  if(new Set(data.map(r=>r[0])).size!==data.length)throw Error('تكرار في الأسماء')
  if(k==='events'){c[k]=data.map(([name,clock,value,en,shape,set])=>({name,clock,value,enabled:en||'1',shape:num(shape||1),set:Object.fromEntries(set.split(';').filter(x=>x.trim()).map(s=>{let i=s.indexOf('=');if(i<1)throw Error('اكتب تحديث الحالة بصيغة q=q+1');return [s.slice(0,i).trim(),s.slice(i+1).trim()]}))}));continue}
  c[k]=Object.fromEntries(data.map(([name,a,b,d])=>[name,k==='variables'?[num(a),num(b),d]:k==='states'?[num(a),num(b)]:k==='random'?[a,num(b),num(d||0)]:k==='metrics'?a:num(a)]))
 }
 return c
}
function fail(e){$('status').innerHTML=msg(e.message,true);window.scrollTo(0,0)}
function save(full){try{if(full&&!result)throw Error('شغّل النموذج أولًا');let c={...read(false),study:saveStudy()},a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(full?{model:c,result,experiments:studyData,verification:checkEvidence()}:c,null,2)],{type:'application/json'}));a.download=full?'simulation-results.json':'engineering-model.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}catch(e){fail(e)}}
$('export').onclick=()=>save(false)
$('import').onchange=async e=>{try{let c=JSON.parse(await e.target.files[0].text());kind=0;load(c.model||c);e.target.value=''}catch(e){fail(e)}}
const traceTable=tr=>table(['الزمن','الحدث','الحالة قبله','الساعات قبل القفزة'],tr.map(r=>[r.time,r.event,r.before,r.clocks]))
const ar={events:'Discrete-Event Simulation',markov:'Markov Chain',formula:'Equations',sampling:'Distribution Sampling',replications:'Independent Replications',analytic:'Analytical Comparison',enumeration:'حصر شامل',hybrid:'بحث تفاضلي وتحسين محلي',evolution:'تطور تفاضلي',single:'تقييم ثابت',validation:'تحقق مستقل',integer:'صحيحة',mixed:'مختلطة',continuous:'مستمرة',evaluation:'تقييم فقط',stochastic:'عشوائية',affine:'خطية',general:'عامة','pareto-search':'بحث تقريبي عن جبهة باريتو',MILP:'تحسين خطي'}
function render(c,r){
 const f=r.solution,exact=f.exact?.window
 let out='<div id="visualReport"></div>'
 out+=reference('كيف اختار المحرك الحل؟','<p>'+r.plan.map(k=>ar[k]||k).join(' ← ')+'</p><p>'+r.structure.map(k=>ar[k]||k).join(' · ')+' · عدد البدائل '+r.evaluated+' · الزمن بالثواني '+fmt(r.seconds)+'</p>')
 if(!r.converged)out+=msg('البحث تقريبي أو توقف قبل تأكيد التقارب. افحص الحدود وزد دقة البحث قبل الاعتماد.',true)
 if(r.applied_constraints.length)out+=reference('هوامش القيود',table(['القيد','الهامش','مستوفى'],r.applied_constraints.map((g,i)=>[g,f.residuals[i],(c.objective2&&i===f.residuals.length-1)?secondaryOK(c,f):f.residuals[i]>=-1e-7])))
 if(c.objective2)out+=msg(c.label2+' '+(c.sense2==='max'?'≥ ':'≤ ')+c.threshold+' · '+(secondaryOK(c,f)?'الحد مستوفى':'الحد غير مستوفى'),!secondaryOK(c,f))
 if(f.threshold_supported==null&&!f.exact&&r.seed&&c.objective2&&f.intervals[c.objective2]){let [,lo,hi]=f.intervals[c.objective2];if(lo<=c.threshold&&hi>=c.threshold)out+=msg('فترة الثقة تشمل الحد الإلزامي. لا تكفي النتيجة لإثبات الالتزام الإحصائي.',true)}
 if(f.threshold_supported===false)out+=msg('التقدير وحده لا يثبت تحقق الحد. راجع فترة الثقة وزد عدد التكرارات.',true)
 if(f.exact)out+='<p>اعتمد القرار على المتوسط التحليلي للفترة المحددة. استُخدمت عينة مستقلة للتحقق.</p>'
 out+=reference('المخرجات والتحقق',table(['المخرج','متوسط التحقق','الأدنى','الأعلى','التحليلي','المستقر','الخطأ المطلق'],Object.entries(f.intervals).map(([k,v])=>[k,v[0],r.seed?v[1]:null,r.seed?v[2]:null,exact?.metrics[k],f.exact?.steady?.metrics[k],r.errors[k]])))
 if(r.seed)out+='<p>مستوى الثقة '+fmt(c.confidence*100)+'٪ لكل مخرج على حدة. البذرة المستقلة '+r.seed+' . القرار المبني على متوسط عينة لا يضمن تحقق القيد احتماليًا.</p>'
 if(r.tests.length)out+=reference('فحص المولد والتوزيعات',table(['المتغير','المتوسط النظري','التجريبي','الانحراف النظري','التجريبي','KS p','الارتباط'],r.tests.map(t=>[t.name,t.expected,t.mean,t.theoretical_sd,t.sd,t.KS,t.lag])))
 if(f.convergence)for(let k in f.intervals)out+=reference('التقارب • '+esc(k),table(['التكرارات','المتوسط','الأدنى','الأعلى'],f.convergence.map(z=>[z.n,...z.values[k]]))+'<p>عدد التكرارات التقديري لتجربة لاحقة عند الدقة المختارة '+f.suggested[k]+'</p>')
 if(r.pilot.length)out+=reference('حساسية التهيئة والمدة','<p>تجربة استطلاعية حتى ٣٠٠ تكرار. قارن المتوسطات والفواصل قبل اعتماد التشغيل المستقر. زيادة التهيئة تغيّر سؤال التجربة إذا كان المطلوب يوم التشغيل الأول.</p>'+table(['التهيئة','المدة','المخرج','المتوسط','الأدنى','الأعلى'],r.pilot.flatMap(z=>Object.entries(z.values).map(([k,v])=>[z.warmup,z.duration,k,...v]))))
 if(f.trace.length)out+=reference('تتبع الحالة',c.matrix.length?table(['الخطوة','التحليلي','التجريبي'],f.trace.map(a=>[a.step,a.exact,a.simulation])):traceTable(f.trace))
 out+=reference('الطرق والبدائل وتكلفة البحث',table(['الطريقة','الهدف الأول','مستوفى','اكتمال'],r.methods.map(x=>[ar[x.method]||x.method,x.objective,x.feasible,x.success]))+table(['القرار','الهدف الأول','الهدف الثاني','مستوفى','الأحداث أو الخطوات'],r.candidates.map(a=>[a.x,a.objective,a.secondary,a.feasible,a.events]))+'<p>تطور أفضل هدف أول حسب ترتيب الفحص. يعرض الجدول حتى ١٠٠ بديل.</p>')
 out+=reference('تفاصيل النموذج والافتراضات',pre(c))
 $('report').innerHTML=out+evidenceHTML()
 paintResults(c,r)
}
async function run(){
 if(running)return
 const v=version,from=current
 try{
  const c=read()
  setBusy(true,'جارٍ فحص البدائل واختبار القرار…')
  const response=await postModel(c)
  if(v!==version||from!==current||$('workspace').hidden)return
  model=c;result=response;render(c,response);go('results')
 }catch(e){if(v===version)fail(e)}finally{setBusy(false)}
}
$('run').onclick=()=>run()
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
 if(!$('charge').hidden){location.assign('/');return}
 setFocusView(false)
 delete document.body.dataset.stage
 $('home').hidden=false;$('workspace').hidden=true;$('export').hidden=true;$('open').hidden=false;$('status').innerHTML=''
 if(started){$('continue').hidden=false;$('try').hidden=true}
 window.scrollTo(0,0)
}
function enter(){$('home').hidden=true;$('workspace').hidden=false;$('export').hidden=false;$('open').hidden=true}
function begin(i,phone=phoneStudies[0]){
 if(!cases.length)return
 kind=i
 if(i===PHONE_EXAMPLE)startPhoneExample(phone)
 const c=structuredClone(cases[i]);if(!i)c.title=''
 load(c)
}
function switchTo(c){
 started=true;enter()
 $('resume').hidden=!kind
 $('knownhint').textContent=['في مثال المضخة، أدخل القدرة بالكيلوواط كثابت إذا كانت معلومة. اترك عدد ساعات التشغيل متغيّرًا إذا كنت تريد تجربة أكثر من مدة.','عدد الأجهزة، ومتوسط ساعات التشغيل قبل العطل، ومتوسط ساعات الإصلاح. عند تغيير عدد الأجهزة حدّث أعلى قيمة لحالة الأعطال أيضًا.','قيمة الحمل المطلوب وقدرة اللوح بالواط. حدّد نطاق الإشعاع من المدخلات العشوائية.','معدّل الوصول ومعدّل الخدمة بوحدة زمن واحدة.','تعتمد هذه الحالة على مصفوفة انتقال فقط. تابع دون إضافة معاملات.','الطلب الكلي المطلوب توزيعه بين المولدات.','زمن العطل والإصلاح محددان داخل أحداث المحاكاة.','اختر بداية الشحن ونهايته بين ٠٫٢٠ و٠٫٨٠. اترك التوزيعات فارغة لاستخدام منحنيات الشحن المنشورة.'][kind]
 $('metrichelp').textContent=['في مثال المضخة، اضرب القدرة بالكيلوواط في عدد ساعات التشغيل لحساب الطاقة بالكيلوواط ساعة. إذا أردت تحسين دالة مباشرة دون تجربة، اترك المخرجات فارغة.','التوافر هو الجزء العامل من الأجهزة، وطول الطابور هو عدد الأجهزة المعطلة التي تنتظر فنيًا.','الهامش هو القدرة المتولدة بعد طرح الحمل. يقيس المخرج الثاني نسبة حالات العجز.','المخرج الأول هو نسبة الوقت دون امتلاء المنفذ. المخرج الثاني متوسط عدد الطلبات في النظام.','الناتج يساوي واحدًا عندما يكون الجهاز سليمًا في نهاية التجربة.','تمثل المعادلة تكلفة المولد الأول مضافًا إليها ضعف مربع حمل المولد الثاني.','يكون الجهاز متاحًا عندما تكون حالة الانشغال صفرًا.','نحسب زمن الشحن بالدقائق من جزأين للمنحنى، قبل ٥٠٪ وبعدها. يمثّل كل رقم في متغيّر القرار شاحنًا محدّدًا.'][kind]
 if(kind===PHONE_EXAMPLE)showPhoneOptions()
 selectMode(c.events.length?'events':c.matrix.length?'markov':'formula',true)
 go('problem')
}
function selectMode(m,initial=false){
 mode=m
 for(let [v] of choices){let b=$('mode-'+v);b.classList.toggle('chosen',v===m);b.setAttribute('aria-pressed',String(v===m))}
 $('modehint').innerHTML='<div class="hint">'+({formula:'لن تحتاج إلى إدخال حالات أو أحداث. تحقّق من قيمة المعادلة، ثم قارن البدائل.',events:'ستحدّد الحالة الابتدائية، ثم توقيت الأحداث وكيف تُحدّث الحالة.',markov:'سنقارن تكرار الحالة النهائية بالاحتمال النظري المستخرج من المصفوفة.'})[m]+'</div>'
 if(!initial){dirty();progress()}
}
function route(){return panels.filter(([,id])=>{
 if(['rules','state'].includes(id))return mode==='events'
 if(id==='chain')return mode==='markov'
 if(id==='experiment')return mode!=='formula'||filledRows('random').length>0
 return true
})}
function summary(){
 const c=read()
 const rows=[['problem','Model',c.title],['laws','Outputs',Object.keys(c.metrics).join(' , ')||'دالة الهدف مباشرة'],['type','Simulation Method',choices.find(q=>q[0]===mode)[2]],['bounds','Decision Variables',Object.entries(c.variables).map(([k,v])=>k+' ∈ ['+v[0]+', '+v[1]+']').join(' · ')||'تقييم ثابت'],['goal',c.sense==='min'?'Minimize':'Maximize',c.objective]]
 if(c.objective2)rows.push(['limit',c.label2||'الحد الإلزامي',c.objective2+(c.sense2==='max'?' ≥ ':' ≤ ')+c.threshold])
 if(c.constraints.length)rows.push(['limit','Constraints',c.constraints.join('  /  ')])
 $('summary').innerHTML=rows.map(([to,k,v])=>'<div class="stepsum"><div><small>'+esc(k)+'</small><strong dir="auto">'+esc(v)+'</strong></div><button class="plain link" onclick="go(\''+to+'\')">تعديل</button></div>').join('')

}
function progress(){
 const seq=route(),i=seq.findIndex(q=>q[1]===current)
 if(i<0)return
 const stage=seq[i][0],sub=seq.filter(q=>q[0]===stage),j=sub.findIndex(q=>q[1]===current)
 setFocusView(focusWanted&&stage!==7)
 writePrompt(stage,j,sub)
 $('focusAgain').hidden=stage===7
 $('studyOnly').hidden=!studyData
 $('optChoice').querySelector('.duo').classList.toggle('single',!studyData)
 drawSteps(stage)
 $('next').hidden=['review','optChoice'].includes(current)
 $('run').hidden=current!=='review'
 const dest=current==='type'&&mode==='formula'&&!symbols('metrics').length?'bounds':seq[i+1]?.[1]
 const caption=current==='design'?'شغّل التجارب':current==='results'?'نموذج جديد':'التالي'
 $('next').title=nextSteps[dest]||caption
 $('next').innerHTML=caption+icon('left')
 $('back').innerHTML=icon('right')+'السابق'
 $('resume').hidden=!kind||stage>=3
 document.body.dataset.stage=stage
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
  b.onclick=()=>{if(!symbols('variables').includes(name)){if(!filledRows('variables').length)$('variables').replaceChildren();add('variables',[name,'','','real']);dirty();$('variables').lastChild.querySelectorAll('input')[1].focus()}b.remove();if(!buttons.children.length)box.remove()}
  buttons.append(b)
 }
 $('tokens').append(box)
}
function symbols(key){return filledRows(key).map(r=>r.querySelector('input').value.trim()).filter(Boolean)}
function go(id){
 try{
 if(id==='review')summary()
 if(id==='results'){
  $('results').querySelector('.sub').dataset.title=$('title').value
  if(kind===PHONE_EXAMPLE)linkPhoneComparison()
 }
 current=id
 for(let [,key] of panels)$(key).hidden=key!==id
 $('status').innerHTML='';$('timefields').hidden=mode!=='events'
 if(id==='goal'){
  $('objective').placeholder=symbols('metrics')[0]||symbols('variables')[0]||'energy'
  $('chips').replaceChildren()
  for(let name of [...symbols('metrics'),...symbols('variables'),...symbols('constants')]){
   let b=document.createElement('button');b.className='chip';b.textContent=name;b.onclick=()=>{$('objective').value=name;dirty()};$('chips').append(b)
  }
 }
 if(id==='bounds'){
  let names=symbols('metrics')
  $('tokens').innerHTML=names.length?'<p>المخرجات المعرّفة حتى الآن</p><code>'+esc(names.join('  ·  '))+'</code>':'';suggestDecisions()
 }
 progress()
 if(id==='validation'){showTestInputs();drawVerification()}
 if(id==='design'){showDesign();updateExample(4)}
 if(id==='analysis')showAnalysis()
 focusHeading()
 requestAnimationFrame(placeMove)

 }catch(e){fail(e)}
}
function jump(stage){
 if(stage===7&&!result&&current==='review')return run()
 if(stage===7&&!result){
  if(studyData)return finishStudy()
  if(kind&&model===null&&$('objective').value.trim())return run()
  return go('design')
 }
 if(stage===5&&!studyData)return go('design')
 let target=route().find(q=>q[0]===stage);if(target)go(target[1])
}
function back(){if(current==='bounds'&&mode==='formula'&&!symbols('metrics').length)return go('type');if(current==='results'&&result?.studyOnly)return go('analysis');let list=route(),i=list.findIndex(q=>q[1]===current);if(i<=0)home();else go(list[i-1][1])}
async function next(){
 try{
 if(current==='design')return await runStudy()
 if(current==='analysis'&&!studyData)return go('design')
 if(current==='results')return begin(0)
 if(current==='problem'&&!$('title').value.trim())throw Error('أدخل اسمًا للنموذج ليسهل تمييزه عند الحفظ.')
 if(current==='type'&&mode==='formula'&&!symbols('metrics').length)return go('bounds')
 if(current==='type'&&mode!=='formula'&&!symbols('metrics').length){go('laws');throw Error('أضف مخرجًا تريد قياسه في المحاكاة قبل المتابعة.')}
 if(current==='type'&&mode==='markov'&&filledRows('random').length)throw Error('تتطلب مصفوفة ماركوف مدخلات ثابتة. عدّل المدخلات في النمذجة أو استخدم الأحداث.')

 if(current==='laws'&&filledRows('metrics').some(row=>!row.querySelectorAll('input')[1].value.trim()))throw Error('أكمل معادلة المخرج أو احذف الصف الفارغ.')
 if(current==='experiment'&&(!Number.isInteger(+$('runs').value)||+$('runs').value<30||+$('runs').value>30000||+$('confidence').value<=.5||+$('confidence').value>=1))throw Error('اختر عددًا صحيحًا من ٣٠ إلى ٣٠ ألف تكرار، ومستوى ثقة بين ٠٫٥ و١ دون الطرفين.')
 if(current==='bounds'&&Object.values(read(false).variables).some(([a,b,t])=>a>b||(t==='int'&&(!Number.isInteger(a)||!Number.isInteger(b)))))throw Error('راجع حدود القرار ونوعه. الحد الأدنى لا يتجاوز الأعلى، والحدود الصحيحة لا تقبل كسورًا.')
 if(current==='state'&&!filledRows('states').length)throw Error('أضف حالة واحدة على الأقل.')
 if(current==='rules'&&!filledRows('events').length)throw Error('أضف حدثًا واحدًا على الأقل.')
 if(current==='chain'&&!$('matrix').value.trim())throw Error('أدخل مصفوفة الانتقال.')
 if(current==='limit'&&$('dual').checked&&!$('objective2').value.trim())throw Error('حدّد المقياس الذي تود تطبيق الحد الإلزامي عليه.')
 if(current==='goal'&&!$('objective').value.trim())throw Error('اختر رمزًا أو اكتب معادلة الهدف.')
 if(current!=='review'&&current!=='problem')read(false)
 let list=route(),i=list.findIndex(q=>q[1]===current);go(list[i+1][1])
 }catch(e){fail(e)}
}
function printReport(){
 const info=document.createElement('div')
 info.className='printNarrative'
 info.textContent=[$('title').value,$('description').value,$('defense').value,$('final').value].filter(Boolean).join('\n')
 $('report').prepend(info)
 window.addEventListener('afterprint',()=>info.remove(),{once:true})
 window.print()
}
initStudio()
$('resume').onclick=()=>run()
$('title').addEventListener('input',()=>{if(current==='problem'&&!kind)updateExample(1)})
fetch('/cases.json').then(r=>r.json()).then(data=>{cases=data;cards();$('start').disabled=false;chargingStudy()}).catch(fail)

