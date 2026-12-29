import {maskCredentials} from './privacy.mjs'

const path='/api/aysel/handoff'
export const products={
  sayt:{origin:'https://sayt.az',port:3001,start:'/'},
  ureb:{origin:'https://ureb.com',port:3020,start:'/editor/new?create=1'}
}
export function origin(product,host){
  const app=products[product]
  return process.env.NODE_ENV==='development'?'http://'+host+':'+app.port:app.origin
}

// A project brief is context only. It never authenticates the visitor.
export function projectBrief(value){
  if(typeof value!=='string')return ''
  const text=value.trim()
  if(text.length>800||maskCredentials(text)!==text||/[<>@]|https?:\/\/|\[masked\]|(?:\d[ ()-]*){9}/i.test(text))return ''
  return text
}

export function continueDomain(locale,brief){
  return continueWith('sayt',locale,brief,true,false,undefined,'domain')
}

export function continueWith(product,locale,brief,newTab=false,voice=false,grant=undefined,purpose=undefined){
  const form=document.createElement('form')
  form.method='POST'
  form.action=origin(product,location.hostname)+path
  if(newTab){form.target='_blank';form.rel='noopener'}
  for(const [name,value] of Object.entries({locale,brief:projectBrief(brief),
    ...(product==='sayt'&&purpose==='domain'?{purpose}:{}),
    ...(product==='ureb'&&/^[a-f0-9]{64}$/.test(grant)?{grant}:{}),...(product==='ureb'&&voice?{voice:'1'}:{})})){
    const field=document.createElement('input')
    field.type='hidden'
    field.name=name
    field.value=value
    form.append(field)
  }
  document.body.append(form)
  form.submit()
  setTimeout(()=>form.remove(),1000)
}

export async function receiveProject(){
  const id=location.hash.match(/^#aysel=([a-f0-9-]{36})$/)?.[1]
  if(!id)return null
  history.replaceState(history.state,'',location.pathname+location.search)
  const response=await fetch(path,{method:'POST',headers:{'X-Aysel-Transfer':id},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)})
  if(!response.ok)throw Error('Transfer expired')
  return response.json()
}
