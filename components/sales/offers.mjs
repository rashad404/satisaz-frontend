import {previewCode} from './offer-code.mjs'
import {mountTheme} from './dashboard.mjs'

const products={hosting:'Hosting',email:'Business email',support:'Technical support',domain:'Foreign domains',website:'Website project',mobile:'Mobile app'}
const journeys={birthday:'Assume a birthday',today:'Verified birthdays today',holiday:'Holiday campaign',renewal:'Renewals within 30 days',checkout:'Unfinished checkout',recovery:'Win back past customers',crossSell:'Complementary services'}
const modes={policy:'Within rules',review:'Review',off:'Off'}
const labels={all:'All',policy:'Within rules',review:'Review',budget:'Over budget',greeting:'Greeting only',skip:'No offer'}
const localDraftKey='satis.local.offerRules.v2'
export const defaults={
  budget:1000,used:0,cap:100,voucher:5,subsidy:60,margin:25,cooldown:30,valid:7,channel:'both',
  hosting:{mode:'policy',min:20,percent:100,cost:35},
  email:{mode:'policy',min:20,percent:100,cost:40},
  support:{mode:'policy',min:20,percent:100,cost:60},
  domain:{mode:'off',min:5,percent:10,cost:null},
  website:{mode:'policy',min:10,percent:50,cost:null,price:0},
  mobile:{mode:'policy',min:10,percent:50,cost:null,price:0}
}
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const money=n=>(n/100).toFixed(2).replace(/\.00$/,'')+' AZN'
const options=(dict,current)=>Object.entries(dict).map(([key,value])=>`<option value="${key}" ${key===current?'selected':''}>${value}</option>`).join('')
const offer=o=>o?o.key==='voucher'?money(o.value)+' service code':o.percent+'% off · '+products[o.key]:'No discount'
const fold=s=>String(s).toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('ı','i').replaceAll('ə','e')
const input=(text,key,value,max,min=0,optional=false)=>`<label>${text}<input type="number" name="${key}" min="${min}" max="${max}" value="${esc(value)}" ${optional?'':'required'}></label>`
function editor(r){
  return `<h3>Limits in AZN</h3><div class="fields">
    ${input('Monthly budget','budget',r.budget,1000000)}${input('Already used','used',r.used,1000000)}
    ${input('Per customer','cap',r.cap,10000)}${input('Min. margin %','margin',r.margin,100)}
    ${input('Valid days','valid',r.valid,90,1)}${input('Quiet days','cooldown',r.cooldown,365)}
    ${input('Service code','voucher',r.voucher,5)}${input('Trial loss cap','subsidy',r.subsidy,10000)}
    </div><p>Code up to 5 AZN · 30 days · Set to 0 to disable. Trial loss cap overrides the margin floor for the first month only. Set to 0 to enforce the floor.</p><label>Use available channels<select name="channel">${options({both:'Email and SMS',email:'Email only',sms:'SMS only'},r.channel)}</select></label>
    <h3>Product rules</h3><p>Costs are test estimates as a share of list price. Clear one to exclude unpriced offers. Recurring services get a first-month discount only.</p>
    ${Object.entries(products).map(([key,title])=>{
      const item=r[key]
      return `<fieldset><legend>${title}</legend><select aria-label="${title} rule" name="${key}.mode">${options(modes,item.mode)}</select>
        <div class="fields">${input('Min %',key+'.min',item.min,item.price!==undefined?50:key==='domain'?30:100,item.price!==undefined||key==='domain'?1:20)}${input('Max %',key+'.percent',item.percent,item.price!==undefined?50:key==='domain'?30:100,item.price!==undefined||key==='domain'?1:20)}
        ${key==='domain'?'<p>Renewals only. Uses recorded purchase cost. No .az offers.</p>':
          (item.price!==undefined?input('Quote AZN',key+'.price',item.price,100000):'')+input('Cost %',key+'.cost',item.cost,100,1,true)}</div></fieldset>`
    }).join('')}`
}
function read(form){
  const values=structuredClone(defaults)
  for(const [name,value] of new FormData(form)){
    const [key,part]=name.split('.')
    if(part)values[key][part]=part==='mode'?value:value===''?null:Number(value)
    else values[key]=key==='channel'?value:Number(value)
  }
  return values
}

import {messagePreview} from './offer-messages.mjs'

