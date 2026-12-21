import test from 'node:test'
import assert from 'node:assert/strict'
import {adminLinks} from '../components/sales/customer.mjs'

test('Sayt admin destinations use the account, hosting and transaction IDs, never a CRM id',()=>{
  const links=adminLinks({account:'123',adminId:123},false)
  assert.equal(links.user,'https://api.websiteca.com/admin/users/123')
  assert.equal(links.service('hosting',{adminId:22}),'https://api.websiteca.com/admin/hosting/22/edit')
  assert.equal(links.service('domain',{label:'sample.az',adminId:7}),'https://api.websiteca.com/admin/domains?search=sample.az')
  assert.equal(links.service('email',{label:'example.org',adminId:8}),'https://api.websiteca.com/admin/emails?search=example.org')
  assert.equal(links.service('support',{adminId:2}),'https://api.websiteca.com/admin/support-subscriptions')
  const sale=new URL(links.sale({adminId:91,transaction_date:'2026-11-17 05:20:32'}))
  assert.equal(sale.searchParams.get('transaction_id'),'91')
  assert.equal(sale.searchParams.get('range'),'CUSTOM')
  assert.equal(sale.searchParams.get('start_date'),'2026-11-17')
  assert.equal(sale.searchParams.get('end_date'),'2026-11-17')
})
test('no live destinations for samples, local IDs, unknown paths or unmatched identities',()=>{
  assert.equal(adminLinks({account:'123',adminId:123},true),null)
  assert.equal(adminLinks({account:'123',adminId:124},false),null)
  assert.equal(adminLinks({account:'123'},false),null)
  const links=adminLinks({account:'123',adminId:123},false)
  assert.equal(links.service('hosting',{adminId:'../suspend'}),null)
  assert.equal(links.service('domain',{adminId:1,label:'bad.az&action=delete'}),null)
  assert.equal(links.service('unknown',{adminId:1}),null)
  assert.equal(links.sale({adminId:2}),null)
})
