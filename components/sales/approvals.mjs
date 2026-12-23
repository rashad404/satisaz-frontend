import {dialNumber,whatsappLink} from './contact.mjs'

const types={signup:'New registration',cart:'Abandoned cart',cross_sell:'Related service',recovery:'Expired service'}
const channels={email:'Email',sms:'SMS',whatsapp:'WhatsApp',call:'Call'}
const outcomes={
  preview:'Preview recorded. Nothing sent.',prepared:'Approved for manual contact. Nothing sent.',
  skipped:'Skipped. Nothing sent.',accepted:'Accepted for sending. Delivery unconfirmed.',
  failed:'Delivery failed.',unknown:'Result unknown. Check history before retrying.',pending:'Decision pending.'
}
const time=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Baku',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})
const when=seconds=>seconds?time.format(seconds*1000):'—'
const label=(map,key)=>Object.hasOwn(map,key)?map[key]:key

export function mountApprovals(panel,dialog,request,esc,products,account){
  let board,scope='ready',limit=10,revision=0,saving=false
  const $=selector=>panel.querySelector(selector)
  const services=row=>(row.products||[]).map(key=>label(products,key)).join(' · ')
  const customer=row=>row.name||'Account #'+row.account
  panel.className='approvalQueue'
  panel.innerHTML=`<div class="approvalHead"><div><h2>Follow-up approvals</h2><small data-mode></small></div>
    <input type="search" aria-label="Find customer or account" placeholder="Name or account" value="${esc(account?'#'+account:'')}">
    <select aria-label="Follow-up type"><option value="">All follow-ups</option>${Object.entries(types).map(([key,name])=>`<option value="${key}">${name}</option>`).join('')}</select></div>
    <div class="approvalScopes"></div><div data-proposals>Loading follow-ups…</div>`
  const list=$('[data-proposals]')
  async function api(payload){
    const response=await request('/outreach',{method:'POST',body:JSON.stringify(payload)})
    if([401,403].includes(response.status)){
      if(panel.isConnected){
        dialog.close()
        panel.textContent='Sales workspace access unavailable. Sign in again.'
      }
    }
    if(!response.ok)throw response
    return response.json()
  }
  function render(){
    if(!board)return
    const groups={ready:board.rows.filter(x=>x.eligible),blocked:board.rows.filter(x=>!x.eligible),history:board.history}
    const history=scope==='history'
    const query=$('input').value.trim().toLocaleLowerCase('az')
    const type=$('select').value
    const rows=groups[scope].filter(x=>(!type||type===x.kind)&&(query.startsWith('#')?String(x.account)===query.slice(1):
      customer(x).toLocaleLowerCase('az').includes(query)||String(x.account).includes(query)))
    $('.approvalScopes').innerHTML=Object.entries({ready:'Ready',blocked:'On hold',history:'History'}).map(([key,text])=>
      `<button data-scope="${key}" aria-pressed="${scope===key}">${text} <b>${groups[key].length}</b></button>`).join('')
    list.innerHTML=rows.slice(0,limit).map(row=>{
      const detail=history?label(outcomes,row.status):row.block||row.reason
      const tag=history?'div':'button'
      return `<${tag} class="approvalRow" ${history?'':'data-proposal="'+esc(row.id)+'"'}>
        <span><strong>${esc(customer(row))}</strong><small>${esc(label(types,row.kind))}</small></span>
        <span><b>${esc(services(row))}</b><small>${esc(detail)}</small></span>
        <span><b>${esc(label(channels,row.channel))}</b><small>${when(history?row.at:row.due)}</small></span>
        ${history?'':'<span aria-hidden="true">›</span>'}</${tag}>`
    }).join('')||`<div class="empty">${query||type?'No matches.':history?'No decisions yet.':scope==='ready'?'You’re caught up.':'No follow-ups on hold.'}</div>`
    if(rows.length>limit)list.insertAdjacentHTML('beforeend','<button data-more>Show more</button>')
  }
  panel.oninput=()=>{limit=10;render()}
  panel.onclick=e=>{
    const button=e.target.closest('button')
    if(!button)return
    if(button.dataset.proposal)return openDraft(button.dataset.proposal)
    if(button.dataset.scope){scope=button.dataset.scope;limit=10}
    if(button.hasAttribute('data-more'))limit+=10
    render()
  }
  async function refresh(){
    const version=++revision
    try{
      const result=await api({action:'followups'})
      if(version!==revision||!list.isConnected)return
      if(result.owner!==true||!Array.isArray(result.rows)||!Array.isArray(result.history))throw Error()
      board=result
      if(account&&version===1&&!board.rows.some(x=>x.eligible&&String(x.account)===String(account)))scope='blocked'
      $('[data-mode]').textContent=(board.live?'Owner approval required':'Preview only · Sending off')+' · Baku time'
      render()
    }catch{
      if(version!==revision||!list.isConnected)return
      board=null
      $('.approvalScopes').replaceChildren()
      list.textContent='Could not load approvals. Refresh to try again.'
    }
  }
  panel.refresh=async()=>{if(!dialog.open&&!saving)await refresh()}
  refresh()

  async function openDraft(id,channel,edits=new Map()){
    if(saving)return
    const box=document.createElement('div')
    const active=()=>panel.isConnected&&box.isConnected&&dialog.open
    box.className='detail approvalEditor'
    box.innerHTML='<button class="close" aria-label="Close" data-close>×</button><h2 id="dealTitle">Follow-up</h2><div data-editor>Loading draft…</div>'
    dialog.replaceChildren(box)
    if(!dialog.open)dialog.showModal()
    const find=q=>box.querySelector(q)
    const editor=find('[data-editor]')
    let draft
    try{
      draft=await api({action:'followupDraft',id,channel})
      if(draft.id!==id||!Object.hasOwn(channels,draft.channel)||!Array.isArray(draft.channels))throw Error()
    }catch(e){
      editor.textContent=e.status===409?'This follow-up changed. Close and refresh.':'Draft unavailable. Close and try again.'
      return
    }
    if(!active())return
    channel=draft.channel
    const manual=['call','whatsapp'].includes(channel)
    const preview=draft.mode==='preview'
    const live=draft.mode==='live'&&board?.live===true&&!manual
    const allowed=draft.eligible===true&&draft.recipient&&(live||preview||(manual&&board?.live===true&&draft.mode==='manual'))
    const action=preview?'Approve preview':live?'Approve & send '+channels[channel]:manual?'Approve '+(channel==='call'?'call guide':'WhatsApp'):'Approve'
    find('#dealTitle').textContent=customer(draft)
    editor.innerHTML=`<small>#${esc(draft.account)} · ${esc(label(types,draft.kind))} · ${when(draft.due)} Baku</small>
      <div class="notice"><strong>${esc(services(draft))}</strong><div>${esc(draft.reason)}</div></div>
      <div class="approvalScopes">${draft.channels.filter(c=>Object.hasOwn(channels,c.channel)).map(c=>
        `<button data-medium="${c.channel}" aria-pressed="${channel===c.channel}">${channels[c.channel]}</button>`).join('')}</div>
      <b>${esc(draft.recipient||'No recipient')}</b>
      ${channel==='email'?'<label>Subject<input name="subject" maxlength="160"></label>':''}
      <label>${channel==='call'?'Call guide':'Message'} · ${esc(label({model:'Aysel',template:'Template'},draft.source))}<textarea rows="7" maxlength="1200"></textarea></label>
      <small>${esc(!allowed?draft.block||'This channel is unavailable.':preview?'Preview only. Nothing will be sent.':manual?'Manual contact only. Approval won’t send a message or start a call.':'Approval sends this message immediately.')}</small>
      <div role="status"></div><div class="approvalActions"><button data-approve>${action}</button><button data-skip-approval>Skip</button></div>`
    const subject=find('[name=subject]'),body=find('textarea'),status=find('[role=status]'),approve=find('[data-approve]'),skip=find('[data-skip-approval]')
    const saved=edits.get(channel)
    const restore=saved&&saved.recipient===draft.recipient&&saved.stamp===draft.stamp
    if(subject)subject.value=restore?saved.subject:draft.subject||''
    body.value=restore?saved.body:draft.body||''
    const validate=()=>{
      const invalidSms=channel==='sms'&&/[^\x20-\x7E\r\n]/.test(body.value)
      status.textContent=invalidSms?'For SMS, use plain Latin letters without accents or emoji.':''
      approve.disabled=!allowed||!draft.stamp||invalidSms||!body.value.trim()||!!(subject&&!subject.value.trim())
    }
    editor.oninput=validate
    validate()
    skip.disabled=!draft.stamp
    for(const button of editor.querySelectorAll('[data-medium]'))button.onclick=()=>{
      if(button.dataset.medium===channel)return
      edits.set(channel,{recipient:draft.recipient,stamp:draft.stamp,subject:subject?.value,body:body.value})
      openDraft(id,button.dataset.medium,edits)
    }
    approve.onclick=()=>decide('approve')
    skip.onclick=()=>decide('skip')
    async function decide(decision){
      if(saving||!active()||(decision==='approve'?approve:skip).disabled)return
      saving=true
      editor.oninput=null
      for(const element of editor.querySelectorAll('input,textarea,button'))element.disabled=true
      status.textContent='Recording decision…'
      const message=body.value.trim()
      try{
        const result=await api({action:'followupDecision',id,channel,decision,requestId:crypto.randomUUID(),
          stamp:draft.stamp,mode:draft.mode,subject:subject?.value.trim()||'',body:message})
        if(!active())return
        find('.approvalActions').remove()
        status.textContent=Object.hasOwn(outcomes,result.status)?outcomes[result.status]:outcomes.unknown
        if(result.status==='prepared'&&decision==='approve'&&draft.mode==='manual'){
          if(channel==='call')status.textContent='Call guide approved. No call placed.'
          if(channel==='whatsapp'&&dialNumber(draft.recipient)){
            const link=document.createElement('a')
            link.href=whatsappLink(dialNumber(draft.recipient),message)
            link.target='_blank'
            link.rel='noreferrer'
            link.textContent='Open WhatsApp'
            status.append(' ',link)
          }
        }
      }catch(error){
        if(!active())return
        status.textContent=outcomes.unknown
        if(error.status===409||error.status===422){
          status.textContent=error.status===409?'The details changed. Review the latest draft. ':'The draft was rejected. Check the text. '
          const reload=document.createElement('button')
          reload.dataset.reload=''
          reload.textContent='Reload draft'
          reload.onclick=()=>openDraft(id,channel)
          status.append(reload)
        }
      }finally{
        saving=false
        if(panel.isConnected)refresh()
      }
    }
  }
}
