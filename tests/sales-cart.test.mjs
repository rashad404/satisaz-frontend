import test from 'node:test'
import assert from 'node:assert/strict'
import {report,evidence,activityFeed,cartEvents} from '../components/sales/report.mjs'
import {describe} from '../components/sales/priorities.mjs'

test('count one abandoned basket with multiple individual service rows',()=>{
  const line={account:'1',kind:'new',stage:'abandoned',cartPhase:'active',cartPeriod:12,cartRevision:2,product:'hosting',last:110}
  const rows=[line,{...line,product:'support'},{...line,account:'2'},{...line,account:'3',status:'closed',stage:'removed'}]
  const stats=report(rows)
  assert.equal(stats.abandonedCount,2)
  assert.equal(stats.abandoned.length,3)
  assert.deepEqual(evidence(line),{label:'Abandoned cart',at:110,note:'Annual'})
  assert.equal(evidence({...line,cartPhase:'expired'}).note,'Payment window expired')
  assert.equal(activityFeed({rows:[{...line,history:[{event:'cart_removed',at:111}]}],visitors:[]})[0].event,cartEvents.cart_removed)
})

test('pending, removed, held and fulfilled orders never recommend sending',()=>{
  for(const stage of ['payment_pending','order_review','removed','returned','credited','unavailable','fulfilled']){
    const detail=describe({state:stage==='order_review'?'verify':'done',stage,product:'email',deal:2,facts:{}})
    assert.equal(detail.ready,false)
    assert.equal(detail.mayDraft,false)
    assert.ok(detail.title)
  }
})
