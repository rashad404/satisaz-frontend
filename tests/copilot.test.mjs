import test from 'node:test'
import assert from 'node:assert/strict'
import {proposeGuide} from '../local-guide/copilot.mjs'
const panel={step:'plans',language:'az',component:'hosting',targets:['hosting:13','hosting:14']}
const proposal={type:'compare',target:'hosting:13',other:'hosting:14',text:'İki variantı müqayisə edək.',reason:'Compare plans'}
const run=(patch={},review={verdict:'ok',reasons:[]})=>{
 const queue=[{...proposal,...patch},review]
 const client={messages:{create:async()=>({stop_reason:'end_turn',content:[{type:'text',text:JSON.stringify(queue.shift())}]})}}
 return proposeGuide({question:'Help',context:[],toolState:{panel}},client,null,{}, {})
}
test('a proposal is grounded in the current targets and approved before it can be previewed',async()=>{
 assert.equal((await run()).command.type,'compare')
 for(const change of [{type:'pay'},{target:'hosting:23'},{other:'hosting:13'},{text:'<script>'}])
   assert.equal((await run(change)).command,undefined)
 assert.equal((await run({},{verdict:'block',reasons:['private_data']})).status,'blocked')
})
