// Run before building either frontend. In standalone releases ask the deployed relay.
import {existsSync, readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'

const expected=JSON.parse(readFileSync('public/aysel-panel.json','utf8'))
const sayt=existsSync('src/app/aysel/visiblePanel.mjs')
const sdk=readFileSync(sayt?'src/lib/satis-sdk.v1.mjs':'public/sdk/v1.mjs','utf8')
assert(sdk.includes("'"+expected.protocol+"'"),'Unexpected workspace SDK protocol')
const local=resolve(sayt?'../../satisaz/backend':'../backend','deploy/panel-contract.php')
async function contract(){
  if(existsSync(local)&&!process.argv.includes('--live')){
    return JSON.parse(execFileSync(process.env.PHP_BINARY||'php',[local,'--print'],{encoding:'utf8'}))
  }
  const response=await fetch('https://api.satis.az/api/aysel-web/panel-contract',{
    redirect:'error',signal:AbortSignal.timeout(10000),headers:{Accept:'application/json'}
  })
  assert(response.ok,'Satis panel contract unavailable: '+response.status)
  return response.json()
}
const actual=await contract()
assert.equal(actual.protocol,expected.protocol)
assert.equal(actual.validation,expected.validation,'Panel validation differs from the relay. Check the release order.')
for(const key of ['fields','components']){
  const missing=expected[key].filter(value=>!actual[key]?.includes(value))
  assert(!missing.length,'Satis relay missing '+key+': '+missing.join(', ')+'. Release the compatible API first.')
}
if(sayt){
  const {visiblePanel}=await import('../src/app/aysel/visiblePanel.mjs')
  const panel=visiblePanel({state:{kind:'domain',step:'domain',name:'test.az',suffix:'.az',availability:'taken'},language:'az',list:[],targets:[]})
  assert.equal(panel.domain,'test.az')
  for(const key of Object.keys(panel))assert(expected.fields.includes(key),'Undeclared snapshot field: '+key)
}
console.log('Workspace contract compatible:',actual.protocol)
