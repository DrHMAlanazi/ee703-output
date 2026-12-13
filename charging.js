'use strict'
// Each row is a measured adapter profile. Timestamps are cumulative in minutes.
// Columns: rated W, initial negotiated V, time to 20%, 50%, 80%.
// The 17-series t20 is interpolated as 0.4*t50. The 16 Pro 35W t20 is read off its plot.
const phoneStudies=[
  {
    "id": 18,
    "name": "iPhone 18 Pro Max",
    "tests": [
      [
        20,
        9,
        16,
        41,
        66
      ],
      [
        40,
        18,
        5,
        15,
        29
      ],
      [
        140,
        15,
        7,
        17,
        32
      ]
    ],
    "refs": [
      [
        "ChargerLAB · 18 Pro Max",
        "https://www.chargerlab.com/charging-review-of-iphone-18-pro-max/"
      ],
      [
        "Apple · AVS",
        "https://www.apple.com/iphone-18-pro/specs/"
      ]
    ],
    "note": "سجّل شاحن آبل الديناميكي أقصر زمن. يدعم قدرة قصوى ٦٠ واط وجهدًا متغيّرًا. الفارق عن شاحن ١٤٠ واط دقيقة واحدة فقط.",
    "method": "نُقلت أوقات الوصول إلى ٢٠٪ و٥٠٪ و٨٠٪ من منحنى كل شاحن على حدة. في ملخّص المصدر أرقام متباينة للشحن الكامل فاستُبعدت. الجهاز المختبر نسخة السوق الصينية."
  },
  {
    "id": 17,
    "name": "iPhone 17 Pro Max",
    "tests": [
      [
        20,
        9,
        15.2,
        38,
        66
      ],
      [
        40,
        15,
        8,
        20,
        41
      ],
      [
        70,
        15,
        8,
        20,
        41
      ],
      [
        140,
        15,
        8,
        20,
        42
      ]
    ],
    "refs": [
      [
        "ChargerLAB · 17 Pro Max",
        "https://www.chargerlab.com/charging-review-of-iphone-17-pro-max/"
      ]
    ],
    "note": "يتقارب زمن الشحن مع شواحن ٤٠ و٧٠ و١٤٠ واط. يرجّح النموذج شاحن ٤٠ واط لأنه الأقل قدرة من بين المتعادلين في الزمن.",
    "method": "نُشر وقتا بلوغ ٥٠٪ و٨٠٪. قدّرنا وقت بلوغ ٢٠٪ بضرب وقت بلوغ ٥٠٪ في ٠٫٤، بافتراض معدل ثابت في أول نصف من الشحن. الفروق الصغيرة غير حاسمة."
  },
  {
    "id": 16,
    "name": "iPhone 16 Pro",
    "tests": [
      [
        35,
        15,
        9,
        27,
        57
      ],
      [
        40,
        15,
        9,
        27,
        59
      ]
    ],
    "refs": [
      [
        "ChargerLAB · 35 W",
        "https://www.chargerlab.com/charging-review-of-iphone-16-pro/"
      ],
      [
        "充电头网 · 40 W",
        "https://www.chongdiantou.com/archives/1772622687394.html"
      ],
      [
        "ChargerLAB · 18–140 W",
        "https://www.chargerlab.com/comparative-test-of-iphone-16-pro-with-apple-chargers-at-different-power/"
      ]
    ],
    "note": "زمن الشحن متقارب. لا يصح الجزم بتفوّق شاحن ٣٥ واط من فرق دقيقتين بين اختبارين منفصلين.",
    "method": "قُرئ وقت بلوغ ٢٠٪ لشاحن ٣٥ واط من الرسم تقريبًا. أوقات شاحن ٤٠ واط منشورة نصًّا. أُجري الاختباران في عامين مختلفين، وأظهرت مقارنة منفصلة تقارب منحنيات ١٨ إلى ١٤٠ واط."
  }
]

