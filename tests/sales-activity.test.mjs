import test from 'node:test'
import assert from 'node:assert/strict'
import {activityHistory} from '../components/sales/customer.mjs'

const visit=(page,minute,action='page')=>({page,action,product:'general',at:new Date(2026,11,21,14,minute).getTime()/1000})
test('consecutive page visits share a heading and preserve repeats in different minutes',()=>{
  const html=activityHistory([visit('/',46),visit('/',40),visit('/',40),visit('/domain',40),visit('/',40)])
  assert.equal(html.match(/Visited/g).length,1)
  assert.equal(html.match(/21 Dec 2026/g).length,1)
  assert.equal(html.match(/<li>/g).length,4)
  assert.equal(html.match(/×2/g).length,1)
  assert.ok(html.indexOf('14:46')<html.indexOf('14:40'))
})
test('actions and date changes separate visits and all path labels are escaped',()=>{
  const html=activityHistory([visit('/a',40),visit('/b',39,'compare'),visit('/<c>',38),visit('/d',-880)])
  assert.equal(html.match(/Visited/g).length,3)
  assert.ok(html.indexOf('/a')<html.indexOf('Compared plans')&&html.indexOf('Compared plans')<html.indexOf('/&lt;c&gt;'))
  assert.match(html,/20 Dec 2026/)
  assert.equal(activityHistory([]),'')
})
