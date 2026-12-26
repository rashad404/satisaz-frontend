import {mountOutreach} from './outreach.mjs'
import {mountApprovals} from './approvals.mjs'
import {revenueSources,cartEvents,report,rate,cohort,actionable,checks,offers,audience,templates,evidence,activityFeed} from './report.mjs'
import {actions,outcomes,showCustomer} from './customer.mjs'
import {describe,evidenceLines,filters,rank} from './priorities.mjs'
import {expiryDate,withActivity,followUpTime,queueTiming} from './timing.mjs'

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const products={general:'Sayt.az',domain:'Domain',hosting:'Web hosting',email:'Business email',support:'Technical support',website:'Website'}
const labels={payment_pending:'Payment pending',order_review:'Check order',removed:'Removed',unavailable:'Unavailable',credited:'Credited',returned:'Balance restored',fulfilled:'Completed',checkout:'In checkout',abandoned:'Abandoned',lapsed:'Expired',expiring:'Expiring',won:'Won',recovered:'Renewed',open:'To do',working:'In progress',done:'Done',closed:'Closed',blocked:'On hold'}
const events={...cartEvents,interest:'Interest recorded',signup:'Registered',checkout:'Checkout started',renewal:'Renewal review opened',paid:'Purchase confirmed',renewed:'Renewal confirmed',support:'Unresolved support',optout:'Opted out',exception:'Service exception'}
const paths={general:'M12 5v14M5 12h14',domain:'M3 12h18M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18M12 3q-8 9 0 18 8-9 0-18',hosting:'M3 4h18v6H3zM3 14h18v6H3zM6 7h1M6 17h1',email:'M3 5h18v14H3zM3 6l9 7 9-7',support:'M4 16v-5a8 8 0 0 1 16 0v6q0 4-7 4M4 12h4v6H4zM20 12h-4v6h4z',website:'M3 4h18v16H3zM3 9h18',search:'M17 17l5 5M10 3a7 7 0 1 0 0 14 7 7 0 1 0 0-14',refresh:'M20 10A8 8 0 1 0 19 17M20 4v6h-6',next:'M9 5l7 7-7 7',chart:'M4 20V10M12 20V4M20 20v-7',clock:'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18M12 7v5l4 2',check:'M4 12l5 5L20 6',bag:'M3 7h18l-1 14H4zM8 9V6a4 4 0 1 1 8 0v3',close:'M6 6l12 12M18 6 6 18'}
const icon=name=>'<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[name]+'"/></svg>'
const date=t=>new Date(t*1000).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})
const money=totals=>Object.entries(totals).map(([unit,n])=>(n/100).toLocaleString('en',{maximumFractionDigits:2})+' '+esc(unit)).join(' + ')||'0'
export function sourceReport(receipts,standalone){
  if(!receipts?.some(row=>row.source))return ''
  const when=t=>new Date(t*1000).toLocaleString('en-GB',{timeZone:'Asia/Baku',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})
  const steps={review:'Review',configuration:'Configuration',balance:'Balance',profile:'Profile',nameservers:'Nameservers',hosting_required:'Hosting required'}
  const line=row=>{
    const path=[
      row.sentAt&&[row.sentAt,row.channel+' submitted'],
      row.clickedAt&&[row.clickedAt,'Clicked'],
      row.checkout&&[row.checkout,steps[row.step]||'Checkout'],
      [row.paid,'Paid']
    ].filter(Boolean).sort((a,b)=>a[0]-b[0]).map(([at,step])=>step+' '+when(at))
    const chat=Number(row.conversation)
    const link=Number.isSafeInteger(chat)&&chat>0?standalone?' · Aysel #'+chat:
      ' · <a href="./inbox?conversation='+chat+'">Aysel #'+chat+'</a>':''
    return '<div class="paymentLine"><b>'+esc('#'+row.account+' · '+(products[row.product]||row.product))+' · '+money({[row.currency]:row.cents})+'</b>'+link+'<small>'+esc(path.join(' → '))+'</small></div>'
  }
  const summary=(label,group)=>'<summary>'+esc(label)+' ('+group.payments.length+')<b>'+money(group.totals)+'</b></summary>'
  return '<h2>Revenue by source</h2><small>Baku time · Last verified click within 7 days, otherwise a linked Aysel checkout. Each payment counts once.</small>'+
    revenueSources(receipts).map(g=>{
      const body=g.label==='Aysel checkout'?revenueSources(g.payments,'conversation').map(c=>
        '<details>'+summary(c.label,c)+c.payments.map(line).join('')+'</details>').join(''):g.payments.map(line).join('')
      return '<details class="paymentSource">'+summary(g.label,g)+body+'</details>'
    }).join('')
}
const options=(map,value)=>Object.entries(map).map(([key,label])=>`<option value="${esc(key)}" ${String(value)===key?'selected':''}>${esc(label)}</option>`).join('')
const pill=key=>`<span class="pill ${esc(key)}">${esc(labels[key])}</span>`
function signal(row){
  const reason=evidence(row)
  return reason?`<span class="signal"><b>${esc(reason.label)}</b><small>${date(reason.at)}</small><small>${esc(reason.note)}</small></span>`:pill(row.stage)
}
const title=r=>products[r.product]+(r.kind==='renewal'?' renewal':'')
const searchable=value=>value.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('ı','i').replaceAll('ə','e').trim()
const datetime=t=>new Date(t*1000-new Date(t*1000).getTimezoneOffset()*60000).toISOString().slice(0,16)
const tabs={opportunities:'Opportunities',abandoned:'Abandoned checkouts',renewals:'Renewal recovery',tasks:'Tasks',reports:'Reports'}
const hold=r=>r.hold?.split(',').map(h=>events[h]).join(', ')
const summary=r=>r.won?money({[r.currency]:r.cents}):r.expires?(r.stage==='lapsed'?'Expired ':'Expires ')+expiryDate(r.expires)+' (Baku)':r.checkout?'Checkout '+date(r.checkout):'Opened '+date(r.opened)

