const actions={
  support:['Support first','Check the open question or reported problem before selling.'],
  checkout:['Review checkout','Check the order and payment status. Offer help only if still unresolved.'],
  renewal:['Review renewal','Check the service, expiry, agreement and latest payment.'],
  verify:['Verify first','Check for a payment, an existing service or an extension before contacting.'],
  interest:['Explore need','Check what they asked for and whether they already have it.'],
  wait:['Wait','Give them time to finish or wait for the scheduled follow-up.'],
  browse:['Observe','No clear buying signal yet. No outreach.'],
  complete:['No action','Payment confirmed. No repeat pitch.'],
  done:['No action','Follow-up already concluded.'],
  hold:['On hold','Do not contact. Check the recorded restriction.']
}
const labels={hosting:'Hosting',domain:'Domain',email:'Business email',support:'Technical support',website:'Website',general:'Unclear',browsing:'Browsing',unclear:'Unclear',payment:'Payment',problem:'Service issue',renewal:'Renewal',declined:'Contact declined'}
const reasons={visit:'Page view',opportunity:'Registration or interest',abandoned:'Checkout inactive for at least an hour',checkout:'Checkout in progress',expiring:'Expiry approaching',lapsed:'Past expiry',won:'Purchased',recovered:'Renewed'}
export const filters={'':'All priorities',review:'Needs review',support:'Support first',checkout:'Checkout',renewal:'Renewal',verify:'Verify first',interest:'Potential interest',quiet:'No outreach'}
export function describe(item){
  const {state,stage,analysis,facts}=item
  const review=['support','checkout','renewal','verify','interest'].includes(state)
  const [title,instruction]=actions[state]||actions.browse
  const label=labels[item.product]||'Unclear'
  const need=state==='support'?'Support review':state==='renewal'?label+' renewal':labels[analysis?.intent]||label
  const reason=facts?.unanswered?'Unanswered Satis conversation':state==='support'?'Issue mentioned in chat':
    state==='verify'&&facts?.permitted?'Hosting has a permit':(reasons[stage]||'Activity')+(item.product!=='general'?' · '+label:'')
  const likelihood=analysis?.likelihood||'unscored'
  const priority={support:100,checkout:80,renewal:65,verify:60,interest:45,wait:25,browse:15,complete:10,done:5,hold:0}[state]||0
  const score=priority+(review&&likelihood==='high'?8:0)+(state==='renewal'&&facts?.expiry==='within_3_days'?12:0)
  const mayDraft=!!facts&&['checkout','renewal','interest'].includes(state)
  return {review,title,need,reason,likelihood,score,mayDraft,instruction:mayDraft&&analysis?.action||instruction}
}
export function rank(items,filter,cutoff){
  return items.map(item=>({...item,...describe(item)}))
    .filter(x=>x.at>=cutoff&&(!filter||x.state===filter||(filter==='review'&&x.review)||(filter==='quiet'&&!x.review)))
    .sort((a,b)=>b.score-a.score||(a.expires||Infinity)-(b.expires||Infinity)||b.at-a.at)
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
