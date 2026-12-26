export const actionable=r=>['open','working'].includes(r.status)
export const cartEvents={
  cart_active:'Cart updated', cart_removed:'Removed from cart', cart_pending:'Checkout submitted',
  cart_review:'Order needs review', cart_returned:'Balance restored', cart_credited:'Payment credited',
  cart_unavailable:'Service unavailable', cart_checkFailed:'Availability check failed',
  cart_funds:'Balance shortfall', cart_expired:'Payment window expired', cart_declined:'Card declined',
  cart_purchased:'Order recorded', cart_fulfilled:'Order completed without charge'
}
export function activityFeed(board,days=0){
  const feed=(board.ledger||[]).map(x=>({...x,at:x.paid,event:x.kind==='renewal'?'Renewed':'Purchased'}))
  for(const r of board.rows){
    for(const h of r.history){
      if(!['checkout','signup','interest','cart_active','cart_removed','cart_pending'].includes(h.event))continue
      feed.push({account:r.account,at:h.at,deal:r.id,product:h.event==='signup'?'general':r.product,
        event:cartEvents[h.event]||{checkout:'Checkout started',signup:'Registered',interest:'Product enquiry'}[h.event]})
    }
  }
  for(const v of board.visitors)feed.push({...v,event:'Visited'})
  return feed.filter(x=>!days||x.at>=board.now-days*86400).sort((a,b)=>b.at-a.at)
}
const viewedPages={
  '/domain':'Viewed domains','/web-hosting':'Viewed hosting','/korporativ-mail':'Viewed business email',
  '/texniki-xidmet':'Viewed technical support','/sayt-hazirlanmasi':'Viewed website services'
}
const planViews={hosting:'Viewed hosting plans',email:'Viewed email plans',support:'Viewed support plans'}
export function evidence(row){
  if(row.cartPhase&&!row.won){
    const label=row.stage==='abandoned'?'Abandoned cart':cartEvents['cart_'+row.cartPhase]
    const period=row.cartPeriod
    const term=!period?'':row.product==='domain'?period+' year'+(period===1?'':'s'):period===12?'Annual':'Monthly'
    const note=row.stage==='abandoned'&&row.cartPhase!=='active'?cartEvents['cart_'+row.cartPhase]:term
    return {label:label||'Shopping cart',at:row.last,note:note||'Shopping cart'}
  }
  if(row.stage!=='opportunity')return null
  const event=row.history.find(h=>h.event==='interest'||h.event==='signup')
  const v=row.visit
  if(v&&v.at>=(event?.at??row.opened)){
    const label=v.action==='page'?viewedPages[v.page]:v.action==='compare'?planViews[v.product]:
      ({term:'Viewed registration periods',search:'Opened domain search',result:'Viewed a domain result',
        configure:'Opened order settings',supportForm:'Opened support form'})[v.action]
    if(label)return {label,at:v.at,note:v.page}
  }
  if(event?.event==='signup')return {label:'Registered',at:event.at,note:'No checkout recorded'}
  return {label:event?'Product enquiry recorded':'No activity recorded',at:event?.at??row.opened,note:'No checkout recorded'}
}
export const checks={
  interest:'Relevant need confirmed',permission:'Permission for this channel verified',
  entitlement:'Current products and eligibility checked',support:'No unresolved support or billing issue',
  terms:'No internal, permit or pay-later exception',frequency:'Timing and prior reminders checked'
}
export const offers={email:'Business email',support:'Technical support',modernize:'Website modernization',
  renewal:'Renewal recovery',seasonal:'Seasonal offer',birthday:'Birthday greeting',holiday:'Holiday greeting'}
export const templates={
  email:'Şirkətiniz üçün öz domeninizlə e-mail ünvanları aça bilərsiniz. Neçə ünvan lazımdır? İstəsəniz, uyğun paketi birlikdə seçək.',
  support:'Saytınızda yeniləmələri, ehtiyat nüsxələri və texniki işləri bizə həvalə edə bilərsiniz. Hansı işlərdə köməyə ehtiyacınız var?',
  modernize:'Saytınızda nəyi dəyişmək istəyirsiniz? İstəsəniz, əvvəlcə mövcud sayta baxıb hansı işlərdən başlamağı təklif edək.',
  renewal:'Xidmətinizi uzatmaq istəyirsiniz? Ödənişdə və ya istifadəçi panelində çətinliyiniz varsa, kömək edə bilərik.',
  seasonal:'Maraqlandığınız xidmət üçün təklifin şərtlərini sizə göndərək?',
  birthday:'Ad gününüz mübarək! Sizə möhkəm cansağlığı və işlərinizdə uğurlar arzulayırıq. Sayt.az komandası',
  holiday:'Bayramınız mübarək! Sizə və doğmalarınıza xoş günlər arzulayırıq. Sayt.az komandası'
}
export function audience(rows,drafts,now){
  const index=new Map(rows.map(r=>[r.id,r]))
  const seen=new Set()
  return drafts.map(d=>{
    const row=index.get(d.deal)
    const missing=Object.keys(checks).filter(key=>!d.checks.split(',').includes(key))
    const matched=rows.some(r=>r.account===row?.account&&r.won&&r.product===d.offer)
    const reason=!row?'Not found':row.status==='closed'&&!row.won?'Checkout closed':row.hold?'Account on hold':d.offer==='renewal'&&row.won?'Already renewed':
      matched?'Already purchased':d.planned<=now?'Review time passed':missing.length?missing.length+' checks missing':
      seen.has(row.account)?'Duplicate owner':''
    if(!reason)seen.add(row.account)
    return {...d,row,reason}
  })
}
export const group=r=>r.kind==='renewal'?'renewals':'opportunities'
export function cohort(rows,days,now){
  return rows.filter(r=>!days||r.opened>=now-days*86400)
}
export function report(rows){
  const fresh=rows.filter(r=>r.kind==='new')
  const renewals=rows.filter(r=>r.kind==='renewal')
  const wins=rows.filter(r=>r.won)
  const abandoned=fresh.filter(r=>r.stage==='abandoned')
  const abandonedCount=new Set(abandoned.map((r,i)=>r.cartRevision?'cart:'+r.account+':'+r.cartRevision:'direct:'+i)).size
  const sum=items=>items.reduce((all,r)=>{
    all[r.currency]=(all[r.currency]||0)+r.cents
    return all
  },{})
  return {fresh,renewals,won:fresh.filter(r=>r.won),recovered:renewals.filter(r=>r.won),
    abandoned,abandonedCount,tasks:rows.filter(actionable),
    revenue:sum(wins),recovery:sum(renewals.filter(r=>r.won))}
}
export const rate=(wins,total)=>total?(100*wins/total).toFixed(1).replace(/\.0$/,'')+'%':'N/A'

// A payment has one primary source. Keep assisted checkouts visible inside that source.
export function revenueSources(receipts,groupBy){
  const groups=new Map()
  for(const row of receipts){
    const label=groupBy==='conversation'?'Conversation #'+row.conversation:({campaign:'Campaign #'+row.plan,renewal:'Renewal reminders',birthday:'Birthday offers',aysel:'Aysel checkout'})[row.source]||'Unattributed'
    if(!groups.has(label))groups.set(label,{label,totals:{},payments:[]})
    const group=groups.get(label)
    group.totals[row.currency]=(group.totals[row.currency]||0)+row.cents
    group.payments.push(row)
  }
  return [...groups.values()].sort((a,b)=>Number(a.label==='Unattributed')-Number(b.label==='Unattributed')||b.payments.length-a.payments.length)
}
