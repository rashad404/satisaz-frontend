const actions={
  support:['Support first','An unresolved question takes priority over sales.'],
  checkout:['Checkout paused','No matched purchase recorded.'],
  renewal:['Matching service','Waiting for the current service and payment history.'],
  verify:['Needs attention','Conflicting service and payment records.'],
  interest:['Product enquiry','Customer interest detected.'],
  wait:['Waiting','Checkout or follow-up is still in progress.'],
  browse:['Observe','No clear buying signal yet.'],
  complete:['No action','Payment recorded.'],
  done:['No action','Follow-up concluded.'],
  hold:['On hold','Outreach paused.']
}
const decisions={
  ready:['Reminder ready','Current term ends soon.'],
  recovery:['Recovery draft ready','Service term has ended.'],
  monitor:['Monitoring','Reminder window opens three days before expiry.'],
  scheduled:['Scheduled','Waiting for the assigned follow-up.'],
  contacted:['Already contacted','A message was accepted for this cycle.'],
  delivery_unknown:['Delivery uncertain','Message status is unresolved. Resend blocked.'],
  extended:['No action','The service expiry has already moved forward.'],
  permit:['On hold','An active payment arrangement covers this service.'],
  open_ticket:['Support first','An active support request is waiting.'],
  payment_pending:['Payment pending','Waiting for the payment result.'],
  payment_mismatch:['Payment exception','A renewal was paid but the expiry has not advanced.'],
  date_mismatch:['Expiry conflict','The service end date moved backwards.'],
  no_match:['Service mismatch','No unique service matches the renewal.'],
  no_history:['Payment history missing','No approved purchase for this service.'],
  inactive:['Inactive service','The service is inactive before expiry.'],
  aged_out:['No action','Outside the recovery window.']
}
const labels={hosting:'Hosting',domain:'Domain',email:'Business email',support:'Technical support',website:'Website',general:'Unclear',browsing:'Browsing',unclear:'Unclear',payment:'Payment',problem:'Service issue',renewal:'Renewal',declined:'Contact declined'}
const reasons={visit:'Page view',opportunity:'Registration or interest',abandoned:'Checkout inactive for at least an hour',checkout:'Checkout in progress',expiring:'Expiry approaching',lapsed:'Past expiry',won:'Purchased',recovered:'Renewed'}
export const filters={'':'All priorities',review:'Needs you',ready:'Awaiting approval',support:'Support first',checkout:'Checkout',renewal:'Renewal',verify:'Exceptions',interest:'Potential interest',quiet:'No outreach'}
export function describe(item){
  const {state,stage,analysis,facts,decision}=item
  const review=['support','verify'].includes(state)
  const ready=!!item.deal&&!!facts&&(!analysis||!!analysis.draft)&&(
    (state==='renewal'&&decision?.code==='recovery'&&stage==='lapsed')||
    (state==='checkout'&&stage==='abandoned')||(state==='interest'&&!!analysis?.draft))
  const specific=decision?.state===state?decisions[decision.code]:null
  let [title,instruction]=specific||actions[state]||actions.browse
  if(stage==='expiring'&&['ready','monitor'].includes(decision?.code)){
    title='Automatic reminder'
    instruction=`Email and SMS · ${item.product==='domain'?7:3} days and 1 day before expiry.`
  }else if(state==='renewal'&&decision&&!ready){title='Monitor';instruction='No outreach suggested.'}
  else if(ready&&decision?.code==='ready'&&decision.funded!==null&&decision.funded!==undefined){
    instruction=decision.funded?'Balance covers the next term.':'Top-up needed for the next term.'
  }
  const label=labels[item.product]||'Unclear'
  const need=state==='support'?'Support':decision||state==='renewal'?label+' renewal':labels[analysis?.intent]||label
  const reason=facts?.unanswered?'Unanswered Satis conversation':decision?.code==='open_ticket'?'Open support ticket':state==='support'?'Issue mentioned in chat':
    decision?.code==='extended'?'Expiry updated':(reasons[stage]||'Activity')+(item.product!=='general'?' · '+label:'')
  const likelihood=analysis?.likelihood||'unscored'
  const priority={support:110,checkout:70,renewal:65,verify:100,interest:45,wait:25,browse:15,complete:10,done:5,hold:0}[state]||0
  const score=priority+(likelihood==='high'?8:0)
  const mayDraft=!!facts&&(['checkout','interest'].includes(state)||ready)
  const outcome={skipped:'Skipped by owner',accepted:'Accepted for sending',pending:'Sending',unknown:'Delivery uncertain'}[item.approval]
  if(outcome&&!review&&state!=='hold')return {review:item.approval==='unknown',ready:false,title:outcome,need,reason,likelihood,score:5,mayDraft:false,instruction:item.approval==='unknown'?'Check delivery history. Do not resend.':'No further action.'}
  return {review,ready,title,need,reason,likelihood,score,mayDraft,instruction}
}
export function rank(items,filter,cutoff){
  return items.map(item=>({...item,...describe(item)}))
    .filter(x=>x.at>=cutoff&&(!filter||x.state===filter||(filter==='review'&&x.review)||(filter==='ready'&&x.ready)||(filter==='quiet'&&['hold','wait','complete','done','browse'].includes(x.state))))
    .sort((a,b)=>b.score-a.score||(a.stage==='lapsed'&&b.stage==='lapsed'?b.expires-a.expires:
      (a.expires||Infinity)-(b.expires||Infinity))||b.at-a.at)
}
export function evidenceLines(f){
  if(!f)return []
  const lines=[]
  for(const [title,list] of [['Aysel topics',f.topics],['Satis topics',f.widgetTopics]]){
    if(list?.length)lines.push(title+' · '+list.map(k=>labels[k]).join(', '))
  }
  for(const [title,values] of [['Pages this week',f.pageCounts7d],['Service records',f.serviceRecords]]){
    const detail=Object.entries(values||{}).filter(([,count])=>count>0).map(([key,count])=>labels[key]+' ×'+count+(count===10?'+':''))
    if(detail.length)lines.push(title+' · '+detail.join(', '))
  }
  if(f.recentOrders?.length){
    const counts=new Map()
    for(const v of f.recentOrders)counts.set(v,(counts.get(v)||0)+1)
    lines.push('Recent orders · '+[...counts].map(([v,n])=>{
      const [product,type]=v.split(':')
      return labels[product]+(type==='renew'?' renewal':' purchase')+(n>1?' ×'+n:'')
    }).join(', '))
  }
  if(f.recentTopUp)lines.push('Balance topped up in the last 30 days')
  if(f.permitted)lines.push('Hosting permit recorded. Check the agreement.')
  return lines
}
