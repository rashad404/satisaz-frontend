import {test} from 'node:test'
import assert from 'node:assert/strict'
import {describe,rank,evidenceLines} from '../components/sales/priorities.mjs'
test('support comes before sales, a hold stays out of review and a payment is not an opportunity',()=>{
  const states=['complete','checkout','hold','browse','support','renewal']
  const rows=states.map((state,i)=>({state,at:100+i,product:'hosting'}))
  assert.deepEqual(rank(rows,'review',0).map(x=>x.state),['support','checkout','renewal'])
  assert.deepEqual(rank(rows,'quiet',103).map(x=>x.state),['browse'])
  assert.equal(describe(rows[0]).mayDraft,false)
  assert.equal(describe(rows[1]).likelihood,'unscored')
})
test('AI wording cannot override a hold or a completed order',()=>{
  for(const state of ['hold','support','complete','verify']){
    const result=describe({state,facts:{},analysis:{action:'Call now',likelihood:'high'}})
    assert.equal(result.mayDraft,false)
    assert.notEqual(result.instruction,'Call now')
  }
  assert.deepEqual(evidenceLines({topics:['hosting'],widgetTopics:['renewal']}),['Aysel topics · Hosting','Satis topics · Renewal'])
})
