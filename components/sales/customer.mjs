import {expiryDate} from './timing.mjs'
import {contactDrafts,whatsappLink,dialNumber} from './contact.mjs'

export const actions={review:'Review needs',payment:'Check payment',call:'Call',whatsapp:'WhatsApp',email:'Email',support:'Technical help'}
export const outcomes={none:'No new outcome',reached:'Reached customer',no_answer:'No answer',later:'Requested a callback',declined:'Not interested',support:'Needs support',optout:'Do not contact'}
const verbs={page:'Visited',compare:'Compared plans',term:'Chose a period',search:'Opened search',result:'Viewed search result',configure:'Configured order',account:'Opened account',explore:'Explored services',supportForm:'Opened support form'}
const suggestions={
  abandoned:'Salam. Sifarişi tamamlamaqda çətinliyiniz oldu? İstəsəniz, kömək edim.',
  expiring:'Salam. Xidmətinizin müddəti tezliklə bitir. Uzatmaq üçün köməyə ehtiyacınız var?',
  lapsed:'Salam. Xidmətinizi yenidən istifadə etmək istəyirsiniz? Hər hansı çətinliyiniz olubsa, kömək edə bilərik.',
  opportunity:'Salam. Saytınız üçün hansı xidmətə ehtiyacınız var? Uyğun variantı seçməkdə kömək edə bilərəm.'
}
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const row=(key,value)=>`<div><dt>${esc(key)}</dt><dd>${esc(value||'Unknown')}</dd></div>`
const addr=profile=>[profile.city,profile.country].filter(Boolean).join(', ')
const date=t=>new Date(t*1000).toLocaleString('en-GB',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'})
const admin='https://api.websiteca.com/admin'
const validId=id=>Number.isSafeInteger(id)&&id>0
const siteName=/^(?:[a-z0-9-]+\.)+[a-z]{2,24}$/i
export function adminLinks(profile,sample){
  if(sample||!validId(profile.adminId)||String(profile.adminId)!==String(profile.account))return null
  return {
    user:admin+'/users/'+profile.adminId,
    service(kind,item){
      if(!validId(item.adminId))return null
      if(kind==='hosting')return admin+'/hosting/'+item.adminId+'/edit'
      if(kind==='support')return admin+'/support-subscriptions'
      if(!siteName.test(item.label))return null
      if(kind==='domain')return admin+'/domains?search='+encodeURIComponent(item.label)
      if(kind==='email')return admin+'/emails?search='+encodeURIComponent(item.label)
      return null
    },
    sale(item){
      const day=item.transaction_date?.slice(0,10)
      if(!validId(item.adminId)||!/^\d{4}-\d{2}-\d{2}$/.test(day))return null
      return admin+'/transactions?'+new URLSearchParams({transaction_id:item.adminId,range:'CUSTOM',start_date:day,end_date:day})
    }
  }
}
const external=(url,label)=>url?`<a class="adminLink" href="${esc(url)}" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">${esc(label)} ↗</a>`:''
const line=(title,subtitle,links='')=>`<div class="history"><b>${esc(title)}</b><small>${esc(subtitle)}</small>${links}</div>`

export function activityHistory(visits){
  const groups=[]
  for(const v of visits){
    const title=[verbs[v.action],v.product==='general'?'':v.product,v.cycle==='year'?'Yearly':v.cycle==='month'?'Monthly':''].filter(Boolean).join(' · ')
    const at=new Date(v.at*1000)
    const day=at.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})
    const time=at.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})
    let group=groups.at(-1)
    if(!group||group.day!==day||group.title!==title||v.action!=='page'){
      group={day,title,items:[]}
      groups.push(group)
    }
    const last=group.items.at(-1)
    const minute=Math.floor(v.at/60)
    if(last&&last.page===v.page&&last.minute===minute)last.count++
    else group.items.push({page:v.page,time,minute,count:1})
  }
  return groups.map(g=>`<div class="history visitGroup"><b>${esc(g.title)}</b><span>${esc(g.day)}</span>
    <ul>${g.items.map(item=>`<li><span>${esc(item.page)}${item.count>1?` <em>×${item.count}</em>`:''}</span><time>${esc(item.time)}</time></li>`).join('')}</ul></div>`).join('')
}