export function mountTheme(root,before){
  const key='satis.sales.theme'
  const system=window.matchMedia('(prefers-color-scheme: dark)')
  const button=document.createElement('button')
  button.type='button'
  button.className='salesTheme'
  before.before(button)
  let saved
  try{saved=localStorage.getItem(key)}catch{/* Session-only when storage is unavailable. */}
  function renderTheme(){
    const dark=saved==='dark'||(saved!=='light'&&system.matches)
    root.dataset.theme=dark?'dark':'light'
    button.title=dark?'Switch to light mode':'Switch to dark mode'
    button.setAttribute('aria-label',button.title)
    button.innerHTML=`<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${dark?
      '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5"/>':
      '<path d="M20.8 14A9 9 0 0 1 10 3.2 9 9 0 1 0 20.8 14Z"/>'}</svg>`
  }
  button.onclick=()=>{
    saved=root.dataset.theme==='dark'?'light':'dark'
    renderTheme()
    try{localStorage.setItem(key,saved)}catch{/* Keep the current selection in this tab. */}
  }
  renderTheme()
  system.addEventListener('change',renderTheme)
  return ()=>system.removeEventListener('change',renderTheme)
}

const salesHome=board=>board.ledger?(board.priorities?'priority':'activity'):'opportunities'

export function mountSales(root,request,{section='sales',standalone=true}={}){
  let board,tab='opportunities',owner='',status='',search='',days=0,page=0,selected=null,disposed=false,saving=false
  const size=10
  const $=q=>root.querySelector(q)
  const name=id=>id?board.agents[id]||'Former agent':'Unassigned'
  const customer=id=>board.names?.[id]||'Account #'+id
  const identity=(id,product='')=>`<span class="identity"><b>${esc(customer(id))}</b><small>${esc([product,board.names?.[id]?'#'+id:''].filter(Boolean).join(' · '))}</small></span>`
  const avatar=id=>`<span class="agent"><i class="a${Number(id||0)%4}">${esc(id?name(id)[0]:'?')}</i>${esc(name(id))}</span>`
  root.className+=' salesdesk'
  root.innerHTML=`<div class="saleswrap" data-initial="loading"><div class="mast">
    <button class="deskMenu" popovertarget="deskLinks" aria-label="Workspace menu" hidden><svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M2 5h16M2 10h16M2 15h16"/></svg></button>
    <div id="deskLinks" popover></div>
    ${standalone?'<b><em>◢</em> satis<span>.az</span></b>':''}<strong id="brand">Sales</strong><span id="mode"></span><button aria-label="Refresh sales" id="refresh">${icon('refresh')} Refresh</button></div>
    <main><nav id="areas" aria-label="Sales views"></nav><header><div><h1>Follow-ups</h1><small id="queueLead"></small></div>
    <label>Period <select id="range"><option value="0">All records</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option></select></label></header>
    <div role="alert" id="error"></div><div id="stats"></div>
    <div class="salesSkeleton" role="status" aria-label="Loading sales">
      <div aria-hidden="true">${'<i></i>'.repeat(4)}</div>
      <section aria-hidden="true">${'<div><i></i><i></i><i></i></div>'.repeat(6)}</section>
    </div>
    <section class="surface">
    <div class="filters"><div class="priorityFilters" hidden></div><label>${icon('search')}<input type="search" aria-label="Search" placeholder="Customer, ID, product or agent"></label>
      <select aria-label="Assigned to" id="owners"></select><select id="status" aria-label="Task status"></select></div>
    <div id="results" aria-live="polite"></div></section>
    <footer><span id="policy"></span><span id="stamp"></span></footer></main>
    <dialog aria-labelledby="dealTitle"></dialog></div>`
  const disposeTheme=mountTheme(root,$('#refresh'))
  const dialog=$('dialog')
  const outside=event=>{
    const bounds=dialog.getBoundingClientRect()
    return event.target===dialog&&(event.clientX<bounds.left||event.clientX>=bounds.right||
      event.clientY<bounds.top||event.clientY>=bounds.bottom)
  }
  let backdropPress=false
  dialog.onpointerdown=event=>{backdropPress=event.button===0&&outside(event)}
  dialog.onpointercancel=()=>{backdropPress=false}
  dialog.onclick=event=>{
    if(backdropPress&&outside(event))dialog.close()
    backdropPress=false
  }
  let turns=[],turnSearch='',flaggedOnly=false,threadId='',reviewOnly=false
  const recoveryLabel=value=>({corrected:'Corrected',help_offered:'Help offered'})[value]
  function renderTurns(){
    const list=turns.filter(row=>(!reviewOnly||row.recovery)&&(!flaggedOnly||row.flagged)&&(!threadId||row.chat===threadId)&&
      searchable([row.question,row.id,row.action,row.outcome,row.status,row.review_codes,recoveryLabel(row.recovery)].join(' ')).includes(searchable(turnSearch.replace(/^#/,''))))
    $('#turns').innerHTML=list.map(row=>`<button class="deal traceRow" data-turn="${esc(row.id)}">
      <span class="identity"><b>${row.flagged?'★ ':''}${esc(row.question||'Request')}</b><small>${date(row.at/1000)} · #${esc(row.id.slice(0,8))}</small></span>
      <span>${esc(row.action||'No action')}</span><span>${esc(recoveryLabel(row.recovery)||row.status)}</span>
      <span>${esc(row.outcome==='none'?'No follow-up':row.outcome)}<small>${row.ms} ms</small></span>${icon('next')}</button>`).join('')||'<div class="empty">No matching Claude turns recorded.</div>'
  }
  async function inspector(){
    const container=$('#results')
    container.innerHTML='<div class="reports"><h2>Aysel inspector</h2><small>Aysel conversations · last 7 days · sensitive fields filtered</small></div><div class="filters"><input type="search" aria-label="Find message" placeholder="Message or request ID"><button data-reviewed="1">Review issues</button><button data-flagged="1">Flagged only</button><button data-allturns="1">All conversations</button></div><div id="turns">Loading…</div>'
    const rows=$('#turns')
    const searchBox=container.querySelector('input')
    searchBox.value=turnSearch
    searchBox.oninput=e=>{turnSearch=e.target.value;renderTurns()}
    const issues=container.querySelector('[data-reviewed]')
    issues.setAttribute('aria-pressed',String(reviewOnly))
    issues.onclick=()=>{reviewOnly=!reviewOnly;issues.setAttribute('aria-pressed',String(reviewOnly));renderTurns()}
    container.querySelector('[data-flagged]').setAttribute('aria-pressed',String(flaggedOnly))
    container.querySelector('[data-allturns]').hidden=!threadId
    try{
      const res=await request('/inspector',{method:'GET'})
      if(!res.ok)throw Error()
      const data=await res.json()
      if(disposed||!rows.isConnected)return
      turns=data.turns
      renderTurns()
    }catch{rows.textContent='Inspector unavailable. Check your Satis access and gateway connection.'}
  }
  async function inspectTurn(id,flag){
    selected={id}
    const active=selected
    dialog.innerHTML=`<div class="detail"><button data-close aria-label="Close">${icon('close')}</button><h2 id="dealTitle">Message #${esc(id.slice(0,8))}</h2><div data-trace>Loading…</div></div>`
    if(!dialog.open)dialog.showModal()
    const box=dialog.querySelector('[data-trace]')
    try{
      const res=await request('/inspector/'+id,flag===undefined?{method:'GET'}:{method:'POST',body:JSON.stringify({flagged:flag})})
      if(!res.ok)throw Error()
      const {turn}=await res.json()
      if(disposed||selected!==active||!dialog.open)return
      const data=turn.detail,m=data.metrics
      const field=(label,value)=>`<div class="history"><small>${label}</small><div>${esc(value??'Not recorded')}</div></div>`
      const row=turns.find(x=>x.id===id)
      if(row)row.flagged=turn.flagged
      if($('#turns'))renderTurns()
      box.innerHTML=`<div class="channels"><button data-flag="${turn.flagged?'off':'on'}">${turn.flagged?'Remove flag':'Flag for review'}</button><button data-thread="1">View conversation</button></div>
        ${field('Visitor',data.question)}${field('Final reply',data.reply)}
        ${field('Follow-up',data.followUp?data.followUp.text+' ('+data.followUp.delaySeconds+' s)':'None')}
        ${field('Browser outcome',turn.outcome+(turn.changed?' · '+date(turn.changed/1000):''))}
        ${field('Model',data.model)}${field('First review',data.review)}
        ${m.lookupCopyIssue?field('Lookup wording',m.lookupCopyIssue):''}
        ${m.guideIssue?field('Skipped visual cue',m.guideIssue):''}
        ${m.lookupResult?field('Domain check',m.lookupResult):''}
        ${m.display?field('Chat display',m.display):''}
        ${m.accountUnavailable?field('Account context','Unavailable. Public assistance only.'):''}
        ${m.intermediateCodes?.length?field('Correction issue',m.intermediateCodes.join(', ')):''}
        ${m.reviewCodes?.length?field('Review reason',m.reviewCodes.join(', ')):''}
        ${m.recovery?field('Outcome',recoveryLabel(m.recovery))+
          field('First action',m.firstAction)+field('Correction attempts',m.attempts-1)+
          (m.attempts>=2?field('Latest review',data.retryReview||m.retryStatus)+field('Latest action',m.retryAction):'')+
          (m.retryCodes?.length?field('Latest rejection',m.retryCodes.join(', ')):'')+
          (m.recoveryReason?field('Reason for offering help',m.recoveryReason):''):''}
        ${field('Result',[m.status,m.stage,m.reason,m.failure,m.providerStatus].filter(Boolean).join(' · '))}
        ${field('Workspace',[m.screen,m.step,m.action].filter(Boolean).join(' → '))}
        ${field('Timing','Total '+m.ms+' ms · Draft '+(m.draftMs??'?')+' ms · Review '+(m.reviewMs??'?')+' ms')}
        <details><summary>Model input</summary><pre>${esc(JSON.stringify(data.prompt,null,2))}</pre>${field('System prompt fingerprint',data.systemHash)}</details>
        ${data.retry?'<details><summary>Correction attempt</summary><pre>'+esc(JSON.stringify(data.retry,null,2))+'</pre></details>':''}
        <details><summary>Original model response</summary><pre>${esc(JSON.stringify(data.original,null,2))}</pre></details>
        <details><summary>Diagnostics</summary><pre>${esc(JSON.stringify(m,null,2))}</pre></details>`
    }catch{box.textContent='Message unavailable. Refresh the inspector.'}
  }
  function operations(){
    if(tab==='greetings'&&board.manager){
      const rows=board.greetings||[]
      $('#results').innerHTML='<div class="reports"><h2>Aysel greetings</h2><small>Last 30 days · New purchases within 7 days of the latest linked reply. Revenue can overlap campaign reporting.</small>'+
        (rows.map(row=>'<div class="history"><b>'+esc(row.wording||row.greeting)+'</b><small>'+esc(row.language.toUpperCase())+' · '+row.shown+' shown · '+row.replies+' replied · '+row.dismissed+' dismissed · '+row.purchases+' purchases · '+(Object.entries(row.revenue).map(([currency,cents])=>(cents/100).toFixed(2)+' '+esc(currency)).join(' + ')||'0')+'</small></div>').join('')||'<p>No greetings recorded yet.</p>')+'</div>'
      return
    }
    if(tab==='inspector')return inspector()
    if(tab==='approvals'&&board.canApprove){
      const panel=document.createElement('div')
      $('#results').replaceChildren(panel)
      return mountApprovals(panel,dialog,request,esc,products,approvalAccount)
    }
    if(!board.sample&&['growth','automations'].includes(tab)){
      const panel=document.createElement('div')
      $('#results').replaceChildren(panel)
      return mountOutreach(panel,request,tab,board.names||{},board.rows,board.drafts?.length||0)
    }
    const pending=board.reviews.filter(x=>x.decision!=='no_reply_needed')
    const preview=audience(board.rows,board.drafts,board.now)
    const support=tab==='review'
    const number=support?pending.length:preview.filter(d=>!d.reason).length
    const heading=support?'Awaiting a reply':'Campaign drafts'
    const intro=support?'A skipped draft or a closed chat still needs review until someone replies or records a disposition.':'Draft only. No sending or scheduling. Check eligibility again before any future contact.'
    const age=t=>{const min=Math.max(0,Math.floor((board.now-t)/60));return min<60?min+' min':Math.floor(min/60)+'h '+min%60+'m'}
    const button=support?`<label>Flag after <select id="target">${options({15:'15 min',60:'1 hour',240:'4 hours',1440:'1 day'},target)}</select></label>`:
      '<button class="addDraft" data-create="yes">+ Plan an offer</button>'
    $('#results').innerHTML=`<div class="reports"><header><h2>${heading}</h2>${tab==='legacy'?'<button data-tab="growth">Back to campaigns</button>':''}${button}</header>
      <p class="note">${intro}</p>
      <div class="highlights"><b>${number}</b> ${support?'waiting · '+pending.filter(r=>board.now-r.since>=target*60).length+' past target': 'unique accounts ready for review · '+(preview.length-number)+' excluded'}</div></div>`+
    (support?board.reviews.map(r=>`<button class="deal" data-review="${r.message}">
      <span><b>Conversation #${r.conversation}</b><small>${esc(r.state)} · ${esc(r.draft||'No draft')}</small></span>
      <span class="${r.decision!=='no_reply_needed'&&board.now-r.since>=target*60?'late':''}">${age(r.since)}</span>
      ${avatar(r.reviewer)}<span>Backup<small>${esc(name(r.backup))}</small></span>
      <span>${esc(decisions[r.decision])}</span>${icon('next')}</button>`).join('')||'<div class="empty">No unanswered conversations.</div>':
    preview.map((d,i)=>`<button class="deal" data-draft="${i}">
      ${identity(d.row?.account,offers[d.offer])}
      <span>${esc(channels[d.channel])}</span>${avatar(d.actor)}
      <span>${date(d.planned)}</span><span>${esc(d.reason||'Ready for review')}</span>${icon('next')}</button>`).join('')||
      '<div class="empty">Start with a demonstrated need. Choose an opportunity and review its eligibility.</div>')
    if(support)$('#target').onchange=e=>{target=Number(e.target.value);operations()}
  }
  const decisions={pending:'Needs review',escalated:'Escalated',no_reply_needed:'No reply needed'}
  const channels={email:'Email',call:'Phone call',whatsapp:'WhatsApp'}
  let target=60
  function internalForm(heading,fields,submit){
    dialog.innerHTML=`<div class="detail"><button class="close" aria-label="Close" data-close>${icon('close')}</button>
      <h2 id="dealTitle">${heading}</h2><form>${fields}<div role="alert"></div><button type="submit" class="save">${submit}</button></form></div>`
    dialog.showModal()
  }
  function review(message){
    selected=board.reviews.find(x=>x.message===message)
    const r=selected
    internalForm('Conversation #'+r.conversation,`<p>Waiting since ${date(r.since)}</p>
      ${standalone?'':`<a href="./inbox?conversation=${r.conversation}">Open in Satis inbox</a>`}
      <label>Reviewer<select name="reviewer" required>${options({'':'Select reviewer',...board.agents},r.reviewer||'')}</select></label>
      <label>Backup<select name="backup">${options({'':'No backup',...board.agents},r.backup||'')}</select></label>
      <label>Disposition<select name="decision">${options(decisions,r.decision)}</select></label>
      <p class="notice">A new visitor message reopens this review. Saving here does not reply to the visitor.</p>`,'Save review')
  }
  function draft(index){
    selected=board.drafts[index]||{}
    const d=selected
    const candidates=Object.fromEntries(board.rows.filter(r=>!r.hold||r.id===d.deal).map(r=>[r.id,'#'+r.account+' · '+title(r)+' · '+r.id]))
    internalForm('Plan an offer',`<label>Opportunity<select name="deal" ${d.deal?'disabled':''} required>${options({'':'Select opportunity',...candidates},d.deal||'')}</select></label>
      <label>Offer<select name="offer" ${d.offer?'disabled':''}>${options(offers,d.offer)}</select></label>
      <div class="notice"><b>Suggested copy · AZ</b><p data-copy>${esc(templates[d.offer||'email'])}</p></div>
      <label>Channel<select name="channel">${options(channels,d.channel)}</select></label>
      <label>Proposed time<input type="datetime-local" name="planned" value="${datetime(d.planned||board.now+86400)}" required></label>
      <h3>Manual checks</h3>${Object.entries(checks).map(([k,v])=>`<label class="check"><input type="checkbox" name="checks" value="${k}" ${d.checks?.split(',').includes(k)?'checked':''}>${v}</label>`).join('')}
      <p class="notice">Unknown means unchecked. This draft cannot send messages.</p>`,'Save draft')
    dialog.querySelector('[name=channel]').onchange=()=>{dialog.querySelector('[value=permission]').checked=false}
    dialog.querySelector('[name=planned]').onchange=()=>{dialog.querySelector('[value=frequency]').checked=false}
    for(const key of ['deal','offer'])dialog.querySelector('[name='+key+']').onchange=()=>{
      dialog.querySelector('[data-copy]').textContent=templates[dialog.querySelector('[name=offer]').value]
      dialog.querySelectorAll('[name=checks]').forEach(box=>box.checked=false)
    }
  }
  function draw(){
    const rows=cohort(board.rows,days,board.now),r=report(rows)
    $('#brand').textContent=board.workspace
    $('#mode').textContent=board.sample?'Sample data':board.local?'Local Sayt data':board.manager?'Workspace':'My assignments'
    $('#stamp').textContent=['growth','automations'].includes(tab)?'':'Updated '+date(board.now)
    if(tab==='approvals'&&!board.canApprove)tab=salesHome(board)
    const special=['review','growth','legacy','automations','inspector','approvals','greetings'].includes(tab)
    const home=salesHome(board)
    $('#policy').textContent=board.local||board.sample?'Local preview · No messages sent':special?'':'Sales follow-ups require owner approval.'
    $('.deskMenu').hidden=!standalone||!board.manager
    $('#deskLinks').innerHTML=standalone&&board.manager?`<button data-tab="${home}">Sales</button><button data-tab="review">Inbox · Support review</button><button data-tab="growth">${board.sample?'Campaign drafts':'Campaigns'}</button>${board.sample?'':'<button data-tab="automations">Automations</button>'}`:''
    const views={[home]:'Sales',...(board.canApprove?{approvals:'Approvals'}:{}),...(home!=='activity'&&board.visitors?{activity:'Activity'}:{})}
    const more=Object.fromEntries(Object.entries({...tabs,...(board.manager&&board.greetings?{greetings:'Aysel greetings'}:{})}).filter(([key])=>key!==home))
    $('#areas').innerHTML=Object.entries(views).map(([key,label])=>
      `<button data-tab="${key}" aria-pressed="${tab===key}">${label}</button>`).join('')+
      `<select aria-label="More sales views"><option disabled ${Object.hasOwn(more,tab)?'':'selected'}>More</option>${options(more,tab)}</select>`+
      (board.canApprove&&section==='sales'?'<button data-offers>Offer Lab</button>':'')+
      (board.manager&&board.inspectable?`<button class="inspectorLink" data-tab="inspector" aria-pressed="${tab==='inspector'}">${icon('search')}Aysel inspector</button>`:'')
    const lab=$('#areas [data-offers]')
    if(lab)lab.onclick=()=>location.assign(standalone?'/sales/offers':location.pathname.replace(/\/$/,'')+'/offers')
    $('#areas select').onchange=e=>navigate(e.target.value)
    $('.saleswrap').classList.toggle('queueView',tab==='priority')
    $('#stats').hidden=special||tab==='priority'||tab==='activity'
    $('.priorityFilters').hidden=tab!=='priority'
    $('main>header h1').textContent=tab==='priority'?'Follow-ups':tab==='activity'?'Recent activity':tabs[tab]||'Sales overview'
    $('#queueLead').textContent=tab==='activity'?'Visits, registrations and purchases':''
    $('input[type=search]').placeholder=tab==='priority'?'Search':'Customer, ID, product or agent'
    $('nav').hidden=section!=='sales'
    $('main>header').hidden=special
    $('.filters').hidden=special||tab==='reports'
    if(special)return operations()
    const exceptions=board.priorities?.filter(item=>describe(item).review)
    const due=r.tasks.filter(x=>x.due<=board.now).length
    $('#stats').innerHTML=[
      exceptions?['priority','clock','Needs you',exceptions.length,'Support and exceptions']:['tasks','clock','Tasks due',due,r.tasks.length+' open tasks'],
      ['abandoned','bag','Abandoned',r.abandonedCount,r.abandoned.length>r.abandonedCount?r.abandoned.length+' items · Inactive 1h+':'Inactive for at least 1 hour'],
      ['renewals','refresh','Open renewals',r.renewals.length-r.recovered.length,r.recovered.length+' renewed'],
      ['reports','chart','Conversion',rate(r.won.length,r.fresh.length),r.won.length+' of '+r.fresh.length+' opportunities won']
    ].map(([view,symbol,label,value,hint])=>`<button data-tab="${view}"><span>${icon(symbol)} ${label}</span><b>${value}</b><small>${hint}</small></button>`).join('')
    const groups={opportunities:r.fresh,abandoned:r.abandoned,renewals:r.renewals,tasks:rows.filter(x=>x.status!=='closed')}
    $('.filters').hidden=tab==='reports'
    $('#owners').hidden=tab==='activity'||tab==='priority'
    if(tab==='priority'){
      $('#status').setAttribute('aria-label','Follow-up priority')
      const stats=board.approvalStats
      const otherFilters=Object.fromEntries(Object.entries(filters).filter(([key])=>!['ready','review',''].includes(key)))
      $('#status').innerHTML='<option disabled value="more">More filters</option>'+options(otherFilters,status)
      if(!Object.hasOwn(otherFilters,status))$('#status').value='more'
      const priorities=withActivity(board)
      const cutoff=days?board.now-days*86400:0
      const all=rank(priorities,'',cutoff)
      const items=rank(priorities,status,cutoff)
        .filter(x=>searchable([customer(x.account),'#'+x.account,x.need,x.reason,x.title,name(x.owner),x.instruction].join(' ')).includes(searchable(search)))
      page=Math.max(0,Math.min(page,Math.ceil(items.length/size)-1))
      const content=items.slice(page*size,page*size+size).map(x=>{
        const timing=queueTiming(x,board.now)
        const action=x.ready?(x.signup?x.title:'View draft'):x.title
        const service=x.need==='Unclear'?products[x.product]||'Sayt.az':x.need
        return `<button class="deal priorityRow" ${x.deal?'data-id="'+x.deal+'"':'data-visitor="'+esc(x.account)+'"'}>
          <span class="queueName" data-initials="${esc(board.names?.[x.account]?.trim().split(/\s+/).slice(0,2).map(part=>part[0]).join('').toLocaleUpperCase('az')||'#')}" title="${esc(customer(x.account))} · #${esc(x.account)}">${esc(customer(x.account))}</span>
          <span class="queueService">${icon(x.product)}${esc(service)}</span>
          <span class="queueTiming" data-tone="${timing.tone}" title="${esc(timing.hint)}">${esc(timing.label)}</span>
          <span class="queueAction" data-status="${x.ready?'draft':x.review?'attention':'quiet'}">${esc(action)}${icon('next')}</span>
        </button>`
      }).join('')
      $('.priorityFilters').innerHTML=[['ready','Awaiting approval',all.filter(x=>x.ready).length],['review','Needs you',all.filter(x=>x.review).length],['','All accounts',all.length]].map(([key,label,count])=>`<button data-queue="${key}" aria-pressed="${status===key}">${label} <b>${count}</b></button>`).join('')
      $('#results').innerHTML=`<div class="cols priorityRow"><span>Customer</span><span>Service</span><span>Expiry or activity · Baku</span><span>Next step</span></div>
        ${content||'<div class="empty">'+(status==='ready'&&!search?'No messages awaiting approval.':status==='review'&&!search?'No exceptions need your attention.':'No matching customers.')+'</div>'}${pagination(items.length)}
        ${stats&&status==='ready'?`<details class="approvalHistory"><summary>Approval history · 30 days</summary><p>${Number(stats.approved)} approved · ${Number(stats.skipped)} skipped · ${Number(stats.accepted)} accepted for sending · ${Number(stats.uncertain)} awaiting confirmation</p></details>`:''}`
      return
    }
    $('#status').setAttribute('aria-label',tab==='activity'?'Activity type':'Task status')
    if(tab==='activity'){
      $('#status').innerHTML=options({'':'All activity',Purchased:'Purchased',Renewed:'Renewed',Registered:'Registered',Visited:'Visited','Checkout started':'Checkout started','Product enquiry':'Product enquiry'},status)
      const items=activityFeed(board,days).filter(x=>(!status||x.event===status)&&
        searchable([customer(x.account),'#'+x.account,products[x.product],x.event,x.page].join(' ')).includes(searchable(search)))
      page=Math.max(0,Math.min(page,Math.ceil(items.length/size)-1))
      const content=items.slice(page*size,page*size+size).map(x=>`<button class="deal feed" ${x.event!=='Visited'&&x.deal?'data-id="'+x.deal+'"':'data-visitor="'+esc(x.account)+'"'}>
        <span class="product"><i>${icon(x.product)}</i>${identity(x.account,products[x.product])}</span>
        <span><span class="pill ${x.cents?'won':'open'}">${esc(x.event)}</span>${x.page?'<small>'+esc([x.page,x.action!=='page'&&x.action].filter(Boolean).join(' · '))+'</small>':''}</span>
        <span>${date(x.at)}</span><b>${x.cents?money({[x.currency]:x.cents}):''}</b>${icon('next')}</button>`).join('')
      const guests=(board.anonymous||[]).map(pages=>pages.filter(p=>(!days||p.at>=board.now-days*86400)&&searchable(p.page).includes(searchable(search)))).filter(pages=>pages.length)
      const anonymous=guests.length&&(!status||status==='Visited')?`<details class="guests"><summary>Anonymous visits · ${guests.length} guests</summary>${guests.map((pages,i)=>`<h3>Guest ${i+1}</h3>${pages.map(p=>`<div class="history">${esc(p.page)}<small>${date(p.at)}</small></div>`).join('')}`).join('')}</details>`:''
      $('#results').innerHTML=`${anonymous}<div class="cols feed"><span>Customer</span><span>Activity</span><span>When</span><span>Amount</span></div>
        ${content||'<div class="empty">No matching activity recorded.</div>'}${pagination(items.length)}`
      return
    }
    $('#owners').innerHTML=options({'':'All agents',...board.agents,none:'Unassigned'},owner)
    $('#status').innerHTML=options({'':'All task states',due:'Due now',open:'To do',working:'In progress',done:'Done',blocked:'On hold',closed:'Closed'},status)
    if(tab==='reports'){
      const cohort=board.conversion?.[days]
      const bar=(label,n,total)=>`<div class="bar"><strong>${label}</strong><div><i style="width:${total?100*n/total:0}%"></i></div><b>${n} / ${total} · ${rate(n,total)}</b></div>`
      const receipts=board.ledger?.filter(row=>!days||row.paid>=board.now-days*86400)
      const gross=receipts?.reduce((sum,x)=>{sum[x.currency]=(sum[x.currency]||0)+x.cents;return sum},{})
      $('#results').innerHTML=`<div class="reports">${receipts?`<h2>Imported payments</h2><p>${money(gross)} <small>· ${receipts.length} approved positive sales including ${receipts.filter(x=>x.kind==='renewal').length} renewals</small></p>
        <small>Payment date in the imported period. Includes sales with no recorded opportunity.</small>`:''}
        ${sourceReport(receipts,standalone)}
        <h2>${receipts?'Matched opportunities':'Confirmed sales'}</h2><p>${money(r.revenue)} <small>including ${money(r.recovery)} from renewals</small></p>
        ${bar('New sales',r.won.length,r.fresh.length)}${bar('Renewal recovery',r.recovered.length,r.renewals.length)}
        ${cohort?bar('First sale in 7 days',cohort.buyers,cohort.eligible):''}
        ${cohort?'<small>The registration window ends seven days ago so each account has a full week to convert.</small>':''}
        <h2>New sales by product</h2>${Object.entries(products).map(([key,name])=>{
          const deals=r.fresh.filter(x=>x.product===key)
          return deals.length?bar(name,deals.filter(x=>x.won).length,deals.length):''
        }).join('')||'No opportunities yet.'}
        <p class="note">Based on opportunities opened in the selected period. Wins require a matching approved sale. Task completion and deposits do not count. Revenue is gross and currencies are kept separate.</p></div>`
      return
    }
    const list=groups[tab].filter(x=>(!owner||(owner==='none'?!x.owner:String(x.owner)===owner))&&
      (!status||(status==='due'?actionable(x)&&x.due<=board.now:x.status===status))&&
      searchable([customer(x.account),title(x),name(x.owner),x.account,'#'+x.account,labels[x.stage],evidence(x)?.label,evidence(x)?.note].join(' ')).includes(searchable(search)))
      .sort((a,b)=>Number(actionable(b))-Number(actionable(a))||a.due-b.due)
    page=Math.max(0,Math.min(page,Math.ceil(list.length/size)-1))
    const markup=list.slice(page*size,page*size+size).map(x=>`<button class="deal" data-id="${x.id}">
      <span class="product"><i>${icon(x.product)}</i>${identity(x.account,title(x))}</span>
      <span>${signal(x)}${x.expires&&!x.won?'<small>'+esc(summary(x))+'</small>':''}</span>${avatar(x.owner)}<span class="due ${actionable(x)&&x.due<=board.now?'late':''}">${actionable(x)?followUpTime(x,board.now,date):'·'}<small>${esc(x.won?summary(x):x.hold?hold(x):actionable(x)?actions[x.nextAction]:'')}</small></span>
      <span>${pill(x.status)}</span>${icon('next')}</button>`).join('')
    $('#results').innerHTML=`<div class="cols"><span>Customer</span><span>Customer activity</span><span>Assigned to</span><span>Next follow-up</span><span>Task status</span></div>
      ${markup||'<div class="empty">No matching records</div>'}
      ${pagination(list.length)}`
  }
  function pagination(count){
    return `<div class="pages"><span>${count?page*size+1:0} to ${Math.min((page+1)*size,count)} of ${count}</span>
      <button data-page="-1" ${page?'':'disabled'}>Previous</button><button data-page="1" ${(page+1)*size>=count?'disabled':''}>Next</button></div>`
  }
  function priorityFor(account){return board.priorities?.find(x=>String(x.account)===String(account))}
  function briefing(account,deal){
    const item=priorityFor(account)
    if(!item||(deal&&item.deal!==deal.id))return ''
    const info=describe(item)
    const renewals=item.decision?.renewals??item.facts?.recentOrders?.filter(v=>v===item.product+':renew').length??0
    const expiry=item.expires&&['lapsed','expiring'].includes(item.stage)
    const step=[info.title,info.instruction].filter(Boolean).join(' · ')
    const intent={high:'High',medium:'Medium',low:'Low',unclear:'Unclear'}[info.likelihood]||'Unscored'
    return `<section class="priorityBrief">
      <div class="briefMetrics">
        <div><small>${expiry?(item.stage==='lapsed'?'Expired':'Expires'):'Signal'}</small><b>${esc(expiry?expiryDate(item.expires):info.reason)}</b></div>
        <div><small>Buying intent</small><b data-intent="${esc(info.likelihood)}">${intent}</b></div>
        ${renewals?`<div><small>Past renewals</small><b>${renewals}</b></div>`:''}
      </div>
      <div class="briefStep">${icon('next')}<strong>${esc(step)}</strong></div>
      ${item.decision?.lastRenewal?`<small>Last renewal for this service · ${expiryDate(item.decision.lastRenewal)}${item.decision.months?' · '+Number(item.decision.months)+' mo':''}</small>`:''}
      <details><summary>Why this recommendation?</summary>
        <p>${esc(item.analysis?.why||info.reason)}</p>
        <ul>${evidenceLines(item.facts).map(line=>`<li>${esc(line)}</li>`).join('')}</ul>
        ${item.decision?.topUpAfterRenewal===false?'<p>No later top-up in the last 90 days.</p>':''}
        <small>${item.analysis?'AI estimate':'Evidence only'}${item.checked?' · Checked '+date(item.checked):''}</small>
      </details></section>`
  }
  function visitor(account){
    const person=board.visitors.find(r=>String(r.account)===account)||board.ledger?.find(r=>String(r.account)===account)
    if(!person)return
    selected=person
    dialog.innerHTML=`<div class="detail"><button class="close" aria-label="Close" data-close>${icon('close')}</button>
      <h2 id="dealTitle">${esc(customer(person.account))}</h2>${briefing(account)}<div data-customer>Loading customer…</div></div>`
    dialog.showModal()
    const path=board.sample?'/'+person.deal+'/customer':'/visitors/'+person.account
    populate(person,path,true)
  }
  function populate(r,path,visitorOnly=false){
    const box=dialog.querySelector('[data-customer]')
    request(path,{method:'GET'}).then(res=>{
      if(!res.ok)throw Error()
      return res.json()
    }).then(data=>{
      if(!disposed&&dialog.open&&selected===r&&box.isConnected)
        showCustomer(box,visitorOnly?{...data,held:true}:{...data,priority:priorityFor(r.account)},r,board.sample,request)
    }).catch(()=>{box.textContent='Customer details unavailable.'})
  }
  function detail(id){
    selected=board.rows.find(r=>r.id===id)
    if(!selected)return
    const r=selected
    const brief=briefing(r.account,r)
    dialog.innerHTML=`<div class="detail"><button class="close" aria-label="Close" data-close>${icon('close')}</button>
      <small>ACCOUNT #${esc(r.account)} · OPPORTUNITY ${r.id}</small><h2 id="dealTitle">${esc(title(r))}</h2>
      ${brief?pill(r.status):signal(r)+' '+pill(r.status)}
      ${!brief||r.won?r.stage==='opportunity'?'':`<p>${esc(summary(r))}</p>`:''}
      ${brief}<div data-customer>Loading customer…</div>
      ${r.hold?`<div class="notice">On hold. ${esc(hold(r))}</div>`:''}
      ${r.won||r.hold||r.status==='closed'||priorityFor(r.account)?.signup?.ready?'':`<form><h3>Follow-up task</h3>
        <label>Assigned to<select name="owner" ${board.manager?'':'disabled'}>${options({'':'Unassigned',...board.agents},r.owner??'')}</select></label>
        <label>Task status<select name="status">${options({open:'To do',working:'In progress',done:'Done'},r.status)}</select></label>
        <label>Next action<select name="nextAction">${options(actions,r.nextAction)}</select></label>
        <label>Contact outcome<select name="outcome">${options(outcomes,'none')}</select></label>
        <label>Due in local time<input type="datetime-local" name="due" required value="${datetime(r.due)}"></label>
        <div role="alert"></div><button class="save" type="submit">Save task</button></form>`}
      <h3>Follow-up history</h3>${r.followups.map(h=>`<div class="history"><b>${esc(actions[h.action])} · ${esc(outcomes[h.outcome])}</b><small>${date(h.at)} · ${esc(name(h.actor))}</small></div>`).join('')}
      <h3>Activity</h3>${r.history.map(h=>`<div class="history"><b>${esc(events[h.event]||labels[h.event])}</b><small>${date(h.at)} ${h.actor?' · '+esc(name(h.actor))+' → '+esc(name(h.owner)):''}</small></div>`).join('')}</div>`
    dialog.showModal()
    const outcome=dialog.querySelector('[name=outcome]')
    if(outcome)outcome.onchange=()=>{
      if(outcome.value==='no_answer')dialog.querySelector('[name=due]').value=datetime(board.now+86400)
      if(['no_answer','later'].includes(outcome.value))dialog.querySelector('[name=status]').value='working'
      if(['declined','optout'].includes(outcome.value))dialog.querySelector('[name=status]').value='done'
    }
    populate(r,'/'+id+'/customer')
  }
  async function load(change=null,endpoint=null){
    if(saving)return
    saving=true
    if(!board)$('.saleswrap').dataset.initial='loading'
    $('#error').textContent=''
    $('#refresh').disabled=true
    if(change)dialog.querySelector('.save').disabled=true
    try{
      const response=await request(endpoint||(change?'/'+selected.id:''),change?{method:endpoint?'POST':'PATCH',body:JSON.stringify(change)}:{method:'GET'})
      if(disposed)return
      if([401,403].includes(response.status)){
        disposed=true
        disposeTheme()
        clearInterval(timer)
        root.textContent='Sales workspace access unavailable. Sign in again.'
        return
      }
      if(!response.ok)throw new Error(response.status===409?'Someone updated this task. Close and refresh before editing.':response.status===403?'Access denied.':'Could not load sales. Refresh to try again.')
      const result=await response.json()
      if(disposed)return
      if(!Array.isArray(result.rows))throw new Error('Invalid sales response')
      if(!board&&result.ledger){
        tab=salesHome(result)
        if(result.priorities)status=result.canApprove?'ready':'review'
      }
      if(section!=='sales'){
        if(!result.manager||!['review','growth','automations'].includes(section))throw new Error('Workspace access required.')
        if(tab!=='legacy')tab=section
      }
      board=result
      if(change)dialog.close()
      draw()
      $('.saleswrap').removeAttribute('data-initial')
    }catch(e){
      if(!disposed&&!board)$('.saleswrap').dataset.initial='error'
      if(!disposed)(change&&dialog.open?dialog.querySelector('form [role=alert]'):$('#error')).textContent=e.message
    }finally{
      saving=false
      if(!disposed){$('#refresh').disabled=false;if(dialog.querySelector('.save'))dialog.querySelector('.save').disabled=false}
    }
  }
  let approvalAccount=''
  function navigate(next,dueOnly=false,account=''){
    approvalAccount=account
    tab=next
    page=0;owner='';search=''
    status=tab==='priority'?(board.canApprove&&!dueOnly?'ready':'review'):tab==='tasks'&&dueOnly?'due':''
    $('input[type=search]').value=''
    draw()
  }
  const click=e=>{
    const btn=e.target.closest('button')
    if(!btn)return
    const d=btn.dataset
    if(btn.id==='refresh'){
      const panel=root.querySelector('.journeys,.approvalQueue')
      if(!panel?.refresh)return load()
      btn.disabled=true
      return panel.refresh().finally(()=>{btn.disabled=false})
    }
    if(d.queue!==undefined){status=d.queue;page=0;draw();return}
    if(d.close!==undefined)return dialog.close()
    if(d.approvals&&board.canApprove){
      dialog.close()
      return navigate('approvals',false,d.approvals)
    }
    if(d.turn)return inspectTurn(d.turn)
    if(d.flag)return inspectTurn(selected.id,d.flag==='on')
    if(d.flagged){flaggedOnly=!flaggedOnly;btn.setAttribute('aria-pressed',String(flaggedOnly));return renderTurns()}
    if(d.thread||d.allturns){
      threadId=d.thread?turns.find(row=>row.id===selected.id)?.chat:''
      flaggedOnly=false;turnSearch='';dialog.close();return inspector()
    }
    if(d.id)return detail(+d.id)
    if(d.visitor)return visitor(d.visitor)
    if(d.review)return review(+d.review)
    if(d.create||d.draft!==undefined)return draft(d.create?-1:+d.draft)
    if(d.tab){
      if(btn.closest('#deskLinks'))$('#deskLinks').hidePopover()
      navigate(d.tab,!!btn.closest('#stats'))
    }
    if(d.page){page+=Number(d.page);draw()}
  }
  root.addEventListener('click',click)
  $('input[type=search]').oninput=e=>{search=e.target.value;page=0;if(board)draw()}
  $('#owners').onchange=e=>{owner=e.target.value;page=0;draw()}
  $('#status').onchange=e=>{status=e.target.value;page=0;draw()}
  $('#range').onchange=e=>{days=Number(e.target.value);page=0;if(board)draw()}
  dialog.onsubmit=e=>{
    e.preventDefault()
    const f=e.target.elements
    if(f.decision)return load({conversation:selected.conversation,message:selected.message,version:selected.version,
      reviewer:Number(f.reviewer.value),backup:Number(f.backup.value)||null,decision:f.decision.value},'/reviews')
    if(f.offer){
      const deal=Number(f.deal.value)
      return load({deal,dealVersion:board.rows.find(r=>r.id===deal)?.version,version:selected.version||0,
        offer:f.offer.value,channel:f.channel.value,planned:Math.floor(new Date(f.planned.value).getTime()/1000),
        checks:new FormData(e.target).getAll('checks')},'/drafts')
    }
    load({version:selected.version,owner:Number(f.owner.value)||null,status:f.status.value,nextAction:f.nextAction.value,
      outcome:f.outcome.value,due:Math.floor(new Date(f.due.value).getTime()/1000)})
  }
  dialog.addEventListener('sales-decision',event=>{
    const item=board.priorities?.find(x=>x.deal===event.detail.deal)
    if(item){
      item.approval=event.detail.result
      const stats=board.approvalStats
      if(stats){
        if(item.approval==='skipped')stats.skipped++
        else if(item.approval==='accepted'){stats.approved++;stats.accepted++}
      }
      draw()
    }
  })
  dialog.onclose=()=>{if(!dialog.open){selected=null;dialog.replaceChildren()}}
  load()
  const timer=setInterval(()=>{if(!document.hidden&&!dialog.open&&!['growth','automations','legacy','approvals'].includes(tab))load()},60000)
  return ()=>{disposed=true;disposeTheme();clearInterval(timer);root.removeEventListener('click',click);root.replaceChildren()}
}