export function mountOffers(root,api,salesPath='/sales',workspace=''){
  const draftKey=workspace?'satis.offerRules.v2.'+workspace:localDraftKey
  let data,current,filter='all',page=0,selected=null,closed=false,versions=[],request=0
  try{versions=JSON.parse(localStorage.getItem(draftKey)||'[]')}catch{}
  root.classList.add('salesdesk','lab')
  root.innerHTML=`<div class="mast"><a href="${esc(salesPath)}">‹ Sales</a><strong>Sayt.az</strong><span>Preview only</span><i></i></div>
  <section class="labPage">
    <header><div><h1>Offer Lab</h1><p>No messages sent or discounts issued</p></div>
    <div class="tools"><select aria-label="Scenario" id="journey">${options(journeys,'birthday')}</select><button id="edit">Edit rules</button><button class="primary" id="run">Test rules</button></div></header>
    <button hidden id="batch">‹ Back to full batch</button><p id="state" role="status"></p><div id="summary"></div>
    <div id="work" hidden><div class="list"><div class="tools"><input id="search" type="search" placeholder="Name or account ID" aria-label="Search customers">
    <select id="filter" aria-label="Result">${options(labels,'all')}</select></div><div id="results"></div><div id="pager"></div></div>
    <aside id="detail"></aside></div>
  </section>
  <dialog><form><header><h2>Test rules</h2><button type="button" data-close aria-label="Close">×</button></header>
    <select id="versions" aria-label="Saved drafts"></select><div id="fields"></div>
    <footer><button type="button" id="reset">Reset</button><button type="submit" class="primary">Save draft & test</button></footer></form></dialog>`
  const $=s=>root.querySelector(s)
  const cleanup=mountTheme(root,$('.mast i'))
  const form=$('form'),dialog=$('dialog'),state=$('#state')
  const draft=()=>versions[0]?.rules??defaults
  const refreshEditor=r=>{$('#fields').innerHTML=editor(r)}
  form.oninput=()=>{for(const key of Object.keys(products))form.elements[key+'.percent'].setCustomValidity('')}
  $('#edit').onclick=()=>{
    $('#versions').innerHTML=versions.map((v,i)=>`<option value="${i}">Draft · ${esc(new Date(v.time).toLocaleString())}</option>`).join('')+'<option value="">Example rules</option>'
    refreshEditor(draft());dialog.showModal();dialog.scrollTop=0
  }
  $('#versions').onchange=e=>refreshEditor(versions[e.target.value]?.rules??defaults)
  $('#reset').onclick=()=>{$('#versions').value='';refreshEditor(defaults)}
  $('[data-close]').onclick=()=>dialog.close()
  dialog.onclick=e=>{if(e.target===dialog)dialog.close()}
  form.onsubmit=e=>{
    e.preventDefault()
    const rules=read(form)
    for(const key of Object.keys(products)){
      if(rules[key].min>rules[key].percent){
        const input=form.elements[key+'.percent']
        input.setCustomValidity('Maximum must be at least the minimum.')
        input.reportValidity();return
      }
    }
    const saved=[{time:Date.now(),rules:read(form)},...versions].slice(0,10)
    try{localStorage.setItem(draftKey,JSON.stringify(saved))}catch{dialog.close();state.textContent='Cannot save drafts in this browser.';return}
    versions=saved;dialog.close();run(current?.solo,current?.assume)
  }
  function show(row){
    selected=row?.id
    const box=$('#detail')
    root.querySelectorAll('[data-id]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.id===selected)))
    if(!row){box.innerHTML='<h3>No matching customers</h3>';return}
    const f=row.facts, o=row.options[0],birthday=['birthday','today'].includes(current.journey)
    const calculator=value=>`<details class="codeCalc" data-value="${value}"><summary>Test a purchase</summary>
      <div class="fields">${input('Price AZN','subtotal',10,100000,1)}${input('Days later','days',0,365)}
      <label>Use<select name="case"><option>New service</option><option value="used">Already used</option><option value="stacked">Stacked</option><option value="other">Other account</option><option value="cash">Cash</option></select></label></div>
      <p aria-live="polite"></p></details>`
    function recalc(el){
      const flag=el.querySelector('select').value
      const result=previewCode({value:Number(el.dataset.value),subtotal:Number(el.querySelector('[name=subtotal]').value)*100,day:Number(el.querySelector('[name=days]').value),used:flag==='used',stacked:flag==='stacked',own:flag!=='other',purchase:flag!=='cash'})
      el.querySelector('p').textContent=result.reason||money(result.applied)+' off · '+money(result.due)+' to pay'+(result.unused?' · '+money(result.unused)+' forfeited':'')
    }
    box.oninput=e=>{const el=e.target.closest('.codeCalc');if(el)recalc(el)}
    const explain=choice=>choice?.key==='voucher'?`<h2>${offer(choice)}</h2><p>${esc(choice.why)}</p><p>${esc(choice.basis)}</p>${calculator(choice.value)}`:choice?`<h2>${offer(choice)}</h2><p>${esc(choice.why)} · ${choice.renewal?'Renewal':choice.monthly?'First month only · Entry plan':'Project estimate'}</p>
      <div class="math"><span>List<b>${money(choice.price)}</b></span><span>Would pay<b>${money(choice.pay)}</b></span><span>Gift value<b>${money(choice.value)}</b></span></div>
      <p>${esc(choice.basis)} · ${choice.review?'Review required':'Within draft rules'}</p>
      <p>Cost ${money(choice.totalCost)} · ${choice.loss?money(choice.loss)+' trial cost':choice.margin+'% margin'} · ${choice.key==='domain'?'Recorded cost':'Estimated cost'}</p>`:'<h2>No discount</h2>'
    const message=(choice,writing)=>(choice||birthday)&&row.channels?.length?messagePreview(row,choice,birthday,current.rules.valid,writing):''
    box.onclick=e=>{
      const button=e.target.closest('[data-channel]')
      if(!button)return
      const preview=button.closest('.offerPreview')
      preview.querySelectorAll('[data-channel]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)))
      preview.querySelectorAll('[data-panel]').forEach(p=>p.hidden=p.dataset.panel!==button.dataset.channel)
    }
    box.innerHTML=`<p>Account #${esc(row.id)} · ${labels[row.status]}</p><h2>${esc(row.name||'Unnamed account')}</h2>
       ${!current.solo?'<button id="solo">Test alone</button>':`<label>What if they asked about<select id="assume">${options({'':'Use recorded activity',hosting:'Hosting',email:'Business email',support:'Technical support',website:'Website',mobile:'Mobile app'},current.assume||'')}</select></label>`}
      ${o?explain(o):`<h3>${esc(row.reason)}</h3>`}
      ${f?`<div class="facts">${[...f.active.map(key=>products[key]||key),f.renewals+' renewals',f.spent+' AZN paid',f.days==null?'':f.days+' days since order',f.years==null?'':f.years===0?'Account age under 1 year':'Account age '+f.years+(f.years===1?' year':' years'),f.deposit?'Recent top-up':'',f.balance?'Positive balance':'',...f.topics.map(v=>'Topic · '+v),...f.views.map(v=>'Viewed · '+v)].filter(Boolean).map(x=>'<span>'+esc(x)+'</span>').join('')}</div>`:''}
      ${o?'<button class="primary" id="ask">Ask Aysel</button><p>One model request with grouped signals</p><div id="advice" aria-live="polite"></div>':''}
      <div id="ruleDraft">${o||row.status==='greeting'?message(o):''}</div>
      ${row.channels?.length?`<p>Verified channels · ${esc(row.verified.join(', ')||'None in snapshot')}</p>`:''}
      ${row.options.length>1?`<details><summary>Other options (${row.options.length-1})</summary>${row.options.slice(1).map(x=>`<p>${offer(x)} · ${money(x.value)} · ${x.key==='voucher'?'30 days':x.loss?money(x.loss)+' trial cost':x.margin+'% margin'}<br>${esc(x.why)}</p>`).join('')}</details>`:''}
      ${Object.entries(row.excluded||{}).map(([k,v])=>`<p>${products[k]} · ${esc(v)}</p>`).join('')}`
    box.querySelectorAll('.codeCalc').forEach(recalc)
    if($('#assume'))$('#assume').onchange=e=>run(row.id,e.target.value)
    if($('#solo'))$('#solo').onclick=()=>run(row.id)
    const ask=$('#ask')
    if(ask)ask.onclick=async()=>{
      const advice=$('#advice')
      ask.disabled=true;advice.textContent='Aysel is comparing the options…'
      try{
        const answer=await api({...current,ask:row.id})
        if(!ask.isConnected||closed)return
        if(JSON.stringify(answer.row.options)!==JSON.stringify(row.options)){advice.textContent='The snapshot changed. Test the rules again.';return}
        if(answer.choice===-1){
          advice.textContent='Aysel recommends no discount. '+answer.reason
          $('#ruleDraft').hidden=false
          return
        }
        const choice=row.options[answer.choice]
        $('#ruleDraft').hidden=true
        advice.innerHTML='<h3>Aysel’s choice</h3>'+explain(choice)+'<p>'+esc(answer.reason)+'</p>'+message(choice,answer.writing)
        advice.querySelectorAll('.codeCalc').forEach(recalc)
      }catch{if(ask.isConnected)$('#ruleDraft').hidden=false;advice.textContent='Aysel is unavailable. Only the rule preview is shown.'}
      finally{ask.disabled=false}
    }
  }
  function render(){
    if(!data)return
    const q=fold($('#search').value.trim().replace(/^#/,''))
    const rows=data.rows.filter(r=>(filter==='all'||filter===r.status)&&(!q||fold(r.name).includes(q)||r.id.includes(q)))
    const slice=rows.slice(page*12,page*12+12)
    $('#results').innerHTML=slice.map(r=>`<button data-id="${esc(r.id)}"><strong>${esc(r.name||'#'+r.id)}</strong><b>${r.options.length?offer(r.options[0]):labels[r.status]}</b><small>${esc(r.reason)}</small></button>`).join('')
    $('#pager').innerHTML=`<button ${page?'':'disabled'}>Previous</button>${rows.length?page*12+1:0} to ${page*12+slice.length} of ${rows.length}<button ${rows.length>(page+1)*12?'':'disabled'}>Next</button>`
    $('#pager button').onclick=()=>{page--;render()}
    $('#pager button:last-child').onclick=()=>{page++;render()}
    root.querySelectorAll('[data-id]').forEach(b=>b.onclick=()=>{
      show(slice.find(r=>r.id===b.dataset.id))
      if(matchMedia('(max-width:800px)').matches)$('#detail').scrollIntoView({block:'start'})
    })
    show(slice.find(r=>r.id===selected)||slice[0])
  }
  $('#search').oninput=()=>{page=0;render()}
  $('#filter').onchange=e=>{filter=e.target.value;page=0;render()}
  async function run(solo,assume){
    const seq=++request
    $('#batch').hidden=typeof solo!=='string'
    current={action:'offerLab',...(typeof solo==='string'?{solo}:{}),...(assume?{assume}:{}),rules:draft(),journey:$('#journey').value}
    data=null;$('#work').hidden=true;$('#summary').innerHTML=''
    state.textContent='Checking customer activity and services…'
    $('#run').disabled=true
    try{
      const res=await api(current)
      if(seq!==request||closed)return
      data=res
      $('#search').disabled=!!current.solo
      if(current.solo)$('#search').value=''
      state.textContent=(versions.length?'Saved draft':'Example rules')+' · Estimated costs · '+(current.journey==='birthday'?'Assumes every customer has a birthday today. ':'')+'Budget covers one simulated batch.'
      $('#summary').innerHTML=`<div><b>${money(data.value)}</b>Gift value · ${money(data.left)} left</div>`+Object.entries({all:data.rows.length,...data.counts}).map(([key,n])=>`<button data-filter="${key}"><b>${n}</b>${labels[key]}</button>`).join('')
      root.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{$('#filter').value=b.dataset.filter;$('#filter').onchange({target:$('#filter')})})
      page=0;filter='all';$('#filter').value='all';$('#work').hidden=false;render()
    }catch(error){if(seq===request)state.textContent=error.message==='403'?'Only the workspace owner can preview offers.':error.message==='401'?'Sign in again to preview offers.':'Could not load the preview. Check the rules and retry.'}
    finally{if(seq===request)$('#run').disabled=false}
  }
  $('#batch').onclick=()=>run()
  $('#journey').onchange=()=>run(current?.solo,current?.assume)
  $('#run').onclick=()=>run(current?.solo,current?.assume)
  run()
  return ()=>{closed=true;cleanup?.();root.classList.remove('lab')}
}
