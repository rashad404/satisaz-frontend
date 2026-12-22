import test from 'node:test'
import assert from 'node:assert/strict'
import {expiryDate,withActivity,followUpTime} from '../components/sales/timing.mjs'
const scan=1797864482
const item={account:'1',at:scan,expires:Date.parse('2026-12-21T20:00:00Z')/1000}
const renewal={...item,kind:'renewal',opened:scan,due:scan,history:[{event:'renewal',at:scan}]}
const board={priorities:[item],rows:[renewal],visitors:[],ledger:[]}
test('the batch timestamp is never presented as an account event or a personal deadline',()=>{
  const [result]=withActivity(board)
  assert.equal(result.at,0)
  assert.equal(result.activity,null)
  assert.equal(followUpTime(renewal,scan+60,String),'Review due')
  assert.equal(followUpTime({...renewal,due:scan+90},scan,String),String(scan+90))
  assert.equal(item.at,scan)
})
test('an older genuine visit survives a later scan, while a newer payment takes precedence',()=>{
  const visit={account:1,at:scan-800,page:'/'}
  const [result]=withActivity({...board,visitors:[visit]})
  assert.equal(result.at,visit.at)
  assert.equal(result.activity,'Visited')
  const [paid]=withActivity({...board,visitors:[visit],ledger:[{account:'1',paid:scan-30,kind:'renewal'}]})
  assert.equal(paid.activity,'Renewed')
  assert.equal(paid.at,scan-30)
})
test('Baku calendar dates preserve the next day regardless of viewer timezone',()=>{
  assert.equal(expiryDate(item.expires),'22 Dec 2026')
  assert.equal(expiryDate(null),'')
})
