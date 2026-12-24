import test from 'node:test'
import assert from 'node:assert/strict'
import {dialNumber,contactDrafts,whatsappLink,expiryAz} from '../components/sales/contact.mjs'
const deal={product:'hosting',kind:'renewal',stage:'expiring',expires:1797969600}
const profile={services:{hosting:{total:2,items:[{label:'other.example',expiry:1799000000},{label:'demo.example',expiry:deal.expires}]}}}
test('accepts Azerbaijani country code without plus, never guesses the country for local numbers',()=>{
  assert.equal(dialNumber('994 50 000 00 00'),'+994500000000')
  assert.equal(dialNumber('00994(50)000-00-00'),'+994500000000')
  assert.equal(dialNumber('+1 (202) 555-0101'),'+12025550101')
  for(const n of ['0500000000','99450','994500000000 ext 1','',null])assert.equal(dialNumber(n),'')
})
test('one matching service gets its Baku expiry and an editable email separate from chat and call',()=>{
  const drafts=contactDrafts(deal,profile,'generic')
  assert.match(drafts.subject,/demo\.example/)
  assert.match(drafts.email,/23 dekabr 2026/)
  for(const field of ['subject','whatsapp','call'])assert.match(drafts[field],/23 dekabr 2026/)
  assert.match(drafts.email,/https:\/\/sayt.az\/hostinqi-yenile/)
  assert.doesNotMatch(drafts.email,/other\.example/)
  assert.notEqual(drafts.email,drafts.whatsapp)
  assert.notEqual(drafts.call,drafts.whatsapp)
  assert.equal(contactDrafts(deal,{services:{}},'generic').target,'')
  const two={total:2,items:Array(2).fill(profile.services.hosting.items[1])}
  assert.equal(contactDrafts(deal,{services:{hosting:two}},'generic').target,'')
})
test('expired service emails point to the correct renewal page without asking for a reply',()=>{
  for(const product of ['hosting','domain']){
    const draft=contactDrafts({...deal,product,stage:'lapsed'},profile,'')
    assert.ok(draft.email.includes('https://sayt.az/'+(product==='hosting'?'hostinqi-yenile':'domeni-yenile')))
    assert.doesNotMatch(draft.email,/cavab yazın|Mövcud imkanları/)
  }
})
test('Azerbaijani month names are independent of system language packs',()=>{
  const months='yanvar fevral mart aprel may iyun iyul avqust sentyabr oktyabr noyabr dekabr'.split(' ')
  months.forEach((month,i)=>assert.equal(expiryAz(Date.UTC(2026,i,0,20)/1000),'1 '+month+' 2026'))
})
test('WhatsApp is the only external handoff and preserves edited wording',()=>{
  const msg='Salam, A & B?'
  assert.equal(whatsappLink('+994500000000',msg),'https://wa.me/994500000000?text='+encodeURIComponent(msg))
  assert.throws(()=>whatsappLink('','Missing number'))
  const drafts=contactDrafts(deal,profile,'generic')
  assert.match(drafts.sms,/demo.example/)
  assert.match(drafts.sms,/23 dekabr 2026/)
  assert.notEqual(drafts.email,drafts.sms)
})
