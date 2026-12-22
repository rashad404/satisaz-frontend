import {expiryDate} from './timing.mjs'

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
  const phone=(p.phone||'').replace(/[\s()-]/g,'')
  const dial=/^\+[1-9]\d{7,14}$/.test(phone)
  const email=/^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(p.email||'')
  const priority=data.priority
  const paused=priority&&(!priority.facts||priority.deal!==deal.id||!['checkout','renewal','interest'].includes(priority.state))
  const held=!!(paused||data.held||deal.hold||deal.won||deal.status==='done'||deal.stage==='checkout'||data.version!==deal.version)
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
  const message=priority?.analysis?priority.analysis.draft:suggestions[deal.stage]
  box.innerHTML=`<section class="client">
    <header><b>${esc(p.name||'Sayt account')}</b>${p.balance!=null?`<span>Balance <strong>${esc(Number(p.balance).toFixed(2))} ${esc(p.currency)}</strong></span>`:''}</header>
    ${links?external(links.user,'Open customer in Sayt.az admin'):sample?'':'<small>Live admin link unavailable for this local record.</small>'}
    <dl>${row('Phone',p.phone)}${row('Email',p.email)}${row('Profile location',addr(p))}${row('Registered',p.registered?.slice(0,10))}</dl>
    <small>${sample?'Sample profile':'Sayt snapshot'} · ${date(p.asOf)}</small>
    ${!held&&message?`<details class="contact" open><summary>Contact options</summary>
      <textarea aria-label="Suggested message" rows="3" maxlength="500">${esc(message)}</textarea>
      ${sample?'<small>Preview only. Calls and messages are disabled.</small>':'<label class="check"><input type="checkbox" data-permission> I verified channel permission, timing, active services and open issues.</label>'}
      <div class="channels">${['call','whatsapp','email'].map(k=>`<button type="button" data-channel="${k}" ${(k==='email'?email:dial)?'':'disabled'}>${actions[k]}</button>`).join('')}</div>
      <small role="status"></small></details>`:'<small>Outreach paused for this opportunity.</small>'}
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
  const permission=box.querySelector('[data-permission]')
  const status=box.querySelector('[role=status]')
  const text=box.querySelector('textarea')
  group.onclick=async e=>{
    const channel=e.target.dataset.channel
    if(!['email','whatsapp','call'].includes(channel))return
    if(sample){status.textContent=actions[channel]+' preview only. Nothing was sent.';return}
    if(!permission.checked){status.textContent='Verify contact permission first.';return}
    const btn=e.target
    btn.disabled=true
    try{
      const fresh=await request('/'+deal.id+'/customer',{method:'GET'})
      if(!fresh.ok)throw Error()
      const current=await fresh.json()
      if(!box.isConnected||!box.closest('dialog')?.open||!permission.checked)return
      if(current.held||current.version!==deal.version||current.profile?.email!==p.email||current.profile?.phone!==p.phone||
        String(current.profile?.account)!==String(deal.account))throw Error()
      const body=encodeURIComponent(text.value)
      const url=channel==='email'?'mailto:'+p.email+'?subject=Sayt.az&body='+body:
        channel==='whatsapp'?'https://wa.me/'+phone.slice(1)+'?text='+body:'tel:'+phone
      const link=document.createElement('a')
      link.href=url;link.target='_blank';link.rel='noopener noreferrer';link.textContent='Open '+actions[channel]
      status.replaceChildren(link)
      permission.onchange=text.oninput=()=>status.replaceChildren()
      link.onclick=()=>setTimeout(()=>status.replaceChildren(),0)
      setTimeout(()=>link.remove(),20000)
    }catch{status.textContent='Could not verify this opportunity. Refresh before contact.'}
    finally{btn.disabled=false}
  }
}