export function showCustomer(box,data,deal,sample,request){
  const p=data.profile
  if(!p||String(p.account)!==String(deal.account)){box.textContent='No verified Sayt profile available.';return}
  const device=p.visits[0]
  const phone=dialNumber(p.phone)
  const sms=/^\+994\d{9}$/.test(phone)
  const email=/^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(p.email||'')
  const priority=data.priority
  const signup=data.signup
  const paused=priority&&(!priority.facts||priority.deal!==deal.id||!['checkout','renewal','interest'].includes(priority.state))
  const held=!!(paused||data.held||deal.hold||deal.won||['done','closed'].includes(deal.status)||(deal.stage==='checkout'&&!signup)||data.version!==deal.version)
  const services=Object.entries(p.services)
  const links=adminLinks(p,sample)
  const serviceLinks=(key,item)=>{
    const url=links?.service(key,item)
    if(!url)return ''
    const label={domain:'Find domain',hosting:'Hosting details',email:'Find email service',support:'All support subscriptions'}[key]
    const history=key==='hosting'?admin+'/hosting-action-logs?search='+item.adminId:
      key==='domain'?admin+'/whois-logs?search='+encodeURIComponent(item.label):null
    return external(url,label)+external(history,key==='hosting'?'Hosting history':'WHOIS history')
  }
  const total=services.reduce((n,[,v])=>n+v.total,0)
  const message=signup?.draft||(priority?.analysis?priority.analysis.draft:suggestions[deal.stage])
  const personalize=!sample&&!signup&&deal.stage!=='expiring'
  const drafts=!personalize&&!held&&message?contactDrafts(signup?{...deal,product:signup.topic}:deal,p,message):null
  if(signup&&drafts){
    if(signup.subject)drafts.subject=signup.subject
    if(signup.channel==='whatsapp')drafts.whatsapp='Salam! '+signup.draft.replace(/^Salam[.!]?\s*/iu,'')
  }
  const renewal=['expiring','lapsed'].includes(deal.stage)
  const unmatched=renewal&&drafts&&!drafts.target
  const first=data.recommendedChannel||(email?'email':phone?'whatsapp':'call')
  box.innerHTML=`<section class="client">
    <header><b>${esc(p.name||'Sayt account')}</b>${p.balance!=null?`<span>Balance <strong>${esc(Number(p.balance).toFixed(2))} ${esc(p.currency)}</strong></span>`:''}</header>
    ${data.practice?'<small>Practice account · No messages leave this page.</small>':links?external(links.user,'Open customer in Sayt.az admin'):sample?'':'<small>Live admin link unavailable for this local record.</small>'}
    <dl>${row('Phone',p.phone)}${row('Email',p.email)}${row('Profile location',addr(p))}${row('Registered',p.registered?.slice(0,10))}</dl>
    <small>${data.practice||sample?'Sample profile':'Sayt snapshot'} · ${date(p.asOf)}</small>
    ${personalize?(data.canApprove?`<button type="button" data-approvals="${esc(deal.account)}">View follow-up approvals</button>`:'<small>Follow-ups require owner approval.</small>'):drafts&&!unmatched?`<details class="contact" open><summary>${signup?'Aysel · Requested follow-up':'Contact options'}</summary>
      <div class="channels">${(signup?[signup.channel]:['email','sms','whatsapp','call']).map(k=>`<button type="button" data-channel="${k}">${k==='sms'?'SMS':actions[k]}</button>`).join('')}</div>
      ${!signup&&!sms?'<small>SMS needs an Azerbaijani number starting with +994.</small>':''}
      ${!signup&&!phone?'<small>WhatsApp needs a phone number with a country code.</small>':''}
      ${!signup&&!email?'<small>No valid email address on file.</small>':''}
      <label data-subject>Subject<input type="text" maxlength="160" value="${esc(drafts.subject)}"></label>
      <label><span data-label></span><textarea aria-label="Suggested message" maxlength="1200"></textarea></label>
      ${sample?'<small>Preview only. Calls and messages are disabled.</small>':''}
      <small data-recipient></small>
      <div class="approvalActions"><button type="button" data-contact-action></button>
      <button type="button" data-skip>Skip this follow-up</button></div>
      <small role="status"></small></details>`:unmatched?'<small>Check the service and expiry in Sayt before contacting this customer.</small>':deal.stage==='expiring'&&['ready','monitor'].includes(priority?.decision?.code)?'<small>Automatic expiry reminders · No approval needed.</small>':'<small>Outreach paused for this opportunity.</small>'}
    ${data.contactHistory?.length?`<details><summary>Contact history · ${data.contactHistory.length}</summary>${data.contactHistory.map(x=>`<div class="history">${esc(x.channel==='sms'?'SMS':'Email')} · ${esc(x.state)}<small>${esc(x.source==='alert'?'Alert':'Satis')} · ${date(x.at)}</small></div>`).join('')}</details>`:''}
    ${data.visitIntent?.decision?line('Visit assessment',({quiet:'Dismissed · Give space',conversation:'Replied to Aysel',observe:'No action needed',direct_help:'Domain result · Direct help',consider_analysis:'Mixed signals · Analysis candidate'})[data.visitIntent.decision]):''}
    ${data.journey?.length?`<details><summary>Customer journey · ${data.journey.length}</summary>${data.journey.map(x=>line(({home:'Home',domain:'Domain',hosting:'Hosting',email:'Business email',support:'Support',website:'Website'}[x.product]||x.product)+' · '+x.action,date(x.at)+' · '+x.source)).join('')}</details>`:''}
    <details open><summary>Pages & actions · ${p.visits.length}</summary>
      ${device?`<dl>${row('Browser',device.browser)}${row('Device',[device.device,device.os].filter(Boolean).join(' · '))}${row('Language',device.locale)}
        ${'ip' in device?row('Last IP',device.ip):''}</dl>
        <small>Recent signed-in activity · last 30 days</small>${activityHistory(p.visits)}`:'<small>No signed-in visits recorded yet.</small>'}
    </details>
    <details><summary>Services · ${total}</summary>${services.map(([key,v])=>`<h4>${esc(key)} · ${v.total}</h4>${v.items.map(item=>line(item.label,[item.status,item.expiry?'Expiry '+expiryDate(item.expiry)+' (Baku)':'',item.permit?'Permit in effect':''].filter(Boolean).join(' · '),serviceLinks(key,item))).join('')}`).join('')}<small>Up to 10 per service</small></details>
    ${p.purchases?`<details><summary>Recent purchases · ${p.purchases.length}</summary>${p.purchases.map(x=>line(x.service+' · '+x.action+' · '+x.amount+' '+x.currency,x.transaction_date,external(links?.sale(x),'View transaction'))).join('')}</details>`:''}
    <details><summary>Linked conversations · ${p.conversations.length}</summary>${p.conversations.map(x=>`<div class="history">${sample?'Sample conversation':`<a href="./inbox?conversation=${Number(x.id)}">Open conversation</a>`} · ${esc(x.state)}<small>${date(x.at)}</small></div>`).join('')||'<small>No verified conversation link.</small>'}</details>
  </section>`
  const group=box.querySelector('.channels')
  if(!group)return
  const status=box.querySelector('[role=status]')
  const text=box.querySelector('textarea')
  const subject=box.querySelector('[data-subject] input')
  const btn=box.querySelector('[data-contact-action]')
  const skip=box.querySelector('[data-skip]')
  const recipient=box.querySelector('[data-recipient]')
  let skipped=false
  let channel=first,busy=false
  const results={...data.deliveries}
  const messages={
    prepared:'Approved for handoff. Nothing was sent automatically.',
    skipped:'Skipped. Nothing was sent.',
    preview:'Local preview only. Nothing was sent.',
    accepted:'Accepted for sending. Delivery is not yet confirmed.',
    balance:'Insufficient sending balance. No message sent.',
    rejected:'The request was rejected. Check the sender and channel settings.',
    conflict:'This opportunity changed or a message was already requested. Refresh before retrying.',
    unknown:'Delivery could not be confirmed. Check message history before retrying.',
    pending:'A send is already in progress. Check message history.'
  }
  function render(){
    const mode=data.channels?.[channel]
    const record=results[channel]
    const locked=record&&(record.status==='prepared'||record.status==='pending'||record.status==='unknown'||(record.status==='accepted'&&record.at>Date.now()/1000-86400))
    const delivery=!!signup||channel==='sms'||channel==='email'
    const valid=channel==='sms'?sms:channel==='email'?email:phone
    const available=sample||!delivery||(['preview','live'].includes(mode)&&data.contactKey&&data.canApprove)
    for(const button of group.children){
      const key=button.dataset.channel
      button.setAttribute('aria-pressed',String(key===channel))
      button.disabled=busy||(key==='email'?!email:key==='sms'?!sms:key==='whatsapp'?!phone:false)
    }
    text.readOnly=subject.readOnly=busy||record?.status==='prepared'
    recipient.textContent=delivery?(signup?'Requested · ':channel===data.recommendedChannel?'Suggested · ':'')+'To '+(channel==='email'?p.email:phone):''
    btn.hidden=(!signup&&channel==='call')||skipped||(!sample&&!data.canApprove)
    skip.hidden=sample||skipped||!delivery||!data.canApprove||!available||!!locked
    skip.disabled=busy
    btn.textContent=busy?(delivery?(mode==='preview'?'Checking…':'Sending…'):'Opening…'):channel==='whatsapp'?'Open WhatsApp':
      (mode==='preview'?'Test approval · ':'Approve & send ')+(channel==='sms'?'SMS':'email')
    if(signup&&!busy)btn.textContent=mode==='preview'?'Test approval':channel==='call'?'Approve call guide':channel==='whatsapp'?'Approve WhatsApp':'Approve & send email'
    btn.disabled=busy||!available||!valid||!!locked
    if(sample)status.textContent=(channel==='sms'?'SMS':actions[channel])+' preview only. Nothing was sent.'
    else if(skipped)status.textContent=messages.skipped
    else if(!data.canApprove&&channel!=='call')status.textContent='Only the workspace owner can approve outreach.'
    else if(!available)status.textContent='Sending is disabled for this channel.'
    else if(locked)status.textContent=messages[record.status]
    else if(mode==='preview')status.textContent='Test mode. Nothing will be sent.'
    else status.textContent=''
  }
  function choose(next){
    channel=next
    box.querySelector('[data-subject]').hidden=channel!=='email'
    box.querySelector('[data-label]').textContent={email:'Email body',sms:'SMS message',whatsapp:'WhatsApp message',call:'Call guide'}[channel]
    text.rows=channel==='email'?10:4
    text.maxLength=channel==='sms'?1000:1200
    text.value=drafts[channel]
    render()
  }
  choose(first)
  group.onclick=e=>{
    const next=e.target.dataset.channel
    if(busy||!['email','sms','whatsapp','call'].includes(next)||e.target.disabled)return
    drafts[channel]=text.value
    choose(next)
  }
  btn.onclick=()=>decide('approve')
  skip.onclick=()=>decide('skip')
  async function decide(decision){
    if(busy||btn.disabled||btn.hidden||(!signup&&channel==='call')||sample||!data.canApprove||skipped)return
    if(!text.value.trim()||channel==='email'&&!subject.value.trim()){status.textContent='Complete the draft first.';return}
    busy=true
    render()
    if(decision==='skip')btn.textContent='Skipping…'
    let result='unknown'
    try{
      if(!signup&&channel==='whatsapp'){
        const fresh=await request('/'+deal.id+'/customer',{method:'GET'})
        if(!fresh.ok)throw Error()
        const current=await fresh.json()
        if(!box.isConnected||!box.closest('dialog')?.open)return
        if(current.held||current.version!==deal.version||current.profile?.phone!==p.phone||
          String(current.profile?.account)!==String(deal.account))throw Error()
        if(renewal&&(contactDrafts(deal,current.profile,message).target!==drafts.target||
            (deal.stage==='expiring'&&deal.expires<=Date.now()/1000)))throw Error()
        location.assign(whatsappLink(phone,text.value))
        result=''
      }else{
        const response=await request('/'+deal.id+'/send',{method:'POST',body:JSON.stringify({
          decision,requestId:crypto.randomUUID(),channel,mode:data.channels[channel],contactKey:data.contactKey,
          version:deal.version,body:text.value.trim(),...(channel==='email'?{subject:subject.value.trim()}:{})
        })})
        if(response.ok){
          const json=await response.json()
          if(Object.hasOwn(messages,json.status))result=json.status
        }else if(response.status===409)result='conflict'
        else if([401,403,404,422,429].includes(response.status))result='rejected'
      }
    }catch{result=channel==='whatsapp'?'conflict':'unknown'}
    finally{
      busy=false
      if(result==='skipped'||(signup&&result==='preview'))skipped=true
      if(signup||channel!=='whatsapp')results[channel]={status:result,at:Date.now()/1000}
      if(signup&&decision==='approve'&&result==='prepared'&&channel==='whatsapp'&&box.isConnected&&box.closest('dialog')?.open){
        const handoff=document.createElement('a')
        handoff.href=whatsappLink(phone,text.value.trim())
        handoff.target='_blank'
        handoff.rel='noreferrer'
        handoff.textContent='Open WhatsApp'
        btn.replaceWith(handoff)
      }
      if((data.practice&&result==='preview')||(['accepted','skipped','pending','unknown','prepared'].includes(result)&&(signup||channel!=='whatsapp')))
        box.dispatchEvent(new CustomEvent('sales-decision',{bubbles:true,detail:{deal:deal.id,result}}))
      render()
      if(result)status.textContent=messages[result]
    }
  }
}
