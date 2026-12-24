import {test} from 'node:test'
import assert from 'node:assert/strict'
import {previewCode} from '../components/sales/offer-code.mjs'

const base={value:500,subtotal:1200,day:29}
test('single-use service code has no cash remainder',()=>{
  assert.deepEqual(previewCode(base),{applied:500,due:700,unused:0})
  assert.deepEqual(previewCode({...base,subtotal:300}),{applied:300,due:0,unused:200})
})
test('reject expired, oversized, reused, stacked, transferred and balance codes',()=>{
  for(const flag of [{day:30},{value:501},{used:true},{stacked:true},{own:false},{purchase:false}])
    assert.equal(previewCode({...base,...flag}).applied,0)
})
