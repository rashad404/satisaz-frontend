import {adminLinks} from './customer.mjs'
import {smsText} from './offer-messages.mjs'
import {birthdays} from './birthdays.mjs'
import {campaignCalendar,offerDraft,planNames,reasons,supportCampaign,winbackDraft} from './growth.mjs'

const h=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const date=at=>new Date(at*1000).toLocaleString('en-GB',{timeZone:'Asia/Baku',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})
const button=(label,cmd,n=0)=>'<button type="button" data-cmd="'+cmd+'" data-index="'+n+'">'+h(label)+'</button>'
const line=(title,info,actions='')=>'<div class="journeyRow"><div><strong>'+h(title)+'</strong><small>'+h(info)+'</small></div><div>'+actions+'</div></div>'
const types={domain:'Domain',hosting:'Hosting',email:'Business email',support:'Technical support'}
const options=list=>Object.entries(list).map(([key,label])=>'<option value="'+key+'">'+h(label)+'</option>').join('')
const channel={sms:'SMS',email:'Email',call:'Call',whatsapp:'WhatsApp'}
const ids=value=>value.trim().split(/[\s,;]+/).filter(Boolean)

export function holidayReport(x,before=0){
  const stages={clicked:'Link requests',visited:'Page visits',identified:'Signed in',selected:'Selected a plan',cart:'Added to cart',checkout:'Checkout',paid:'Purchased'}
  const actions={
    service:'Tapped a service',domain_pick:'Picked a saved domain',domain_type:'Started entering a domain',
    submit:'Tapped Add to cart',login_start:'Started login',login_success:'Completed login',
    login_cancel:'Closed login',login_blocked:'Login popup blocked',login_error:'Login failed',
    domain_missing:'Missing domain',domain_invalid:'Invalid domain',cart_attempt:'Requested cart update',
    duplicate:'Service already exists',phone:'Phone required',stale:'Cart changed',unavailable:'Offer unavailable',
    pending:'Order pending',session_expired:'Session expired',offer_conflict:'Another offer in cart',
    cart_busy:'Cart busy',invalid:'Cart validation failed',cart_error:'Cart update failed',load_error:'Offer failed to load'
  }
  const money=cents=>(cents/100).toFixed(2)+' AZN'
  const overall='<details class="holidayOverall"><summary>All offer traffic, including shared links</summary>'+
    line('Visits',x.visits)+line('Signed-in accounts',x.accounts)+line('Gifts redeemed',x.orders)+
    line('Paid services',money(x.cents))+Object.entries(x.byService).map(([k,n])=>line(types[k]||k,n)).join('')+'</details>'
  if(!x.email)return '<p>Individual tracking is unavailable.</p>'+overall
  const {totals,rows,next}=x.email
  const stats=Object.entries(stages).map(([key,label])=>'<div><b>'+h(totals[key])+'</b><small>'+label+'</small></div>').join('')
  const breakdown=x.email.steps?'<details class="holidayOverall"><summary>Service choices and checkout steps</summary>'+
    '<small>Each step counts a link once. Earlier emails may have incomplete activity.</small>'+
    Object.entries(types).filter(([key])=>key!=='domain').map(([key,label])=>line(label+' tab',x.email.services?.[key]||0)).join('')+
    Object.entries(actions).filter(([key])=>x.email.steps[key]).map(([key,label])=>line(label,x.email.steps[key])).join('')+'</details>':''
  const entries=rows.map(row=>{
    const events={...stages,clicked:'Link requested',visited:'Page visited',cart:'Added to cart',checkout:'Started checkout'}
    const steps=Object.keys(stages).filter(k=>row[k]).map(k=>({at:row[k],label:events[k]}))
    for(const step of row.steps||[]){
      if(Object.hasOwn(actions,step.event))steps.push({at:step.at,label:actions[step.event]+' - '+types[step.service]})
    }
    steps.sort((a,b)=>a.at-b.at)
    const last=steps.at(-1)?.label
    const recipient=Number(row.account)
    const profile=adminLinks({account:String(recipient),adminId:row.adminId},x.local!==false)?.user
    const product=row.product?(types[row.product]||row.product)+' / '+row.plan:''
    const label=row.identified?'Account #'+recipient:'Link sent to #'+recipient
    const progress=row.paid?money(row.cents):last
    return '<details class="holidayRecipient"><summary><span>'+h(label)+'</span><b>'+h(progress)+'</b></summary>'+
      '<small>Proposal #'+h(row.proposal)+(product?' / '+h(product):'')+'</small>'+
      (row.identified?'':'<small>Visitor identity unconfirmed.</small>')+
      steps.map(step=>'<div><span>'+h(step.label)+'</span><time>'+h(date(step.at))+'</time></div>').join('')+
      (profile?'<a target="_blank" rel="noopener noreferrer" href="'+h(profile)+'">Open recipient profile</a>':'')+'</details>'
  }).join('')
  return '<div class="holidayStats">'+stats+'<div><b>'+money(totals.cents)+'</b><small>Email revenue</small></div></div>'+
    '<small>Counted once per email link. Scanners can request links. Only matching signed-in accounts count toward sales. Times are in Baku. Only the latest occurrence of each step per service is shown.</small>'+breakdown+
    '<h3>Recipient activity</h3>'+(entries||'<p>No activity from individual links yet. Earlier shared links appear in overall results.</p>')+
    '<div class="journeyActions">'+(before?button('Latest','nyStats'):'')+(next?button('Older links','nyStats',next):'')+'</div>'+overall
}

