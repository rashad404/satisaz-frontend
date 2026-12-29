// This page never receives session credentials. The native client supplies a
// registered replay URL and the current, server-sanitized workspace revision.
import {connectFrame} from './v1.mjs'
const frame=document.querySelector('iframe')
const post=(type,value)=>window.ReactNativeWebView?.postMessage(JSON.stringify({type,value}))
let link
window.attachWorkspace=address=>{
 const url=new URL(address)
 if(link||url.protocol!=='https:'||url.origin===location.origin||url.username||url.password)return
 link=connectFrame(frame.contentWindow,url.origin,(type,value)=>{
  if(['ready','guide','target'].includes(type))post(type,value)
 })
 frame.src=url.href
}
window.renderWorkspace=value=>link?.send('state',value)
window.addEventListener('pagehide',()=>link?.close())
post('attach')
