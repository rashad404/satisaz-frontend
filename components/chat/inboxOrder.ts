import type {Conversation} from '@/lib/types/chat'

// conversation.new can arrive before either the first message or updated_at.
export function activityTime(c:Conversation){
  for(const raw of [c.last_message?.created_at,c.updated_at,c.created_at]){
    if(!raw)continue
    const time=Date.parse(raw)
    if(Number.isFinite(time))return time
  }
  return null
}
export function needsReply(c:Conversation){
  if(c.status!=='closed'&&c.pending_questions)return true
  return c.status!=='closed' && c.last_message?.sender_type==='visitor'
    && (c.metadata?.channel==='email'||c.handler_type==='human')
}
