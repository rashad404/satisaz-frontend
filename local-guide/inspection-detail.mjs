import {createHash} from 'node:crypto'
import {safeTurn} from '../../../sayt/site-frontend/src/lib/aysel-actions.mjs'
const digest=value=>createHash('sha256').update(value).digest('hex')
const mask='[redacted]'
function scrub(value){
  if(typeof value==='string'){
    if(!value)return ''
    if(value.length>2048||/[\w.+-]+@|https?:|(?:\d[\s().+-]*){6}|[a-z0-9_-]{28,}|\b(?:otp|pin|cvv|passport|bearer|password|secret|token|address|phone|email address|api[_ -]?key)\b|şifrə|parol|парол|fin kod|my name is|mənim adım|меня зовут/i.test(value))return mask
    return value
  }
  if(Array.isArray(value))return value.slice(0,64).map(scrub)
  if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).filter(([k])=>[
    'reply','question','plan','view','cycle','guide','followUp','text','delaySeconds','target','effect',
    'lookupReplies','available','taken','unconfirmed',
    'language','step','selection','visibleTargets','context','offers','reviewedPublicFacts','title','description'
  ].includes(k)).map(([k,v])=>[k,scrub(v)]))
  return typeof value==='number'&&Math.abs(value)>10000?mask:value
}

export function inspectionDetail(metrics,entry){
  const safe=metrics.status!=='local'&&safeTurn(entry.question)
  const draft=(value,codes)=>codes?.some(code=>['private_data','internal_disclosure','unsafe_input','unverified_name'].includes(code))?mask:scrub(value)
  const detail={metrics,question:safe?scrub(entry.question):mask,model:entry.model,
    prompt:safe?scrub(entry.prompt):null,systemHash:entry.system?digest(entry.system):null,
    original:safe?draft(entry.original,metrics.reviewCodes):null,reply:safe?scrub(entry.reply):null,
    retry:safe&&entry.retry?draft(entry.retry,metrics.retryCodes):null,retryReview:entry.retryReview,
    followUp:safe?scrub(entry.followUp):null,review:entry.review}
  if(safe&&entry.selectedLookup)detail.selectedLookup=scrub(entry.selectedLookup)
  return detail
}
