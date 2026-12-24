import test from 'node:test'
import assert from 'node:assert/strict'
import {givenName,offerMessages,messagePreview} from '../components/sales/offer-messages.mjs'

const row={name:'NOVRUZOVA GUNAY',facts:{exampleDomain:'example.az',renewals:3},channels:['sms']}
const email={key:'email',percent:100,monthly:true}
test('recognizes clear given names in either order, ignores unclear values',()=>{
  assert.equal(givenName(row.name),'Günay')
  assert.equal(givenName('RASHAD Aliyev'),'Rəşad')
  for(const value of ['Rashad MMC','123','<b>Aysel</b>','demo',''])assert.equal(givenName(value),'')
})
test('birthday email and SMS have separate copy and identical first month and expiry terms',()=>{
  const draft=offerMessages(row,email,true,7)
  assert.equal(draft.subject,'Ad gününüz mübarək, Günay!')
  for(const message of [draft.html,draft.sms]){
    assert.match(message,message===draft.sms?/Gunay/:/Günay/)
    assert.match(message,/example.az/)
    assert.match(message.toLocaleLowerCase('az'),/ilk ay/)
    assert.match(message,message===draft.sms?/7 gun/:/7 gün/)
  }
  assert.doesNotMatch(messagePreview(row,email,true,7),/data-panel="email"/)
})
test('birthday offers frame the benefit as a gift in both channels',()=>{
  for(const percent of [20,100]){
    const choice={...email,percent}
    const draft=offerMessages(row,choice,true,7)
    assert.match(draft.html,/Ad günü hədiyyəniz/)
    assert.match(draft.sms,/Bizden de size bir hediyye var/)
    assert.match(draft.sms,percent===20?/ilk ay 20% az odeyeceksiniz/:/ilk ayi pulsuzdur/)
    const standard=offerMessages(row,choice,false,7)
    assert.doesNotMatch(standard.html+standard.sms,/Ad günü|Bizdən də sizə/)
  }
})
test('no gift means no button, claim, expiry or invented domain',()=>{
  const draft=offerMessages({facts:{}},null,true,7)
  assert.equal(draft.subject,'Ad gününüz mübarək!')
  assert.doesNotMatch(draft.html+draft.sms,/Paketlər|7 gün|info@|endirim/)
})
test('model copy is escaped and code validity remains fixed',()=>{
  const draft=offerMessages(row,{key:'voucher',value:500},true,7,{email:'<img>',sms:'Uğurlar!'})
  assert.doesNotMatch(draft.html,/<img>/)
  assert.match(draft.sms,/Ugurlar!/)
  for(const message of [draft.html,draft.sms])assert.match(message,message===draft.sms?/30 gun/:/30 gün/)
})
