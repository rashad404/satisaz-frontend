import {activityFeed} from './report.mjs'

const expiryFormat=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Baku',day:'numeric',month:'short',year:'numeric'})
export function expiryDate(seconds){
  return seconds>0&&Number.isFinite(new Date(seconds*1000).getTime())?expiryFormat.format(seconds*1000):''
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