function phoneModel(phone,base) {
  const tests=phone.tests
  const choose=values=>values.reduceRight((suffix,value,index)=>'where(profile=='+(index+1)+','+value+','+suffix+')')
  const segment=(a,b)=>choose(tests.map(row=>+((row[b]-row[a]).toFixed(3))))
  // Linear interpolation only inside each measured 30-percentage-point segment.
  const duration='(min(soc_target,0.5)-min(soc_start,0.5))*'+segment(2,3)+
    '+(max(soc_target,0.5)-max(soc_start,0.5))*'+segment(3,4)
  const [w,v,t20,t50,t80]=tests[0]
  return {...base, title:'افضل شاحن ايفون',description:'كل ما يمكن بقدر ما أمكن.',
    constants:{soc_start:0.2,soc_target:0.8},variables:{profile:[1,tests.length,'int']},
    metrics:{charge_min:'('+duration+')/0.3',adapter_w:String(choose(tests.map(r=>r[0]))),
      initial_v:String(choose(tests.map(r=>r[1])))},
    label1:'زمن الشحن بالدقائق',sense:'min',objective:'charge_min',
    constraints:['soc_start>=0.2','soc_target<=0.8','soc_target-soc_start>=0.001'],
    manual:phone.name+' · '+w+' W · '+v+' V\n'+t80+' − '+t20+' = '+(+(t80-t20).toFixed(2))+' min\n'+
      'فحص حسابي لزمن الحالة الأولى. يلزم اختبار مستقل للجهاز للتحقق الخارجي.',
    defense:phone.name+'\nشحن سلكي في مختبر عند ٢٥ درجة مئوية. نقيس جزءًا من دورة متصلة، وقد يختلف الزمن عند توصيل الهاتف لأول مرة عند ٢٠٪. '+phone.method+'\n'+
      tests.map(([w,v,a,b,c],i)=>'profile '+(i+1)+' · '+w+' W · '+v+' V · t20, t50, t80 (min) = '+[a,b,c].join(', ')).join('\n')+'\n'+phone.refs.map(r=>r[1]).join('\n'),
    final:'للنطاق الأصلي ٢٠٪ إلى ٨٠٪ فقط. '+phone.note,
    study:{checkValues:{profile:1},scenarios:tests.map(([w,v],i)=>({name:w+' W'+(w===40&&phone.id!==16?' Dynamic':'')+' · '+v+' V',values:{profile:i+1}}))}}
}

// One catalog entry with device-specific inputs, all using the shared workflow.
const PHONE_EXAMPLE=7
let activePhone
const phoneDrafts=new Map()
function startPhoneExample(phone){
  phoneDrafts.clear()
  activePhone=phone
  cases[PHONE_EXAMPLE]=phoneModel(phone,structuredClone(cases[0]))
}
function selectPhoneExample(phone){
  if(phone.id===activePhone.id||running)return
  try{
    const draft={...read(false),study:structuredClone(saveStudy())}
    phoneDrafts.set(activePhone.id,draft)
    activePhone=phone
    const original=phoneModel(phone,structuredClone(cases[0]))
    cases[PHONE_EXAMPLE]=original
    // Keep the study name and scope while preserving each device's edited inputs.
    const next=structuredClone(phoneDrafts.get(phone.id)||original)
    next.title=draft.title
    next.description=draft.description
    load(next)
    $('phoneOptions').querySelector('[aria-pressed=true]').focus({preventScroll:true})
  }catch(e){fail(e)}
}
function showPhoneOptions(){
  const box=document.createElement('div')
  box.id='phoneOptions'
  const group=document.createElement('div')
  group.className='charge-tabs'
  group.setAttribute('role','group')
  group.setAttribute('aria-label','طراز الآيفون')
  for(const p of phoneStudies){
    const button=document.createElement('button')
    button.type='button'
    button.dir='ltr'
    button.textContent=p.name
    button.setAttribute('aria-pressed',String(p.id===activePhone.id))
    button.onclick=()=>selectPhoneExample(p)
    group.append(button)
  }
  box.append(group)
  $('title').closest('label').before(box)
  const profiles=document.createElement('div')
  profiles.className='charge-caption'
  profiles.dir='ltr'
  profiles.textContent='Profile  ·  '+activePhone.tests.map(([w,v],i)=>(i+1)+' = '+w+' W / '+v+' V').join('   ·   ')
  $('metrichelp').append(profiles)
}
function linkPhoneComparison(){
  if($('report').querySelector('.charge-reference'))return
  const ref=document.createElement('a')
  ref.className='charge-reference'
  ref.href='?study=iphone&phone='+activePhone.id
  ref.target='_blank'
  ref.rel='noopener'
  ref.textContent='قارن منحنيات الشحن الأصلية للأجهزة الثلاثة من ٢٠٪ إلى ٨٠٪'
  $('report').append(ref)
}

