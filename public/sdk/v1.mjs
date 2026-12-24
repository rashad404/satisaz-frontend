// Satis browser SDK v1. Capabilities are local functions, never code sent over the wire.
export function workspace(){
  const components=new Map(),commands=new Map()
  const key=name=>{if(!/^[a-z][a-zA-Z0-9_-]{0,63}$/.test(name))throw TypeError('Invalid capability');return name}
  return {
    registerComponent(name,render){components.set(key(name),render)},
    registerAction(name,run){commands.set(key(name),run)},
    capabilities(){return {components:[...components.keys()],actions:[...commands.keys()]}},
    component(name){return components.get(name)},
    async apply(command,panel){
      const run=commands.get(command?.type)
      return !!run&&await run(command,panel)!==false
    }
  }
}

export function connectFrame(peer,origin,onMessage){
  if(new URL(origin).origin!==origin||!peer||peer===window)throw TypeError('Invalid workspace origin')
  const listener=e=>{
    if(e.source!==peer||e.origin!==origin||e.data?.protocol!=='satis.workspace.v1')return
    if(['ready','state','guide','target'].includes(e.data.type))onMessage(e.data.type,e.data.value)
  }
  window.addEventListener('message',listener)
  return {
    send(type,value){peer.postMessage({protocol:'satis.workspace.v1',type,value},origin)},
    close(){window.removeEventListener('message',listener)}
  }
}

// Customer adapter: one active turn and view revision at a time.
export async function deliver(command,current,registry,seen){
  if(!command?.id||seen.has(command.id))return null
  seen.add(command.id)
  if(seen.size>128)seen.delete(seen.values().next().value)
  const receipt={ack:command.id,outcome:'rejected'}
  if(!current.controlled||command.revision!==current.revision||!current.fresh)return receipt
  try{
    if(await registry.apply(command,current.panel))receipt.outcome='applied'
  }catch{ /* Report failure back to the agent. */ }
  return receipt
}
