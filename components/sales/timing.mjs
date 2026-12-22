import {activityFeed} from './report.mjs'

const expiryFormat=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Baku',day:'numeric',month:'short',year:'numeric'})
export function expiryDate(seconds){
  return seconds>0&&Number.isFinite(new Date(seconds*1000).getTime())?expiryFormat.format(seconds*1000):''
}

export function queueTiming(item,now){
  if(item.expires&&['expiring','lapsed'].includes(item.stage)&&item.decision?.code!=='extended'){
    const date=expiryDate(item.expires)
    const day=expiryDate(now)
    const tomorrow=expiryDate(now+86400)
    const expired=item.expires<=now
    const label=date===day?'Today':date===tomorrow?'Tomorrow':date
    return {label:expired?(date===day?'Expired today':'Expired '+date):label,
      hint:'Expiry · '+date+' (Baku)',tone:expired?'past':item.expires-now<=3*86400?'soon':'normal'}
  }
  if(item.activity&&item.at)return {label:item.activity+' · '+expiryDate(item.at),hint:'Last activity (Baku)',tone:'normal'}
  return {label:'',hint:'No customer activity recorded',tone:'normal'}
}

// Renewal imports and task edits can change deal.last without a customer doing anything.
export function withActivity(board){
  const latest=new Map()
  for(const event of activityFeed(board)){
    const account=String(event.account)
    if(!latest.has(account))latest.set(account,event)
  }
  return board.priorities.map(item=>{
    const event=latest.get(String(item.account))
    return {...item,at:event?.at??0,activity:event?.event??null}
  })
}

export function followUpTime(row,now,format){
  if(row.kind==='renewal'&&row.due===row.opened&&!row.followups?.length&&row.due<=now)return 'Review due'
  return format(row.due)
}
