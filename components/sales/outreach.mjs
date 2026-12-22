const h=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const date=at=>new Date(at*1000).toLocaleString('en-GB',{timeZone:'Asia/Baku',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})
const button=(label,cmd,n=0)=>'<button type="button" data-cmd="'+cmd+'" data-index="'+n+'">'+h(label)+'</button>'
const line=(title,info,actions='')=>'<div class="journeyRow"><div><strong>'+h(title)+'</strong><small>'+h(info)+'</small></div><div>'+actions+'</div></div>'
const types={domain:'Domain',hosting:'Hosting',email:'Business email',support:'Technical support'}
const options=list=>Object.entries(list).map(([key,label])=>'<option value="'+key+'">'+h(label)+'</option>').join('')
const channel={sms:'SMS',email:'Email',call:'Call',whatsapp:'WhatsApp'}
const ids=value=>value.trim().split(/[\s,;]+/).filter(Boolean)

export async function mountOutreach(root,request,tab,names){
  const auto=tab==='automations'
  let data,busy=false
  root.className='journeys'
  root.innerHTML='<p role="status">Loading…</p>'
  const api=async payload=>{
    const response=await request('/outreach',payload?{method:'POST',body:JSON.stringify(payload)}:{method:'GET'})
    const result=await response.json().catch(()=>null)
    if(!result||!response.ok)throw Error(response.status===422&&result?.message||'Unable to load changes. Refresh and try again.')
    return result
  }
  function render(){
    const {plans,owner,offsets,pending,history,recent}=data
    const account=id=>names[id]||'Account #'+id
    const rules=Object.entries(offsets).map(([key,days])=>line(types[key]+' expiry',days.join(' and ')+' days before · Email + SMS','<b>Automatic</b>')).join('')
    const campaigns=plans.map(({definition:p,status,id})=>{
      const actions=button('Copy', 'copy',id)+(owner&&status!=='cancelled'?
        button(status==='scheduled'?'Pause':status==='paused'?'Resume':'Schedule',status==='scheduled'?'paused':'scheduled',id)+button('Cancel','cancelled',id):'')
      return line(p.title,status+' · '+p.channels.map(k=>channel[k]).join(' + ')+' · '+p.schedule+' · '+p.start.replace('T',' '),actions)
    }).join('')
    const queue=pending.filter(x=>auto?x.kind!=='campaign':x.kind==='campaign')
    const pendingRows=queue.map(x=>{
      const p=plans.find(y=>y.id===x.plan)?.definition
      return line(account(x.account),channel[x.channel]+' · '+(p?.title||x.kind)+' · '+date(x.due),button('View', 'view',x.id))
    }).join('')
    const log=[...history,...recent.map(x=>({...x,at:x.updated,source:x.kind}))].sort((a,b)=>b.at-a.at)
    root.innerHTML='<div class="journeyRow"><h2>'+(auto?'Automations':'Campaigns')+'</h2>'+
      (auto?(owner?button('Run preview','simulate'):''):button('+ New campaign','create'))+'</div>'+
      '<small>Baku time · Satis preview. No messages sent from here.</small>'+
      (auto?'<small>'+(data.alertCheck?'Alert checked '+date(data.alertCheck.checked)+(data.alertCheck.clear?' · Rules paused and queue clear':' · Changeover blocked'):'Alert history not connected yet')+'</small>':'')+
      (auto?'<h3>Expiry reminders · 10:00</h3>'+rules+
        '<small>Each channel runs independently when contact details are valid. A renewal stops reminders.</small>'+
        '<h3>Follow-ups</h3>'+line('After expiry','Day 2 · WhatsApp draft. Day 5 · Suggest a call to Idrak for valuable customers who haven’t replied.')+
        line('New registration','45 min · Offer help. 24 h · Email. 48 h · Suggest a call for strong interest.')+
        line('Unfinished checkout','After 30 min · Email if the order is still unpaid.') :
        (campaigns||line('No campaigns yet','Choose an audience, write a message and set a schedule.'))+
        '<small>Schedules prepare messages for individual approval.</small><button data-tab="legacy">Earlier drafts</button>')+
      '<h3>Awaiting approval · '+queue.length+'</h3>'+pendingRows+
      '<details><summary>Recent activity · '+log.length+'</summary>'+log.map(x=>line(account(x.account),date(x.at)+' · '+x.source+' · '+channel[x.channel],'<b>'+h(x.state==='shadow'?'Preview':x.state)+'</b>')).join('')+'</details>'+
      '<p role="alert"></p><dialog aria-label="Campaign details"></dialog>'
  }
  function open(html){
    const d=root.querySelector('dialog')
    d.innerHTML='<div class="composer">'+html+'<p role="alert"></p></div>'
    d.onclick=e=>{if(e.target===d)d.close()}
    d.showModal()
    return d
  }
  function compose(p={}){
    const services=options({'':'Any',...types})
    const library=kind=>'<label>Saved '+kind+'<select data-lib="'+kind+'"><option value="">Choose…</option>'+options(Object.fromEntries(data.library.filter(x=>x.kind===kind).map(x=>[x.id,x.title])))+'</select></label>'
    const d=open('<form><div class="journeyRow"><h2>New campaign</h2>'+button('Close','close')+'</div>'+
      '<label>Name<input name="title" required maxlength="90"></label>'+
      '<h3>1 · Audience</h3>'+library('segment')+
      '<div class="pair"><label>Has service<select name="has">'+services+'</select></label><label>Exclude service<select name="lacks">'+services+'</select></label></div>'+
      '<details><summary>Refine audience</summary>'+
      '<label>Minimum service age in days<input type="number" min="0" name="minimumAge" value="0"></label>'+
      '<label>Purchased in last N days · 0 for any<input type="number" min="0" name="purchaseDays" value="0"></label>'+
      '<label>Days between offers<input type="number" min="0" name="cooldown" value="30"></label>'+
      '<label>Only account IDs<input name="include" placeholder="Comma separated"></label><label>Exclude IDs<input name="exclude"></label></details>'+
      '<h3>2 · Message</h3>'+library('template')+
      '<div class="pair"><label><input type="checkbox" name="email" checked> Email</label><label><input type="checkbox" name="smsOn"> SMS</label></div>'+
      '<div data-email><label>Subject<input name="subject" maxlength="160"></label><label>Email body<textarea name="body" maxlength="1200"></textarea></label></div>'+
      '<div data-sms><label>SMS<textarea name="sms" maxlength="1000"></textarea></label><small></small></div>'+
      '<h3>3 · Schedule</h3><div class="pair"><label>Starts in Baku<input type="datetime-local" name="start" required></label><label>Repeat<select name="schedule">'+options({once:'Once',daily:'Daily',weekly:'Weekly',monthly:'Monthly',annual:'Annually'})+'</select></label></div>'+
      '<p role="status"></p><div class="pair">'+button('Check audience','preview')+button('Save draft','save')+'</div><details><summary>Reuse under this name</summary>'+button('Save audience','segment')+button('Save template','template')+'</details></form>')
    const form=d.querySelector('form'),f=form.elements
    form.onsubmit=e=>e.preventDefault()
    const refresh=()=>{
      d.querySelector('[data-email]').hidden=!f.email.checked
      d.querySelector('[data-sms]').hidden=!f.smsOn.checked
      d.querySelector('[data-sms] small').textContent=f.sms.value.length+' characters'
      d.querySelector('[role=status]').textContent=''
    }
    const fill=obj=>{
      for(const [k,v] of Object.entries(obj))if(f.namedItem(k))f.namedItem(k).value=v
      if(obj.channels){f.email.checked=obj.channels.includes('email');f.smsOn.checked=obj.channels.includes('sms')}
      refresh()
    }
    fill(p)
    form.oninput=refresh
    form.onchange=e=>{if(e.target.dataset.lib&&e.target.value)fill(data.library.find(x=>x.id===Number(e.target.value)).definition)}
  }
  root.onclick=async e=>{
    const b=e.target.closest('[data-cmd]')
    if(!b||busy)return
    const action=b.dataset.cmd,id=Number(b.dataset.index),p=data.plans.find(x=>x.id===id)
    const d=root.querySelector('dialog')
    if(action==='close')return d.close()
    if(action==='create'||action==='copy')return compose(p?.definition)
    if(action==='view'){
      const x=data.pending.find(x=>x.id===id),def=data.plans.find(y=>y.id===x.plan)?.definition
      return open(line(names[x.account]||'Account #'+x.account,channel[x.channel],button('Close','close'))+
        '<p>'+h(def?(x.channel==='email'?def.subject+'\n\n'+def.body:def.sms):'Review this follow-up in Sales.')+'</p>'+
        (data.owner?(def?button('Preview approval','approve',id):'')+button('Skip','skip',id):''))
    }
    if(action==='cancelled'&&!confirm('Cancel this schedule and discard pending messages?'))return
    const payload={action,id,version:p?.version}
    if(['preview','save','segment','template'].includes(action)){
      const form=d.querySelector('form')
      if(!form.reportValidity())return
      const plan=Object.fromEntries(new FormData(form)),f=form.elements
      delete plan.email
      delete plan.smsOn
      plan.channels=[...(f.email.checked?['email']:[]),...(f.smsOn.checked?['sms']:[])]
      for(const k of ['minimumAge','purchaseDays','cooldown'])plan[k]=Number(plan[k])
      for(const k of ['include','exclude'])plan[k]=ids(plan[k])
      payload.plan=plan
    }
    busy=true;b.disabled=true
    try{
      const result=await api(payload)
      if(action==='preview'){
        d.querySelector('[role=status]').textContent=(result.matched??result.accounts)+' matched · '+result.accounts+' eligible accounts · '+result.counts.email+' emails · '+result.counts.sms+' SMS\n'+Object.entries(result.excluded).map(([k,v])=>k+' · '+v+' channels').join('\n')
      }else{
        data=result
        if(action==='segment'||action==='template')d.querySelector('[role=status]').textContent='Saved.'
        else render()
      }
    }catch(err){(d.open?d:root).querySelector('[role=alert]').textContent=err.message}
    finally{busy=false;b.disabled=false}
  }
  try{data=await api();render()}catch(err){root.textContent=err.message}
}
