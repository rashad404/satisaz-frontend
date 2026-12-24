import {text,languages} from './copy.mjs'
import {portrait} from './presenter.mjs'
import {scripted} from './intent.mjs'

const icons={
  send:'M12 20V4m-7 7 7-7 7 7',
  close:'M6 6l12 12M6 18 18 6',
  minimize:'M5 12h14',
  expand:'m6 15 6-6 6 6'
}
const icon=key=>'<svg aria-hidden="true" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="'+icons[key]+'"/></svg>'
const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const fresh=()=>({id:crypto.randomUUID(),persona:'anonymous',topic:'',cycle:'month',plan:0,pair:[13,14],name:'',sites:0})
const currency=n=>n+' AZN'
const pageTopics=['domain','hosting','email','website','support','renewal']

export function mount(host,origin,provider=scripted){
  const shell=document.createElement('div')
  shell.id='satis-widget-container'
  document.body.append(shell)
  const root=shell.attachShadow({mode:'open'})
  const theme=()=>shell.classList.toggle('night',document.documentElement.classList.contains('dark'))
  theme()
  new MutationObserver(theme).observe(document.documentElement,{attributes:true,attributeFilter:['class']})
  const prefix='satis.guide.'+host.workspace
  function get(key){try{return sessionStorage.getItem(prefix+key)}catch{return null}}
  function save(key,value){try{sessionStorage.setItem(prefix+key,value)}catch{}}
  function remember(value){
    try{
      if(value)localStorage.setItem(prefix+'.topic',value)
      else localStorage.removeItem(prefix+'.topic')
    }catch{}
  }
  let remembered
  try{remembered=localStorage.getItem(prefix+'.topic')}catch{}
  if(!pageTopics.includes(remembered))remembered=''
  let lang=languages.includes(get('lang'))?get('lang'):document.documentElement.lang.split('-')[0]
  if(!languages.includes(lang))lang='az'
  const t=key=>text(key,lang)
  const btn=(label,action=label)=>'<button type="button" data-go="'+esc(action)+'">'+esc(t(label))+'</button>'
  const heading=(title,body='')=>'<h2>'+esc(t(title))+'</h2>'+(body?'<p>'+esc(t(body))+'</p>':'')
  const control=(key,title=key)=>'<button type="button" aria-label="'+t(title)+'" title="'+t(title)+'" data-go="'+key+'">'+icon(key)+'</button>'
  const mobile=()=>matchMedia('(max-width:900px)').matches
  let s=fresh(),messages=[],products,visible=false,guiding=false,collapsed=false
  let busy=false,serial=0,events=Promise.resolve(),typed='',lastFocus,comparisons=0,nudged=false
  let dismissed=!!get('dismissed'),screen='',changing=false
  const signed=()=>s.persona!=='anonymous'
  const hasHosting=()=>s.persona==='existing'
  const $=sel=>root.querySelector(sel)
  root.innerHTML='<link rel="stylesheet" href="'+origin+'/guide.css"><div id="app"></div>'
  async function api(route,data){
    const res=await fetch(origin+'/guide/'+route,{signal:AbortSignal.timeout(6000),credentials:'omit',
      ...(data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})})
    if(!res.ok)throw Error('Local API unavailable')
    return res.json()
  }
  function emit(type,extra={}){
    const payload={id:s.id,workspace:host.workspace,persona:s.persona,topic:s.topic,type,...extra}
    const task=events.then(()=>api('event',payload))
    events=task.catch(()=>null)
    return task
  }
  function render(focus=false){
    const avatar='<span class="avatar">'+portrait+'</span>'
    const last=messages.at(-1)?.body||t('greet')
    const app=$('#app')
    if(!visible){
      app.innerHTML='<div class="launcher">'+(!dismissed?'<div class="bubble"><button data-go="open">'+t(nudged?'prompt':remembered?'backAgain':'greet')+'</button>'+control('close')+'</div>':'')+
        '<button class="launch" aria-label="'+t('chat')+'" data-go="open">'+avatar+'<b>Aysel</b></button></div>'
      return
    }
    const log=messages.map(m=>'<div class="turn '+m.from+'"><span class="sr">'+(m.from==='me'?t('me'):'Aysel')+'</span>'+esc(m.body)+'</div>').join('')
    app.innerHTML='<section class="panel '+(collapsed?'compact':'')+'" aria-label="Aysel" lang="'+lang+'">'+
      '<header>'+avatar+'<div class="id"><b>Aysel</b><small>'+t('chatOnly')+'</small></div>'+
      '<select aria-label="Language">'+languages.map(k=>'<option '+(k===lang?'selected':'')+' value="'+k+'">'+k.toUpperCase()+'</option>').join('')+'</select>'+
      control('minimize')+'</header>'+
      '<button class="peek" data-go="expand" aria-label="'+t('resumeChat')+'">'+avatar+'<span>'+esc(last)+'</span>'+icon('expand')+'</button>'+
      '<div class="log" role="log" aria-live="polite">'+log+(busy?'<div class="dots">'+t('typing')+'</div>':'')+'</div>'+
      (guiding?'<div class="guide"><button data-go="endGuide">'+icon('close')+t('endGuide')+'</button></div>':'')+
      '<form id="chat"><textarea rows="1" id="ask" maxlength="500" aria-label="'+t('chatPlaceholder')+'" placeholder="'+t('chatPlaceholder')+'"></textarea>'+
      '<button class="send" aria-label="'+t('send')+'" '+(busy?'disabled':'')+'>'+icon('send')+'</button></form></section>'
    const logEl=$('.log')
    logEl.scrollTop=logEl.scrollHeight
    $('#ask').value=typed
    if(focus)$('#ask').focus({preventScroll:true})
  }
  function say(body,from='aysel'){
    messages.push({body,from})
    if(messages.length>60)messages.shift()
    render()
  }
  function open(){
    if(!visible){lastFocus=document.activeElement;emit('opened')}
    visible=true;collapsed=false
    if(!messages.length)say(remembered?t('backAgain'):t('greet'))
    render(true)
  }
  function end(){
    serial++;busy=false;guiding=false;collapsed=false;host.stop()
    render()
  }
  function close(){
    end();visible=false;dismissed=true;save('dismissed','1')
    emit('dismissed');render()
    lastFocus?.focus?.({preventScroll:true})
  }
  function run(work){
    if(busy)return
    const seq=++serial
    busy=true;render()
    const current=()=>seq===serial
    return Promise.resolve().then(()=>work(current)).catch(()=>{
      if(current())say(t('offline'))
    }).finally(()=>{
      if(current()){
        busy=false;render(visible&&!guiding&&!mobile())
      }
    })
  }
  function panel(markup){
    host.showPanel('<small>'+t('demo')+'</small>'+markup)
    collapsed=mobile()
    render()
  }
  function reset(){
    end();host.clearName();host.clearPanel();emit('logout')
    remembered='';remember(null);s=fresh();screen='';messages=[];typed=''
    emit('visit');say(t('bye'))
  }
  function chooseUser(){
    screen='login'
    panel(heading('accounts','accountHelp')+btn('new')+btn('existing')+btn('unknownAccount','unknown'))
    say(t('signHint'))
  }
  function handoff(){
    screen='help'
    panel(heading('help','supportInfo')+btn('help','handoff'))
    say(t('explain'))
  }
  function period(){return t(s.cycle==='year'?'perYear':'perMonth')}
  function hostingCopy(question={}){
    const rows=s.pair.map(id=>products.hosting.find(h=>h.id===id))
    const [a,b]=rows
    const price=p=>s.cycle==='year'?p.cost_yearly:p.cost
    const pick=rows.find(p=>p.sites>=s.sites)
    const diff=price(b)-price(a)
    const fmt=(az,en,ru)=>({az,en,ru})[lang]
    const notes=[
      fmt('Burada '+diff+' ₼ az ödəyirsiniz.','Save '+diff+' AZN per '+period()+'.','Экономия '+diff+' AZN в '+(s.cycle==='year'?'год':'месяц')+'.'),
      typeof b.mail==='number' ? fmt('Əlavə '+(b.gb-a.gb)+' GB yer və '+(b.mail-a.mail)+' e-mail.','Adds '+(b.gb-a.gb)+' GB and '+(b.mail-a.mail)+' mailboxes.','Ещё '+(b.gb-a.gb)+' ГБ и '+(b.mail-a.mail)+' почтовых ящиков.')
        : fmt('Limitsiz e-mail','Unlimited mailboxes','Безлимитные почтовые ящики')
    ]
    const cost=pick?price(pick)+' AZN / '+period():''
    const gap=fmt(b.name+' üçün '+diff+' ₼ artıq ödəyirsiniz, amma '+b.gb+' GB yer və '+b.sites+' sayt imkanı qazanırsınız.',
      b.name+' costs '+diff+' AZN more and gives you '+b.gb+' GB for up to '+b.sites+' sites.',
      b.name+' дороже на '+diff+' AZN и даёт '+b.gb+' ГБ для '+b.sites+' сайтов.')
    let line=gap+' '+t('moreInfo')
    if(!pick)line=t('over')
    else if(question.feature==='storage')line=fmt(a.name+' paketində '+a.gb+' GB, '+b.name+' paketində '+b.gb+' GB yer var. Hazırda nə qədər yer istifadə edirsiniz?',
      a.name+' has '+a.gb+' GB and '+b.name+' has '+b.gb+' GB. How much space do you use now?',
      a.name+' включает '+a.gb+' ГБ, а '+b.name+' '+b.gb+' ГБ. Сколько места вы сейчас используете?')
    else if(question.feature==='why'||question.budget)line=fmt(
      a.name+' ilə '+a.sites+' sayt yerləşdirmək olar. '+(pick===a?'Bu sizə kifayətdirsə, '+diff+' ₼ əlavə ödəməyə dəyməz.':s.sites+' sayt üçün isə '+b.name+' lazımdır.'),
      a.name+' supports '+a.sites+' site(s). '+(pick===a?'If that works for you, I’d save the '+diff+' AZN.':'For '+s.sites+' sites, I’d go with '+b.name+'.'),
      'Лимит '+a.name+' по числу сайтов: '+a.sites+'. '+(pick===a?'Если этого достаточно, сэкономьте '+diff+' AZN.':'Вам лучше подойдёт '+b.name+'.'))
    else if(question.cycle)line=a.name+' · '+price(a)+' AZN / '+period()+'\n'+b.name+' · '+price(b)+' AZN / '+period()+'.'
    else if(question.wantCompare)line=fmt(
      a.name+' paketinə '+a.sites+' sayt, '+a.gb+' GB yer və '+a.mail+' e-mail daxildir. ',
      a.name+' includes '+a.gb+' GB and '+a.mail+' mailboxes. ',
      a.name+' включает '+a.gb+' ГБ и '+a.mail+' почтовых ящиков. ')+gap+(s.sites?'':' '+t('moreInfo'))
    else if(s.sites)line=fmt(s.sites+' sayt üçün '+pick.name+' seçərdim ('+cost+'). '+(pick===a?'Digər paketə əlavə pul verməyə ehtiyac yoxdur.':a.name+' ilə maksimum '+a.sites+' sayt yerləşdirmək olar.'),
      'For '+s.sites+' site'+(s.sites===1?'':'s')+', I’d choose '+pick.name+' ('+cost+'). '+(pick===a?'You can save '+diff+' AZN.':a.name+' only covers '+a.sites+'.'),
      'Для вашего проекта я бы выбрала '+pick.name+' ('+cost+'). Лимит сайтов: '+pick.sites+'.')
    return {notes,pick:pick?.id,line}
  }
  function displayPlans(question){
    const {notes,pick,line}=hostingCopy(question)
    changing=true
    const shown=host.annotate(s.pair,pick,notes,s.cycle)
    changing=false
    say(shown?line:t('noTarget'))
    if(shown)emit('compare')
  }
  async function guide(topic,answer,current){
    if(!products)products=await api('catalogue')
    if(!current())return
    guiding=true;screen='';s.topic=topic;emit('interest')
    const target=await host.navigate(topic)
    if(!current())return
    if(!target){guiding=false;say(t('noTarget'));return}
    collapsed=mobile()
    if(topic==='domain'){
      const hint=answer.suggestion?t('here')+' '+answer.suggestion:t('here')
      say(t('checkSite'))
      host.pointAtField(hint)
    }else if(topic==='hosting'){
      if(answer.sites)s.sites=answer.sites
      if(answer.cycle)s.cycle=answer.cycle
      const ids=answer.ids||[]
      if(ids.length>=2)s.pair=ids.slice(0,2)
      else if(ids.length===1)s.pair=ids[0]===15?[14,15]:[13,14]
      else if(answer.sites)s.pair=s.sites>products.hosting[1].sites?[14,15]:[13,14]
      if(hasHosting()&&s.name.endsWith('.az'))say(t('eligible'))
      displayPlans(answer)
    }else if(topic==='email'){
      target.dataset.ayselCue='section';target.scrollIntoView({block:'center'})
      say(t('included')+' '+t('mailNeed'))
    }
  }
  function handle(answer,current){
    const {topic}=answer
    if(topic==='remember'&&pageTopics.includes(s.topic)){
      remembered=s.topic;remember(s.topic)
      say(t('keep')+' · '+t(s.topic)+' ✓');return
    }
    if(topic==='forget'){
      remembered='';remember(null);say(t('forget')+' ✓');return
    }
    if(topic==='supportPlans'){
      s.topic='support'
      say(t('plans'))
      panel(heading('helpPlans')+'<p>Əsas · 99 AZN<br>Biznes · 199 AZN<br>Premium · 399 AZN</p>'+btn('help'))
      return
    }
    if(topic==='pick'){
      say(t('chooseOnPage'))
      return
    }
    if(['domain','hosting','email'].includes(topic))return guide(topic,answer,current)
    if(topic==='domainPrice'){
      const az=products.domains.find(d=>d.name==='.az')
      say('.az · '+currency(az.cost)+' / '+t('year')+'. '+t('rule'))
      s.topic='domain';return
    }
    if(topic==='stop'){dismissed=true;save('dismissed','1');s.topic='';end();say(t('thanks'));return}
    if(topic==='thanks'){say(t('thanks'));return}
    if(topic==='hello'){say(t('intro'));return}
    if(topic==='logout'){reset();return}
    if(topic==='login'){chooseUser();return}
    if(topic==='upgrade'){say(t('upgrade'));return guide('hosting',answer,current)}
    if(topic==='help'||topic==='support'){s.topic='support';handoff();return}
    if(topic==='renewal'){
      s.topic='renewal'
      if(!signed())chooseUser()
      else if(hasHosting()){say(t('renewalInfo'));panel(heading('renewal','renewalInfo')+btn('reviewTask'))}
      else handoff()
      return
    }
    if(topic==='website'||topic==='restaurant'){
      s.topic='website'
      say(lang==='az'?'Restoran üçün menyu və rezervasiya kifayətdir, yoxsa onlayn sifariş də lazımdır?':lang==='ru'?'Нужно меню с бронью или ещё и онлайн-заказы?':'Would you like a menu and reservations, or do you need online orders too?')
      panel(heading('preview')+btn('reservation')+btn('order'));return
    }
    if(topic==='continue')return checkout(current)
    if(topic==='fallback'&&s.topic==='email'&&answer.boxes){
      const p=products.email.find(p=>p.mailbox_limit>=answer.boxes)
      say(p?p.name+' · '+p.mailbox_limit+' '+t('mail')+' · '+p.cost+' AZN / '+t('month')+' · '+p.cost_yearly+' AZN / '+t('year')+'. '+t('included'):t('over'));return
    }
    say(t('tryAgain'))
  }
  function respond(value){
    if(!value||busy)return
    if(!get('manual')){
      if(/[а-яё]/i.test(value))lang='ru'
      else if(/[əğışçöü]/i.test(value)||/\b(salam|domen|hostinq|isteyirem|ucuz|sayt)\b/i.test(value))lang='az'
      else if(/\b(want|need|find|please|show|compare|thanks|how|why|what|which|hello|can you|do you)\b/i.test(value))lang='en'
      save('lang',lang)
    }
    typed='';collapsed=false;say(value,'me')
    run(async current=>{
      const askingHosting=screen==='result'&&s.name.endsWith('.az')&&!signed()
      const answer=await provider(value,{topic:s.topic,sites:s.sites,pair:s.pair,askingHosting})
      if(!current())return
      if(remembered&&!s.topic&&/^(yes|bəli|hə|да|ok)$/i.test(value))answer.topic=remembered
      if(/\d+/.test(value))answer.boxes=Number(value.match(/\d+/)[0])
      return handle(answer,current)
    })
  }

  function search(value){
    if(!visible)open()
    run(async current=>{
      s.topic='domain';s.name='';s.changed=false;s.quote=null;screen='result'
      emit('search')
      const result=await api('search',{name:value})
      if(!current())return
      emit(result.kind==='invalid'?'unknown':result.kind)
      if(result.kind!=='available'){
        s.alternatives=result.alternatives||[]
        const alternatives=s.alternatives.map((name,i)=>btn(name,'alt:'+i)).join('')
        panel(heading(result.kind)+alternatives)
        say(t(result.kind));return
      }
      s.name=result.name
      const title=s.name+' · '+t('available')
      const cost=currency(result.domain.cost)+' / '+t('year')
      const az=s.name.endsWith('.az')
      const note=az?(hasHosting()?'eligible':s.persona==='unknown'?'unclear':'rule'):''
      let buttons=btn('next')
      if(az&&s.persona==='unknown')buttons=btn('help')
      else if(az&&!hasHosting()&&!s.plan)buttons=btn('compare','hosting')+(signed()?'':btn('login'))
      panel(heading(title,cost)+(note?'<p>'+t(note)+'</p>':'')+buttons)
      say(title+'. '+cost+'. '+(note?t(note):t('next')))
    })
  }
  const request=()=>({name:s.name,plan:s.plan,persona:s.persona,cycle:s.cycle,changed:!!s.changed})
  function review(){
    const q=s.quote,p=products.hosting.find(x=>x.id===q.plan)
    const row=(title,cost)=>'<div class="line"><span>'+esc(title)+'</span><b>'+currency(cost)+'</b></div>'
    screen='checkout'
    panel(heading('review')+row(q.name,q.domain)+(q.reuse?'<p>'+t('eligible')+'</p>':p?row(p.name+' / '+t(q.cycle),q.fee):'')+
      '<div class="total">'+row(t('due'),q.total)+'</div>'+row(t('renew'),q.renewal)+
      (p?row(p.name+' / '+t(q.cycle)+' ↻',q.fee):'')+'<p>'+t('terms')+'</p>'+
      btn('confirm')+(s.changed?'':btn('change'))+btn('later'))
  }
  async function checkout(current){
    if(!s.name)return guide('domain',{},current)
    if(!signed()){chooseUser();return}
    if(s.name.endsWith('.az')){
      if(s.persona==='unknown'){say(t('unclear'));handoff();return}
      if(!hasHosting()&&!s.plan)return guide('hosting',{},current)
    }
    const q=await api('quote',request())
    if(!current())return
    if(!q){say(t('unclear'));return}
    s.quote=q;emit('checkout');review()
    say((q.reuse?t('eligible')+' ':'')+t('due')+' · '+currency(q.total)+'. '+t('quoteReady'))
  }
  function action(key){
    if(!visible)open()
    if(busy)return
    run(async current=>{
      if(['new','existing','unknown'].includes(key)&&screen==='login'){
        if(signed()&&s.persona!==key){reset();return}
        s.persona=key;screen='';host.clearPanel()
        await emit('signedIn')
        if(!current())return
        say(t('loginDone'))
        if(s.topic==='renewal')return handle({topic:'renewal'},current)
        if(s.name)return checkout(current)
        if(hasHosting())say(t('eligible'))
        return
      }
      if(key==='next')return checkout(current)
      if(key==='confirm'||key==='change'){
        if(screen!=='checkout'||!s.quote)return
        await events
        if(!current())return
        const result=await api('confirm',{...request(),workspace:host.workspace,id:s.id,topic:s.topic,total:s.quote.total,changed:key==='change'||!!s.changed})
        if(!current())return
        if(result.reprice){s.changed=true;s.quote=result.reprice;review();say(t('changed'));return}
        screen='done';s.quote=null
        panel(heading('done','noOrder')+btn('start','reset'))
        say(t('noOrder'))
        return
      }
      if(key==='reset'){reset();return}
      if(key==='later'){
        panel(heading('later','reminder')+(s.blocked||s.optOut?'':btn('call')+btn('Email','email-reminder')+btn('WhatsApp','whatsapp'))+btn('no'))
        say(t('reminder'));return
      }
      if(key==='no'||key==='withdraw'){
        await emit('withdraw');s.optOut=true;host.clearPanel();say(t('thanks'));return
      }
      if(['call','email-reminder','whatsapp','handoff','reviewTask'].includes(key)){
        const type=key==='handoff'?'support':key==='reviewTask'?'renewal':'abandoned'
        await emit(type,{channel:key==='email-reminder'?'email':key})
        if(!current())return
        if(type==='support')s.blocked=true
        panel(heading('saved','task')+(type==='abandoned'?btn('resume','next')+btn('withdraw'):''))
        say(t('task'));return
      }
      if(key==='reservation'||key==='order'){
        panel(heading('preview')+'<div class="mock"><b>FİDAN</b><span>'+t('menu')+' · '+t(key==='reservation'?'book':'order')+'</span></div>')
        say(t('preview'));return
      }
      return handle({topic:key},current)
    })
  }
  root.addEventListener('click',e=>{
    const key=e.target.closest('[data-go]')?.dataset.go
    if(key==='open'||key==='expand')open()
    if(key==='close'||key==='minimize')close()
    if(key==='endGuide')end()
  })
  root.addEventListener('input',e=>{
    if(e.target.id==='ask'){
      typed=e.target.value
      e.target.style.height='auto'
      e.target.style.height=Math.min(100,e.target.scrollHeight)+'px'
    }
  })
  root.addEventListener('change',e=>{
    if(e.target.tagName==='SELECT'){lang=e.target.value;save('lang',lang);save('manual','1');render(true)}
  })
  root.addEventListener('keydown',e=>{
    if(e.key==='Escape')close()
    if(e.key==='Enter'&&e.target.id==='ask'&&!e.shiftKey&&!e.isComposing){
      e.preventDefault();respond(typed.trim())
    }
  })
  root.addEventListener('submit',e=>{e.preventDefault();respond(typed.trim())})
  const nudge=()=>{
    if(!dismissed&&!visible&&!nudged&&!document.hidden&&!document.activeElement.matches('input,textarea')){
      nudged=true;render()
    }
  }
  const controller={
    open,
    action(key){
      if(key?.startsWith('alt:'))return search(s.alternatives[Number(key.slice(4))])
      action(key)
    },
    search,nudge,
    edit(){
      if(busy){serial++;busy=false;render()}
      screen='';s.name='';s.quote=null;s.changed=false
    },
    leavePage(){end();host.clearPanel();screen=''},
    plan(id,cycle){
      if(!visible)open()
      if(![13,14,15].includes(id))return
      s.plan=id;s.cycle=cycle
      say(products.hosting.find(p=>p.id===id).name+' · '+t(cycle),'me')
      run(checkout)
    },
    billing(cycle){
      if(!changing&&s.topic==='hosting'&&guiding){
        s.cycle=cycle
        if(screen==='checkout'){host.clearPanel();screen='';s.quote=null}
        displayPlans()
      }
    },
    comparing(){if(!changing&&++comparisons>=2)nudge()}
  }
  emit('visit')
  return api('catalogue').then(data=>{
    products=data
    host.install(controller)
    render()
    return controller
  })
}