export async function mountOutreach(root,request,tab,names={},deals=[],legacyCount=0){
  const auto=tab==='automations'
  let data,busy=false,view=auto?'upcoming':'plans',page=0
  const account=id=>names[id]||growth?.names?.[id]||'Account #'+id
  const byDeal=new Map(deals.map(deal=>[deal.id,deal]))
  let journey='renewal',growth=null,product='all'
  let reportPlan='',displayed=[],metric='all',medium='email'
  const money=p=>(p.cents/100).toFixed(2)+' '+p.currency
  function results(){
    const rows=(data.report||[]).filter(x=>(auto?!x.plan&&(x.journey||'renewal')===journey:!!x.plan&&(!reportPlan||String(x.plan)===reportPlan))&&x.channel===medium)
    const clicked=rows.filter(x=>x.clicks.length)
    const converted=rows.filter(x=>x.purchase)
    const purchases=converted.flatMap(x=>x.purchases?.length?x.purchases:[x.purchase])
    const totals=new Map()
    for(const p of purchases)totals.set(p.currency,(totals.get(p.currency)||0)+p.cents)
    const revenue=[...totals].map(([currency,cents])=>money({currency,cents})).join(' + ')||'0'
    const list={
      all:['Attempts',rows],
      sent:['Sent',rows.filter(x=>['sent','delivered'].includes(x.state))],
      delivered:['Delivered',rows.filter(x=>x.state==='delivered')],
      unique:['Unique clickers',clicked,new Set(clicked.map(x=>x.account)).size],
      clicks:['Total clicks',clicked,clicked.reduce((n,x)=>n+x.clicks.length,0)],
      renewed:[!auto||journey==='birthday'?'Purchases':'Renewals',converted,purchases.length],
      revenue:[!auto||journey==='birthday'?'Purchase revenue':'Renewal revenue',converted,revenue]
    }
    const other=rows.reduce((n,x)=>n+x.automated+x.anonymous+x.other,0)
    const picker=auto?'':'<label>Campaign<select data-report-plan><option value="">All campaigns</option>'+data.plans.map(p=>'<option value="'+p.id+'" '+(reportPlan===String(p.id)?'selected':'')+'>'+h(p.definition.title)+'</option>').join('')+'</select></label>'
    const controls=Object.entries(list).map(([key,[label,items,count]])=>
      '<button data-cmd="metric" data-key="'+key+'" aria-pressed="'+(metric===key)+'">'+label+'<strong>'+h(count??items.length)+'</strong></button>').join('')
    const html=picker+(auto?'<div class="journeyActions">'+['renewal','birthday'].map(k=>'<button data-cmd="journey" data-key="'+k+'" aria-pressed="'+(journey===k)+'">'+(k==='birthday'?'Birthdays':'Renewals')+'</button>').join('')+'</div>':'')+'<div class="resultHead"><strong>Last 30 days</strong><div>'+['email','sms'].map(k=>'<button data-cmd="medium" data-key="'+k+'" aria-pressed="'+(k===medium)+'">'+channel[k]+'</button>').join('')+'</div></div>'+
      '<div class="resultMetrics">'+controls+'</div><small>Clicks require a matching signed-in account. '+other+' unverified or automated visits excluded.</small>'+
      '<small>Purchases count once after the last matching verified click within 7 days. This shows association, not proof of impact.</small>'
    return {html,rows:list[metric][1]}
  }
  root.className='journeys'
  root.innerHTML='<p role="status">Loading…</p>'
  const api=async payload=>{
    const response=await request('/outreach',payload?{method:'POST',body:JSON.stringify(payload)}:{method:'GET'})
    const result=await response.json().catch(()=>null)
    if(!result||!response.ok)throw Error(response.status===422&&result?.message||'Unable to load changes. Refresh and try again.')
    return result
  }
  const icons={
    gift:'M3 9h18v4H3zM5 13v8h14v-8M12 9v12M12 9C3 9 4 1 8 3c2 1 3 4 4 6 1-2 2-5 4-6 4-2 5 6-4 6',
    domain:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2c-6 5-6 15 0 20 6-5 6-15 0-20',
    hosting:'M3 4h18v6H3zM3 14h18v6H3zM7 7h1M7 17h1',
    mail:'M2 5h20v14H2zM2 5l10 8L22 5',
    sms:'M4 3h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H9l-6 4V4a1 1 0 0 1 1-1M7 8h10M7 12h6',
    close:'M6 6l12 12M18 6L6 18',
    repeat:'M3 11a9 9 0 0 1 15-6l3 3m0-5v5h-5M21 13A9 9 0 0 1 6 19l-3-3m0 5v-5h5',
    arrow:'M9 6l6 6-6 6',plus:'M12 5v14M5 12h14'
  }
  const glyph=key=>`<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[key]}"/></svg>`
  const states={
    upcoming:['Planned','Eligibility is checked again before sending.'],
    previewed:['Not sent','Approval was tested without sending.'],
    skipped:['Skipped','No message was sent.'],cancelled:['Cancelled','No message was sent.'],
    suppressed:['Not sent','The account was no longer eligible.'],
    pending:['Unconfirmed','A request is pending. Check its outcome before retrying.'],
    accepted:['Accepted','The provider accepted the request. Delivery is unconfirmed.'],
    sent:['Sent','Sent by the provider. Delivery is unconfirmed.'],
    delivered:['Delivered','Delivery was confirmed.'],failed:['Failed','The attempt failed.'],
    replied:['Replied','A reply was recorded.'],unknown:['Unknown','Delivery could not be verified.']
  }
  const campaignText=p=>p.channels.map(k=>`<div class="messageSample"><small>${channel[k]}</small>${k==='email'?'<strong>'+h(p.subject)+'</strong>':''}<p>${h(k==='email'?p.body:p.sms)}</p></div>`).join('')
  const planFor=x=>data.plans.find(p=>p.id===x.plan)?.definition
  const service=x=>x.product||byDeal.get(x.deal)?.product
  const reminder=(copy,medium)=>{
    if(!copy)return '<p>Message unavailable. Refresh to try again.</p>'
    const {subject,body,button:caption,url}=medium==='sms'&&copy.sms?copy.sms:copy
    const email=medium==='email'
    return '<div class="messageSample"><small>'+channel[medium]+'</small>'+
      (email?'<strong>'+h(subject)+'</strong>':'')+'<p>'+h(body)+'</p>'+
      (email?'<button type="button" disabled class="previewCta">'+h(caption)+'</button>':'<p>'+h(caption)+':</p>')+
      '<small>'+h(url)+'</small></div>'
  }
  const status=x=>states[x.state]||states.unknown
  const badge=(label,tone='')=>`<span class="journeyStatus ${h(tone)}">${h(label)}</span>`
  const empty=(title,detail)=>`<div class="journeyEmpty"><strong>${h(title)}</strong><small>${h(detail)}</small></div>`
  function render(){
    const {plans,owner,offsets,pending,history,recent}=data
    const upcoming=[...(data.upcoming||[]),...pending.filter(x=>x.kind!=='campaign').map(x=>({...x,review:true}))]
      .sort((a,b)=>a.due-b.due)
    const featured=['novruz','ramadan','newyear','blackfriday']
    const rank=p=>featured.includes(p.occasion)?featured.indexOf(p.occasion):featured.length
    const calendar=campaignCalendar(data.now||Date.now()/1000).sort((a,b)=>rank(a)-rank(b))
    const opportunities=(growth?.offers||[]).filter(x=>product==='all'||x.product===product)
    const groups=auto?{
      upcoming:['Upcoming',upcoming],
      history:['History',history.filter(x=>x.source==='satis')]
    }:{
      plans:['Campaigns',plans],
      opportunities:['Opportunities',opportunities],
      calendar:['Calendar',calendar],
      queue:['Approvals',pending.filter(x=>x.kind==='campaign')],
      reviews:['Decisions',recent.filter(x=>x.kind==='campaign'&&x.state!=='pending')]
    }
    const result=results()
    groups.results=['Results',result.rows]
    const items=groups[view][1]
    page=Math.max(0,Math.min(page,Math.ceil(items.length/10)-1))
    displayed=items.slice(page*10,page*10+10)
    const tabs=Object.entries(groups).map(([key,[name,list]])=>
      `<button data-cmd="show" data-view="${key}" aria-pressed="${view===key}">${name} ${key==='opportunities'&&!growth?'':'<span>'+list.length+'</span>'}</button>`).join('')
    const rules=Object.entries(offsets).map(([key,days],i)=>`
      <article class="journeyRule">
        <div class="ruleName"><i>${glyph(key)}</i><div><strong>${types[key]} renewal</strong><small>Email and SMS</small></div></div>
        <div class="journeyTrack">${days.map(day=>`<span>${day} ${day===1?'day':'days'} before</span>`).join('')}<span>Expiry</span></div>
        ${button('View template','rule',i)}
      </article>`).join('')
    const plansHtml=(view==='plans'?displayed:[]).map(({definition:p,status,id})=>{
      const audience=[p.segment==='winback'&&'Former customers · '+p.inactiveDays+' days inactive',p.has&&types[p.has]+' customers',p.lacks&&'Without '+types[p.lacks],p.include?.length&&p.include.length+' selected'].filter(Boolean).join(' · ')||'All eligible accounts'
      return `<article class="journeyPlan"><div class="ruleName"><i>${glyph(p.schedule==='once'?'mail':'repeat')}</i>
        <div><strong>${h(p.title)}</strong><small>${h(audience)}</small></div></div>
        <div>${h(p.channels.map(k=>channel[k]).join(' + '))}<small>${h(p.schedule)} · ${h(p.start.replace('T',' '))}</small></div>
        ${badge({draft:'Draft',paused:'Paused',scheduled:'Scheduled',cancelled:'Cancelled'}[status]||status,status)}
        ${button('View campaign','plan',id)}</article>`
    })
    const entries=view==='calendar'?displayed.map((p,i)=>line(p.title,p.start?p.start.slice(0,10)+' · Annual':p.occasion==='birthday'?'Daily at 10:00 Baku':p.occasion==='anniversary'?'Choose a cohort date':'Choose a confirmed date',p.occasion==='birthday'?button('Open automation','birthdays'):button('Use draft','occasion',i))).join(''):
      view==='opportunities'?displayed.map((x,i)=>line(account(x.account)+' · '+types[x.product],reasons[x.reason][0],button('Review','offer',i))).join(''):
      (view==='plans'?[]:displayed).map((x,i)=>`<button class="journeyEntry" data-cmd="${view==='queue'||x.review?'view':'entry'}" data-index="${view==='queue'||x.review?x.id:i}">
      <span><strong>${h(account(x.account))}</strong><small>${h([channel[x.channel],planFor(x)?.title||types[service(x)],x.offset?(x.offset===1?'1 day before expiry':x.offset+' days before expiry'):''].filter(Boolean).join(' · '))}</small></span>
      <time>${date(x.at||x.due||x.updated)}</time>
      ${view==='results'?badge(x.purchases?.length>1?x.purchases.length+' purchases':x.purchase?money(x.purchase):x.clicks.length?x.clicks.length+' clicks':status(x)[0],x.state):view==='queue'||x.review?badge('Review'):badge(status(x)[0],x.state)}`+
      glyph('arrow')+'</button>').join('')
    const descriptions={
      opportunities:['No matches','Try a different service or refresh the latest account evidence.'],
      results:['No matching messages',auto?'Only tracked reminders appear here. Previews are excluded.':'Campaigns are in preview. Drafts and tests do not count as sends.'],
      upcoming:data.upcoming?['No upcoming reminders','No eligible reminders in the next seven days.']:['Upcoming reminders unavailable','Please refresh to try again.'],
      history:['No messages yet','Messages appear here after a sending attempt.'],
      queue:['Nothing waiting for approval','Individual requests will appear here when they are ready.'],
      reviews:['No campaign decisions yet','Skipped and previewed messages appear here.']
    }
    const starters=`<div class="journeyEmpty"><strong>Create your first campaign</strong><small>Start with a one-time announcement or repeat an offer on a schedule.</small>
      <div class="journeyGrid">${[['mail','One-time','Choose a date and audience'],['repeat','Recurring','Repeat weekly, monthly or yearly']].map(([key,name,desc],i)=>`<button data-cmd="create" data-index="${i}"><i>${glyph(key)}</i><span><strong>${name}</strong><small>${desc}</small></span>${glyph('arrow')}</button>`).join('')}</div></div>`
    const note={opportunities:'One suggestion per account. Review the need before offering a service.',calendar:'Choose a starting draft. Confirm dates and offers before scheduling.',results:auto?'Satis messages':'Campaign results only',plans:'Scheduling prepares drafts. Each message needs your approval.',queue:'Approve or skip each proposed message.',reviews:'These are review decisions, not delivery receipts.',
      upcoming:'Next 7 days · Baku time. Eligibility is checked again before sending.',
      history:'Baku time · Sent means the provider sent the message. Delivered means arrival was confirmed.'}[view]
    root.innerHTML=`<div class="journeyHead">
      <div><h2>${auto?'Automations':'Campaigns'}</h2><small>${auto?'Renewal reminders and birthdays · Baku time':'Choose who to reach, what to say and when to follow up.'}</small></div>
      ${auto?'':button('+ New campaign','create')}</div>
      ${auto?`<div class="journeyGrid">${rules}
        <article class="journeyRule birthdayRule">
          <div class="ruleName"><i>${glyph('gift')}</i><div><strong>Birthdays</strong><small>Daily at 10:00 Baku</small></div></div>
          <div class="journeyTrack"><span>Match</span><span>Draft</span><span>Apply policy</span></div>
          <div class="journeyActions">${button('Review birthdays','birthdays')}${button('See example','birthdaySample')}</div>
        </article></div>
      <details class="journeySteps"><summary>Follow-up rules</summary>
        ${line('New registration','After 45 minutes · Suggest one relevant follow-up for approval.')}
        ${line('Unfinished checkout','After 30 minutes of inactivity · Prepare requested help. Pending payments stay on hold.')}
        ${line('After expiry','Day 2 · WhatsApp draft. Day 5 · Suggest a call for valuable customers who haven’t replied.')}
      </details>`:''}
      <div class="journeyTabs">${tabs}</div>
      <div role="status" class="journeyNote">${note}${view==='history'&&history.length>=100?' Showing the latest 100 records.':''}</div>
      ${view==='plans'?'<div class="journeyActions">'+(data.owner?button('2027 · 20 + 27 ₼','ny')+button('2027 results','nyStats'):'')+button('Win back former customers','winback')+button('Maintenance','maintenance')+button('Modernization','modernization')+'</div>':''}
      ${view==='results'?result.html:''}
      ${view==='opportunities'&&growth?growthPanel():''}
      ${view==='plans'?(plansHtml.join('')||starters):(entries||empty(...descriptions[view]))}
      ${items.length>10?`<div class="journeyPager">${button('Previous','back')}<span>${page+1} / ${Math.ceil(items.length/10)}</span>${button('Next','next')}</div>`:''}
      <div class="journeyFoot">${!auto&&legacyCount?'<button data-tab="legacy">Earlier drafts</button>':'<span></span>'}<span>Baku time</span></div>
      <p role="alert"></p><dialog aria-label="Message details"></dialog>`
    const picker=root.querySelector('[data-report-plan]')
    if(picker)picker.onchange=()=>{reportPlan=picker.value;page=0;render()}
    if(items.length>10){
      root.querySelector('[data-cmd=back]').disabled=!page
      root.querySelector('[data-cmd=next]').disabled=(page+1)*10>=items.length
    }
  }
  function growthPanel(){
    const {support,accounts,offers,permissions}=growth
    const target=support.paying>=100?1000:100
    const remaining=Math.max(0,target-support.paying)
    const filters=Object.entries({all:'All',support:'Support',email:'Email',hosting:'Hosting'}).map(([k,name])=>
      '<button data-cmd="filterOffers" data-key="'+k+'" aria-pressed="'+(product===k)+'">'+name+' · '+offers.filter(o=>k==='all'||k===o.product).length+'</button>').join('')
    return '<div class="growthPanel"><div><strong>Technical support</strong><small>'+support.paying+' paying customers · Goal '+target+'</small>'+
      '<progress aria-label="Paying support customers" value="'+Math.min(target,support.paying)+'" max="'+target+'"></progress>'+
      '<small>'+(remaining?remaining+' more to reach '+target.toLocaleString('en-US'):'Goal reached')+' · '+support.renewed+' renewed · '+support.cancelled30+' cancellations in 30 days</small></div>'+button('View plans','supportPlans')+'</div>'+
      '<div class="journeyActions">'+button('Maintenance campaign','maintenance')+button('Modernization campaign','modernization')+'</div>'+
      '<div class="journeyActions">'+filters+'</div><small>'+accounts+' accounts checked · Suggestions only</small>'+
      (permissions?'<small>Email audience · '+permissions.email+' · Verified SMS '+permissions.sms+' · Birthdays today '+permissions.birthdays+'</small>':'')
  }
  function open(html,preview=false){
    const d=root.querySelector('dialog')
    d.classList.toggle('renewalDialog',preview)
    d.innerHTML='<div class="composer">'+html+'<p role="alert"></p></div>'
    d.onclick=e=>{if(e.target===d)d.close()}
    if(!d.open)d.showModal()
    d.scrollTop=0
    return d
  }
  function giftPreview(area,copy){
    const frame=document.createElement('iframe')
    frame.setAttribute('sandbox','')
    frame.title='New Year email'
    frame.style.cssText='border:0;width:100%;height:55vh;display:block'
    frame.srcdoc=copy.html.replaceAll('href="https://sayt.az/2027"','href="#"').replaceAll('{{unsubscribe_link}}','#')
    if(['localhost','127.0.0.1'].includes(location.hostname))frame.srcdoc=frame.srcdoc.replaceAll('https://sayt.az/campaigns/2027/', 'http://127.0.0.1:3001/campaigns/2027/')
    area.append(frame)
  }
  function compose(p={}){
    const services=options({'':'Any',...types})
    const library=kind=>'<label>Saved '+kind+'<select data-lib="'+kind+'"><option value="">Choose…</option>'+options(Object.fromEntries(data.library.filter(x=>x.kind===kind).map(x=>[x.id,x.title])))+'</select></label>'
    const d=open('<form><div class="journeyRow"><h2>New campaign</h2>'+button('Close','close')+'</div>'+
      '<input type="hidden" name="occasion"><label>Name<input name="title" required maxlength="90"></label>'+
      '<h3>1 · Audience</h3>'+library('segment')+
      '<label>Customer group<select name="segment">'+options({all:'All eligible customers',winback:'Former buyers without active services',active:'Active customers',repeat_support:'Repeated resolved support requests',new:'No previous purchase'})+'</select></label>'+
      '<label data-inactive>Days since last purchase<input type="number" min="1" max="3650" name="inactiveDays" value="90"></label>'+
      '<div class="pair"><label>Has service<select name="has">'+services+'</select></label><label>Exclude service<select name="lacks">'+services+'</select></label></div>'+
      '<details><summary>Refine audience</summary>'+
      '<label>Minimum service age in days<input type="number" min="0" name="minimumAge" value="0"></label>'+
      '<label>Purchased in last N days · 0 for any<input type="number" min="0" name="purchaseDays" value="0"></label>'+
      '<label>Days between offers<input type="number" min="0" name="cooldown" value="30"></label>'+
      '<label>Only account IDs<input name="include" placeholder="Comma separated"></label><label>Exclude IDs<input name="exclude"></label></details>'+
      '<h3>2 · Message</h3>'+library('template')+
      '<label>Link destination<select name="target">'+options({general:'Sayt.az homepage',...types})+'</select></label>'+
      '<div class="pair"><label><input type="checkbox" name="email" checked> Email</label><label><input type="checkbox" name="smsOn"> SMS</label></div>'+
      '<div data-email><label>Subject<input name="subject" maxlength="160"></label><label>Email body<textarea name="body" maxlength="1200"></textarea></label></div>'+
      '<div data-sms><label>SMS<textarea name="sms" maxlength="1000"></textarea></label><small></small></div>'+
      '<details><summary>Discount proposal</summary><label>Discount %<input type="number" name="discount" min="0" max="99" value="0"></label><small>Planning only. No price changes. Scheduling is blocked until checkout supports the offer.</small></details>'+
      '<h3>3 · Schedule</h3><div class="pair"><label>Starts in Baku<input type="datetime-local" name="start" required></label><label>Repeat<select name="schedule">'+options({once:'Once',daily:'Daily',weekly:'Weekly',monthly:'Monthly',annual:'Annually'})+'</select></label></div>'+
      '<details><summary>Preview message</summary><div data-message></div></details><p role="status"></p><div class="pair">'+button('Check audience','preview')+button('Save draft','save')+'</div><details><summary>Reuse under this name</summary>'+button('Save audience','segment')+button('Save template','template')+'</details></form>')
    const form=d.querySelector('form'),f=form.elements
    form.onsubmit=e=>e.preventDefault()
    const refresh=()=>{
      d.querySelector('[data-inactive]').hidden=f.segment.value!=='winback'
      d.querySelector('[data-email]').hidden=!f.email.checked
      d.querySelector('[data-sms]').hidden=!f.smsOn.checked
      d.querySelector('[data-sms] small').textContent=smsText(f.sms.value).length+' characters'
      d.querySelector('[role=status]').textContent=''
      d.querySelector('[data-message]').innerHTML=campaignText({channels:[...(f.email.checked?['email']:[]),...(f.smsOn.checked?['sms']:[])],subject:f.subject.value,body:f.body.value,sms:smsText(f.sms.value)})
    }
    const fill=obj=>{
      for(const [k,v] of Object.entries(obj))if(f.namedItem(k))f.namedItem(k).value=v
      if(obj.channels){f.email.checked=obj.channels.includes('email');f.smsOn.checked=obj.channels.includes('sms')}
      refresh()
    }
    if(p.occasion==='newyear2027'){
      form.querySelectorAll('[data-lib]').forEach(select=>select.closest('label').hidden=true)
      f.start.min='2026-12-26T00:00';f.start.max='2027-01-05T23:59'
      f.target.querySelectorAll('option').forEach(o=>o.disabled=!['hosting','email','support'].includes(o.value))
      f.schedule.value='once'
      f.schedule.closest('label').hidden=true
      f.discount.closest('details').hidden=true
      for(const field of [f.body,f.subject,f.sms])field.readOnly=true
      f.email.onchange=()=>{f.smsOn.checked=!f.email.checked;refresh()}
      f.smsOn.onchange=()=>{f.email.checked=!f.smsOn.checked;refresh()}
      const sample=document.createElement('div')
      f.target.closest('label').after(sample)
      const preview=async()=>{
        const target=f.target.value
        sample.textContent='Loading 2027 preview…'
        f.subject.value=f.body.value=f.sms.value=''
        d.querySelectorAll('[data-cmd="save"],[data-cmd="preview"]').forEach(btn=>btn.disabled=true)
        try{
          const {copy,sms}=await api({action:'newYearPreview',target})
          if(target!==f.target.value)return
          f.body.value=copy.body;f.subject.value=copy.subject;f.sms.value=sms
          d.querySelectorAll('[data-cmd="save"],[data-cmd="preview"]').forEach(btn=>btn.disabled=false)
          sample.replaceChildren()
          const detail=document.createElement('details')
          detail.innerHTML='<summary>See festive email · sayt.az/2027</summary>'
          sample.append(detail);giftPreview(detail,copy)
          refresh()
        }catch{sample.textContent='Preview unavailable. Reopen the draft.'}
      }
      f.target.onchange=preview
      fill(p);preview()
    }else fill(p)
    form.oninput=refresh
    form.onchange=e=>{if(e.target.dataset.lib&&e.target.value)fill(data.library.find(x=>x.id===Number(e.target.value)).definition)}
  }
  const birthdayAction=birthdays({root,api,open,line,button,badge,empty,channel,date,types,h})
  root.onclick=async e=>{
    const b=e.target.closest('[data-cmd]')
    if(!b||busy)return
    const action=b.dataset.cmd,id=Number(b.dataset.index),p=data.plans.find(x=>x.id===id)
    const d=root.querySelector('dialog')
    if(action==='close')return d.close()
    if(action.startsWith('birthday'))return birthdayAction(action,id,b,d)
    if(action==='journey'){journey=b.dataset.key;page=0;return render()}
    if(action==='metric'){metric=b.dataset.key;page=0;return render()}
    if(action==='medium'){medium=b.dataset.key;page=0;return render()}
    if(action==='show'){
      if(b.dataset.view==='opportunities'){
        busy=true;b.disabled=true
        try{growth=await api({action:'growth'})}
        catch{root.querySelector('[role=alert]').textContent='Cannot load account evidence. Please try again.';return}
        finally{busy=false;b.disabled=false}
      }
      view=b.dataset.view;page=0;return render()
    }
    if(action==='filterOffers'){product=b.dataset.key;page=0;return render()}
    if(action==='ny')return compose({...p?.definition,title:'2027 · 20 + 27 ₼ · '+(types[p?.definition?.target]||'Hosting'),target:p?.definition?.target||'hosting',channels:['email'],occasion:'newyear2027',discount:0,schedule:'once',start:p?.definition?.start||'2026-12-28T11:00'})
    if(action==='nyStats'){
      const popup=open(line('New Year 2027','Email activity',button('Close','close'))+'<div data-holiday role="status">Loading results...</div>')
      const box=popup.querySelector('[data-holiday]')
      try{
        const x=await api({action:'newYearStats',before:id})
        box.innerHTML=holidayReport(x,id)
      }catch{box.textContent='Results unavailable. Please try again.'}
      return
    }
    if(action==='winback')return compose(winbackDraft())
    if(action==='occasion')return compose(displayed[id])
    if(action==='prepareOffer')return compose(offerDraft(displayed[id]))
    if(action==='next'||action==='back'){page+=action==='next'?1:-1;return render()}
    if(action==='create'||action==='copy')return compose(p?.definition||{schedule:id?'weekly':'once'})
    const title=text=>line(text,'',button('Close','close'))
    if(['maintenance','modernization'].includes(action))return compose(supportCampaign(action))
    if(action==='supportPlans'){
      const s=growth.support
      return open(title('Technical support')+line(s.paying+' paying customers',s.renewed+' have renewed · '+s.cancelled30+' cancellations in 30 days')+
        s.plans.map(p=>line(planNames[p.key]||p.key,p.monthly+' AZN monthly · '+p.annual+' AZN annually',badge(p.accounts+' customers'))).join('')+
        '<p>Active subscriptions with matching approved payments. '+s.unmatched+' unmatched subscriptions excluded.</p>')
    }
    if(action==='offer'){
      const x=displayed[id]
      return open(title(account(x.account))+line(types[x.product],reasons[x.reason][0])+
        line('Active services',x.active.map(k=>types[k]).join(' · '))+
        '<div class="messageSample"><small>Question to start with</small>'+h(reasons[x.reason][1])+'</div>'+
        '<p>The campaign checks contact preferences before sending.</p>'+
        button('Create draft','prepareOffer',id))
    }
    if(action==='plan'){
      const def=p.definition
      return open(title(def.title)+line('Schedule',p.status+' · '+def.schedule+' · '+def.start.replace('T',' ')+' Baku')+
        line('Audience',[def.segment==='winback'&&'Former buyers · '+def.inactiveDays+' days inactive',def.has&&types[def.has],def.minimumAge&&def.minimumAge+' days or more',def.lacks&&'Without '+types[def.lacks]].filter(Boolean).join(' · ')||'Eligible customers')+
        line('Link destination',def.occasion==='newyear2027'?'sayt.az/2027':types[def.target]||'Sayt.az homepage')+campaignText(def)+(def.discount?line('Proposed discount',def.discount+'% · Not applied'):'')+'<div class="journeyActions">'+button('Copy','copy',id)+(data.owner&&def.occasion==='newyear'&&['hosting','support','email'].includes(def.target)?button('Copy as 20 + 27 ₼','ny',id):'')+(data.owner&&p.status!=='cancelled'?
        button(p.status==='scheduled'?'Pause':p.status==='paused'?'Resume':'Schedule',p.status==='scheduled'?'paused':'scheduled',id)+button('Cancel','cancelled',id):'')+'</div>')
    }
    if(action==='rule'){
      const [key,days]=Object.entries(data.offsets)[id]
      const popup=open(title(types[key]+' reminder')+badge('Template','shadow')+
        '<p>Select an upcoming reminder to see the customer’s message.</p>'+
        '<div class="journeyActions">'+days.map(day=>button(day+' '+(day===1?'day':'days')+' before','offset',day)).join('')+'</div><div data-sample></div>')
      const sample=day=>{
        popup.querySelector('[data-sample]').innerHTML=['email','sms'].map(k=>reminder(data.templates?.[key]?.[day],k)).join('')
        popup.querySelectorAll('[data-cmd=offset]').forEach(node=>node.setAttribute('aria-pressed',String(Number(node.dataset.index)===day)))
      }
      popup.querySelector('.journeyActions').onclick=event=>{
        const target=event.target.closest('[data-cmd=offset]')
        if(target)sample(Number(target.dataset.index))
      }
      return sample(days[0])
    }
    if(action==='offset')return
    if(action==='entry'){
      const item=displayed[id]
      const report=view==='history'&&item.message?data.report?.find(row=>row.message===item.message):null
      const x=report||item,product=service(x),def=planFor(x)
      const [label,description]=status(x)
      if(view==='results'||report){
        const popup=open(title(account(x.account))+badge(label,x.state)+'<p>'+description+'</p>'+
          line(channel[x.channel]+' · '+(x.plan?planFor(x)?.title:x.journey==='birthday'?'Birthday':types[x.product]),'Attempted '+date(x.at)+' Baku')+
          (x.confirmed?line('Provider update',date(x.confirmed)):'')+
          line('Verified clicks · '+x.clicks.length,x.clicks.map(date).join(' · '))+
          line('Excluded visits',x.anonymous+' unsigned · '+x.automated+' automated · '+x.other+' different account')+
          (x.purchases?.length?x.purchases:x.purchase?[x.purchase]:[]).map(p=>line((x.plan||x.journey==='birthday'?'Purchased · ':'Renewed · ')+money(p),date(p.paid))).join('')+
          '<div data-copy>Loading message…</div>')
        const slot=popup.querySelector('[data-copy]')
        try{
          const {copy}=await api({action:'reminderCopy',message:x.message})
          slot.innerHTML=copy?campaignText({channels:[x.channel],subject:copy.subject,body:copy.body,sms:copy.body})+badge(copy.button):'No saved copy.'
        }catch{slot.textContent='Unable to load the original message.'}
        return
      }
      if(x.state==='upcoming'){
        const email=x.channel==='email'
        const heading=channel[x.channel]+' preview'
        const popup=open(`<div class="renewalHead">
          <span class="renewalIcon">${glyph(email?'mail':'sms')}</span>
          <strong>${h(heading)}</strong>${badge('Planned','upcoming')}
          <button type="button" data-cmd="close" aria-label="Close">${glyph('close')}</button>
        </div>
        <div class="renewalMeta"><strong>${h(account(x.account))}</strong>
          <span>${h(types[product]||'Service')} renewal · ${date(x.due)} Baku</span>
        </div>
        <div data-reminder role="status" aria-busy="true" aria-label="Loading message">
          <div class="renewalPaper loadingCopy" aria-hidden="true">
            <span class="renewalBrand">Sayt.az</span>
            ${email?'<i class="subjectLine"></i>':''}
            <i></i><i></i><i class="shortLine"></i>
            ${email?'<i class="buttonLine"></i>':''}<i class="linkLine"></i>
          </div>
        </div>`,true)
        const slot=popup.querySelector('[data-reminder]')
        try{
          const {preview}=await api({action:'upcoming',key:x.key})
          if(!popup.open||!slot.isConnected)return
          if(!preview||preview.channel!==x.channel){
            slot.innerHTML='<div class="renewalPaper">This reminder is no longer eligible or has already been sent. Refresh to check History.</div>'
            return
          }
          const expiry=new Date(preview.expires+'T00:00:00Z').toLocaleDateString('en-GB',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'})
          slot.innerHTML=`<div class="renewalPaper" lang="az">
            <span class="renewalBrand">Sayt.az</span>
            ${email?'<strong class="renewalSubject">'+h(preview.subject)+'</strong>':''}
            <p>${h(preview.body)}</p>
            ${email?'<button type="button" class="previewCta" disabled>'+h(preview.button)+'</button>':'<span>'+h(preview.button)+'</span>'}
            <span class="renewalUrl">${h(preview.url)}</span>
          </div>
          <div class="renewalFoot"><span>Preview only</span><span>Expiry · ${h(expiry)}</span></div>`
        }catch{
          if(popup.open&&slot.isConnected)slot.innerHTML='<div class="renewalPaper">Could not verify the service. '+button('Try again','entry',id)+'</div>'
        }finally{
          slot.setAttribute('aria-busy','false')
          slot.removeAttribute('aria-label')
        }
        return
      }
      return open(title(account(x.account))+badge(label,x.state)+'<p>'+description+'</p>'+
        line(channel[x.channel],'Satis · '+date(x.at||x.updated||x.due)+' Baku')+
        (def?campaignText({...def,channels:[x.channel]}):'<p>See Results for saved reminder messages.</p>'))
    }
    if(action==='campaignDecision'){
      const popup=b.closest('dialog')
      busy=true;b.disabled=true
      try{
        const result=await api({action,id,stamp:popup.dataset.stamp})
        popup.close()
        data=await api()
        render()
        root.querySelector('.journeyNote').textContent=status({state:result.status}).join(' · ')
      }catch(err){popup.querySelector('[role=alert]').textContent=err.message}
      finally{busy=false}
      return
    }
    if(action==='view'){
      const x=data.pending.find(x=>x.id===id),def=data.plans.find(y=>y.id===x.plan)?.definition
      if(def&&data.owner){
        const popup=open(title(account(x.account))+'<div data-draft>Checking eligibility…</div>')
        const area=popup.querySelector('[data-draft]')
        try{
          const review=await api({action:'campaignReview',id})
          if(!area.isConnected||!popup.open)return
          popup.dataset.stamp=review.stamp
          area.innerHTML=line(channel[x.channel],review.recipient)+reminder({...review.copy,url:review.destination},x.channel)+
            '<p>'+(review.live?'Approval sends this message immediately.':'Preview only. No message will be sent.')+'</p>'+
            button(review.live?'Approve and send':'Test approval','campaignDecision',id)+button('Skip','skip',id)
          if(review.copy.html)giftPreview(area,review.copy)
        }catch(err){area.textContent=err.message;area.insertAdjacentHTML('beforeend',button('Skip','skip',id))}
        return
      }
      return open(line(names[x.account]||'Account #'+x.account,channel[x.channel],button('Close','close'))+
        '<p>'+h(def?(x.channel==='email'?def.subject+'\n\n'+def.body:def.sms):'Review this follow-up in Sales.')+'</p>'+
        (data.owner?(def?button('Preview approval','approve',id):'')+button('Skip','skip',id):''))
    }
    if(action==='cancelled'&&!confirm('Cancel this schedule and discard pending messages?'))return
    const payload={action,id,version:p?.version}
    if(['preview','save','segment','template'].includes(action)){
      const form=d.querySelector('form')
      if(!form.reportValidity())return
      const plan=Object.fromEntries(new FormData(form)),f=form.elements
      delete plan.email
      delete plan.smsOn
      plan.channels=[...(f.email.checked?['email']:[]),...(f.smsOn.checked?['sms']:[])]
      for(const k of ['minimumAge','purchaseDays','inactiveDays','cooldown','discount'])plan[k]=Number(plan[k])
      for(const k of ['include','exclude'])plan[k]=ids(plan[k])
      payload.plan=plan
    }
    busy=true;b.disabled=true
    try{
      const result=await api(payload)
      if(action==='preview'){
        d.querySelector('[role=status]').textContent=(result.matched??result.accounts)+' matched · '+result.accounts+' eligible accounts · '+result.counts.email+' emails · '+result.counts.sms+' SMS\n'+Object.entries(result.excluded).map(([k,v])=>k+' · '+v+' channels').join('\n')
      }else{
        data=result
        if(action==='segment'||action==='template')d.querySelector('[role=status]').textContent='Saved.'
        else{
          if(action==='save'){view='plans';page=0}
          if(d.open)d.close()
          render()
        }
      }
    }catch(err){(d.open?d:root).querySelector('[role=alert]').textContent=err.message}
    finally{busy=false;b.disabled=false}
  }
  root.refresh=async()=>{
    if(busy||root.querySelector('dialog[open]'))return
    busy=true
    try{
      const [overview,forecast]=await Promise.all([api(),auto?api({action:'upcoming'}).catch(()=>null):null])
      data={...overview,upcoming:forecast?.upcoming}
      if(view==='opportunities')growth=await api({action:'growth'})
      const folded=root.querySelector('.journeySteps')?.open
      render()
      if(folded)root.querySelector('.journeySteps').open=true
    }catch(err){(root.querySelector('[role=alert]')||root).textContent=err.message}
    finally{busy=false}
  }
  await root.refresh()
}
