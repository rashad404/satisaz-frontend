import test from 'node:test'
import assert from 'node:assert/strict'
import {report,rate,cohort,audience,checks,evidence,activityFeed} from '../components/sales/report.mjs'
test('activity includes unmatched purchases, no invented visits and no duplicate wins',()=>{
  const feed=activityFeed({ledger:[{kind:'renewal',paid:15},{kind:'new',paid:20,deal:1}],visitors:[],
    rows:[{id:1,history:[{event:'signup',at:1},{event:'paid',at:20}]},{id:2,history:[{event:'renewal',at:25}]}]})
  assert.deepEqual(feed.map(x=>x.event),['Purchased','Renewed','Registered'])
})
test('a signup does not imply intent and unrelated visits never become buying signals',()=>{
  const r={stage:'opportunity',opened:100,product:'general',history:[{event:'signup',at:100}]}
  assert.equal(evidence(r).label,'Registered')
  assert.equal(evidence(r).note,'No checkout recorded')
  const visit={action:'compare',product:'hosting',at:120}
  assert.equal(evidence({...r,visit}).label,'Viewed hosting plans')
  assert.equal(evidence({...r,visit:{...visit,at:99}}).label,'Registered')
  assert.equal(evidence({...r,visit:{...visit,action:'account'}}).label,'Registered')
  assert.equal(evidence({...r,stage:'won',visit}),null)
})
test('campaign previews deduplicate and recheck purchases, permissions, support holds and time',()=>{
  const row={id:1,account:'A',product:'hosting'}
  const draft={deal:1,offer:'email',planned:50,checks:Object.keys(checks).join(',')}
  const run=(rows,drafts=[draft])=>audience(rows,drafts,40).map(d=>d.reason)
  assert.deepEqual(run([row],[draft,draft]),['','Duplicate owner'])
  assert.deepEqual(run([row,{account:'A',product:'email',won:12}]),['Already purchased'])
  assert.deepEqual(run([{...row,hold:'support'}]),['Account on hold'])
  assert.deepEqual(run([row],[{...draft,checks:''}]),['6 checks missing'])
  assert.deepEqual(run([row],[{...draft,planned:30}]),['Review time passed'])
})
test('opportunity conversion excludes renewal recoveries and keeps currencies separate',()=>{
  const rows=[{kind:'new',opened:500,won:600,cents:4000,currency:'AZN'},
    {kind:'new',opened:600,status:'blocked',stage:'abandoned'},
    {kind:'renewal',opened:100,won:200,cents:500,currency:'USD'}]
  const r=report(rows)
  assert.equal(rate(r.won.length,r.fresh.length),'50%')
  assert.deepEqual(r.revenue,{AZN:4000,USD:500})
  assert.equal(r.recovered.length,1)
  assert.equal(r.tasks.length,0)
  assert.equal(cohort(rows,1,86800).length,2)
  assert.equal(rate(0,0),'N/A')
})