function chargingStudy() {
  const params=new URLSearchParams(location.search)
  const pick=phoneStudies.find(p=>String(p.id)===params.get('phone'))||phoneStudies[0]
  if(params.get('study')!=='iphone')return
  const modelFor=p=>phoneModel(p,structuredClone(cases[0]))
  if(params.get('edit')==='1')return begin(PHONE_EXAMPLE,pick)
  const view=$('charge')
  $('home').hidden=true
  view.hidden=false
  view.innerHTML='<div class="charge-head"><span>شحن سلكي · من ٢٠٪ إلى ٨٠٪</span><a href="/">الرئيسية</a></div>'+
    '<h1>افضل شاحن ايفون</h1><p>اختر جهازك لمقارنة زمن الشحن. الشريط الأقصر يعني وقتًا أقل.</p>'+
    '<div class="charge-tabs" role="group" aria-label="طراز الهاتف"></div>'+
    '<div id="chargePlot" aria-live="polite"></div>'
  const tabs=view.querySelector('.charge-tabs')
  const plot=$('chargePlot')
  const cache=new Map()
  const f=v=>Number(v.toFixed(1)).toLocaleString('ar-SA',{maximumFractionDigits:1})
  const title=(p,w)=>w===40&&p.id!==16?'40 W Dynamic':w+' W'
  function paint(p,c,res){
    const data=res.candidates.slice().sort((a,b)=>a.x.profile-b.x.profile)
    const best=res.solution.objective
    if(!res.feasible||!res.certified||data.length!==p.tests.length)throw Error('لم يكتمل فحص جميع البدائل.')
    const maxTime=Math.max(...data.map(d=>d.objective))
    const bars=data.map((d,i)=>{
      const [w,v,t20,t50,t80]=p.tests[i]
      const time=d.metrics.charge_min
      if(Math.abs(time-(t80-t20))>1e-6)throw Error('تعذّرت مطابقة الحساب مع نقاط المنحنى.')
      const fast=Math.abs(time-best)<1e-6
      const partA=(t50-t20)/maxTime*100,partB=(t80-t50)/maxTime*100
      return '<button type="button" class="charge-row" aria-pressed="false" data-profile="'+i+'">'+
        '<span class="charge-line"><bdi dir="ltr">'+title(p,w)+' · '+v+' V</bdi>'+
        '<span>'+(fast?'<strong>الأقصر</strong> ':'')+f(time)+' د</span></span>'+
        '<span class="charge-bar" dir="ltr"><span style="width:'+partA+'%">'+f(t50-t20)+'</span><span style="width:'+partB+'%">'+f(t80-t50)+'</span></span></button>'
    }).join('')
    plot.innerHTML='<div class="charge-chart"><div class="charge-key"><span>من ٢٠ إلى ٥٠٪</span><span>من ٥٠ إلى ٨٠٪</span><small>الزمن بالدقائق</small></div>'+
      bars+'<p class="charge-detail" aria-live="polite"></p></div>'+
      '<p class="charge-note">'+esc(p.note)+'</p>'+
      '<div class="charge-links"><a class="primary" href="?study=iphone&amp;phone='+p.id+'&amp;edit=1">افتح النموذج وعدّل المدخلات</a>'+
      '<button type="button" id="saveCharge">تنزيل النموذج والنتائج</button></div>'+
      '<h2>كيف حُسب الزمن؟</h2><p>نطرح وقت بلوغ ٢٠٪ من وقت بلوغ ٨٠٪ في دورة شحن متصلة عند ٢٥°م. قد يختلف الزمن عند توصيل السلك لأول مرة عند ٢٠٪. اضغط على أيّ شريط لعرض نقاط القياس.</p>'+
      '<p>'+esc(p.method)+'</p><p>القدرة المكتوبة هي قدرة المحوّل، والجهد المعروض هو الجهد الابتدائي الذي اتفق عليه الهاتف والمحوّل. تتغيّر القراءات خلال الشحن.</p>'+
      '<div class="charge-sources">'+p.refs.map(([name,url])=>'<a href="'+url+'" dir="ltr" target="_blank" rel="noopener noreferrer">'+esc(name)+' ↗</a>').join('')+'</div>'
    const rows=Array.from(plot.querySelectorAll('.charge-row'))
    function select(i){
      rows.forEach((el,j)=>el.setAttribute('aria-pressed',String(i===j)))
      const [w,,t20,t50,t80]=p.tests[i]
      const approx=p.id===17||(p.id===16&&i===0)
      plot.querySelector('.charge-detail').innerHTML='<bdi dir="ltr">'+title(p,w)+'</bdi> · '+(approx?'تقديريًا، ':'')+
        'بلغ ٢٠٪ عند الدقيقة '+f(t20)+'، ثم ٥٠٪ عند '+f(t50)+'، ووصل إلى ٨٠٪ عند '+f(t80)+'. '+
        '<bdi dir="ltr">'+t80+' − '+t20+' = '+Number((t80-t20).toFixed(2))+' min</bdi>'
    }
    rows.forEach((el,i)=>el.onclick=()=>select(i))
    select(res.solution.x.profile-1)
    $('saveCharge').onclick=()=>{
      const link=document.createElement('a')
      link.href=URL.createObjectURL(new Blob([JSON.stringify({model:c,result:res,source:p},null,2)],{type:'application/json'}))
      link.download='iPhone-'+p.id+'-wired-20-80.json'
      link.click()
      setTimeout(()=>URL.revokeObjectURL(link.href),1500)
    }
  }
  async function display(p){
    if(view.hidden||plot.getAttribute('aria-busy')==='true')return
    const c=modelFor(p)
    const u=new URL(location.href)
    u.searchParams.set('phone',p.id)
    history.replaceState(null,'',u)
    Array.from(tabs.children).forEach((btn,i)=>{
      btn.setAttribute('aria-pressed',String(p===phoneStudies[i]))
      btn.disabled=true
    })
    plot.setAttribute('aria-busy','true')
    plot.textContent='جارٍ حساب زمن الشحن لكل خيار…'
    try{
      if(!cache.has(p.id))cache.set(p.id,await postModel(c))
      paint(p,c,cache.get(p.id))
    }catch(e){
      plot.innerHTML=msg(e.message,true)+'<button type="button">إعادة الحساب</button>'
      plot.querySelector('button').onclick=()=>display(p)
    }finally{
      plot.setAttribute('aria-busy','false')
      Array.from(tabs.children).forEach(btn=>btn.disabled=false)
    }
  }
  phoneStudies.forEach(p=>{
    const b=document.createElement('button')
    b.type='button'
    b.dir='ltr'
    b.textContent=p.name
    b.onclick=()=>display(p)
    tabs.append(b)
  })
  display(pick)
}
