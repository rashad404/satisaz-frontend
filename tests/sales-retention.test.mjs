import test from 'node:test'
import assert from 'node:assert/strict'
import {campaignCalendar,supportCampaign} from '../components/sales/growth.mjs'

test('holiday drafts keep movable dates open and SMS plain',()=>{
  const calendar=campaignCalendar(Date.UTC(2026,11,24)/1000)
  for(const name of ['newyear','ramadan','novruz','blackfriday']){
    const draft=calendar.find(row=>row.occasion===name)
    assert.equal(draft.start,name==='newyear'?'2027-01-01T10:00':'')
    assert.match(draft.sms,/^[\x20-\x7e]+$/)
    assert.match(draft.body,/Sayt.az komandası/)
  }
})

test('maintenance and project work start as separate drafts for customers without support',()=>{
  for(const kind of ['maintenance','modernization']){
    const draft=supportCampaign(kind)
    assert.equal(draft.has,'hosting')
    assert.equal(draft.lacks,'support')
    assert.equal(draft.minimumAge,kind==='maintenance'?90:365)
    assert.equal(draft.start,undefined)
    assert.match(draft.sms,/^[\x20-\x7e]{1,160}$/)
    assert.match(draft.body,kind==='maintenance'?/texniki dəstək/:/qiyməti əvvəlcədən/)
  }
})
