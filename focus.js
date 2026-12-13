'use strict'
// RTL prose and LTR engineering terminology are kept in separate text runs.
const stageNames = ['Modeling','Discrete-Event Simulation','Verification & Validation','Experimental Design',
  'Simulation-Output Analysis','Optimization','Results & Reporting']
const stageShort = ['Modeling','DES','V&V','Design','Analysis','Optimization','Results']
const stageQuestions = [
  'ما النظام الذي تريد دراسته؟ وما الذي يحدّد سلوكه؟',
  'كيف يتغيّر النظام مع الزمن؟ وما الذي يغيّر حالته؟',
  'هل الحسابات صحيحة؟ وإلى أي مدى يمثّل النموذج الواقع؟',
  'ماذا سيحدث لو غيّرت أحد مدخلات النظام؟',
  'ما أثر التغيير؟ وما مدى دقة تقديرك لهذا الأثر؟',
  'ما هدفك؟ وما أفضل قرار يحقّقه ضمن القيود؟',
  'ما القرار الذي تدعمه النتائج؟ وما الدليل عليه؟'
]
const en = text => '<bdi dir="ltr" lang="en">'+text+'</bdi>'
const stepTerms={
  problem:'Model Formulation',known:'Model Parameters',laws:'Governing Laws & Outputs',
  type:'Simulation Method',state:'System States',rules:'Events & Clocks',chain:'Transition Matrix',
  experiment:'Simulation Settings',validation:'Verification & Validation',design:'Experimental Design',
  analysis:'Simulation-Output Analysis',optChoice:'Problem Formulation',bounds:'Decision Variables & Bounds',
  goal:'Objective Function',limit:'Constraints',review:'Optimization Review',results:'Results & Reporting'
}
const nextSteps={
  known:'المدخلات',laws:'المعادلات',type:'المحاكاة',state:'الحالات',rules:'الأحداث',chain:'مصفوفة الانتقال',
  experiment:'إعدادات التشغيل',validation:'التحقق',design:'تصميم التجارب',analysis:'تحليل النتائج',
  optChoice:'التحسين',bounds:'متغيرات القرار',goal:'الهدف',limit:'القيود',review:'المراجعة'
}
let focusWanted = false, previousTheme = ''
function setFocusView(active){
  if(active===document.body.classList.contains('focus-mode'))return
  if(active){
    previousTheme=document.documentElement.dataset.theme||'dark'
    document.documentElement.dataset.theme='dark'
  }else if(previousTheme){
    document.documentElement.dataset.theme=previousTheme
    previousTheme=''
  }
  document.body.classList.toggle('focus-mode',active)
  for(const region of [document.querySelector('header'),$('home'),document.querySelector('footer')]){
    region.toggleAttribute('inert',active)
    if(active)region.setAttribute('aria-hidden','true')
    else region.removeAttribute('aria-hidden')
  }
  // Render the actual home screen as an inert backdrop while editing.
  $('home').hidden=!active
}
function toggleFocus(){
  focusWanted=!document.body.classList.contains('focus-mode')
  setFocusView(focusWanted)
  progress()
  focusHeading()
}
function focusHeading(){
  const h=$(current)?.querySelector('h2')
  if(h)h.focus({preventScroll:true})
  window.scrollTo(0,0)
}
function drawSteps(stage){
  const focus=document.body.classList.contains('focus-mode')
  $('steps').innerHTML=stageNames.map((title,k)=>{
    const n=k+1,on=n===stage,upcoming=n===stage+1
    const done=n<stage&&(n===3?!!checkEvidence():n===4||n===5?!!studyData:n===6?!!result&&!result.studyOnly:true)
    const distant=focus&&!on&&!upcoming
    const cls=[on?'on':'',done?'done':'',upcoming?'upcoming':'',distant?'distant':''].join(' ')
    const name='<span class="long-name">'+en(title)+'</span><span class="short-name">'+en(stageShort[k])+'</span>'
    const line=k?'<i aria-hidden="true" class="'+(done?'done ':'')+(focus&&!upcoming?'soft-link':'')+'"></i>':''
    const action=focus?' disabled '+(distant?'aria-hidden="true"':''):' onclick="jump('+n+')"'
    return line+'<button type="button" class="'+cls+'" aria-label="'+n+' '+title+'" aria-current="'+(on?'step':'false')+'"'+action+'><strong dir="ltr">'+(done?'✓':String(n).padStart(2,'0'))+'</strong><span class="step-copy">'+name+'</span></button>'
  }).join('')
}
function updateExample(stage){
  const example=$(current)?.querySelector('.stage-example')
  if(!example)return
  const text=exampleFor(stage)
  example.hidden=!text
  example.querySelector('.example-copy').textContent=text||''
}
function stagePrompt(stage){
  let q=stageQuestions[stage-1], help=''
  if(stage===2 && !kind && mode==='formula' && !symbols('random').length){
    q='كيف يعمل النظام؟ وما الذي يغيّر سلوكه؟'
  }else if(stage===2 && mode==='formula'){
    q=symbols('random').length?'كيف يؤثر تغيّر المدخلات العشوائية في النتائج؟':'كيف تحسب المخرجات من المدخلات؟'
    help='اختر طريقة الحساب المناسبة. استخدم المعادلات المباشرة إذا كان الناتج يعتمد على المدخلات وحدها.'
  }else if(stage===2 && mode==='markov'){
    q='كيف ينتقل النظام من حالة إلى أخرى؟'
    help='اختر طريقة المحاكاة. إذا كان الانتقال يعتمد على الحالة الحالية، حدّد احتمالات الانتقال في الخطوة التالية.'
  }else if(stage===5 && studyData){
    if(studyData.rows.length===1){
      q='ماذا تبيّن نتائج التشغيل؟'
      help='راجع قيمة كل مخرج. أضف سيناريو آخر في تصميم التجارب إذا أردت قياس أثر التغيير.'
    }else if(!studyData.stochastic){
      q='ما مقدار الفرق بين السيناريوهات؟'
      help='قارن كل نتيجة بالسيناريو المرجعي. هنا تُحسب القيم مباشرة من المعادلات.'
    }
  }else if(stage===6 && !studyData){
    help='حدّد ما تريد تقليله أو زيادته، ثم اختر ما تستطيع تغييره والحدود التي يجب الالتزام بها.'
  }else if(stage===7 && (result?.studyOnly || !Object.keys(result?.solution?.x||{}).length)){
    q='ما الاستنتاج الذي تدعمه النتائج؟ وما حدود تطبيقه؟'
    help=result?.studyOnly?'اعرض نتائج التجارب وسجّل ما تعلّمته منها. تقتصر المقارنة على السيناريوهات التي اختبرتها.':'راجع القيم المحسوبة وافتراضات النموذج، ثم وثّق استنتاجك في التقرير.'
  }
  return {q,help}
}
function writePrompt(stage,j,sub){
  const pane=$(current), first=j===0
  const [,,heading,description]=sub[j]
  const {q,help}=stagePrompt(stage)
  const term=stepTerms[current]
  pane.querySelector('.sub').classList.toggle('same-stage',term===stageNames[stage-1])
  pane.querySelector('.sub').innerHTML=en(term)+(sub.length>1?'<span class="step-count">خطوة '+(j+1)+' من '+sub.length+'</span>':'')
  pane.querySelector('h2').textContent=first?q:heading
  pane.querySelector('.intro').textContent=first&&help?help:description
  if(first)updateExample(stage)
}
function helpDialog(button){
  const source=button.nextElementSibling
  $('infoTitle').textContent=button.textContent.trim()
  $('infoText').replaceChildren(source.content.cloneNode(true))
  $('infoDialog').showModal()
}
function infoLink(title,html){
  return '<div class="support"><button type="button" class="link plain" onclick="helpDialog(this)" aria-haspopup="dialog">'+icon('info',17)+title+'</button><template>'+html+'</template></div>'
}
