export function birthdays({root,api,open,line,button,badge,empty,channel,date,types,h}){
  let board,busy=false
  const states={skipped:'Skipped',previewed:'Tested · Not sent',accepted:'Accepted',unknown:'Unconfirmed',failed:'Failed',submitting:'Submitting'}
  function list(){
    const pending=board.items.filter(x=>x.state==='pending')
    const run=board.run
    const policy=board.policy||{version:0,mode:'review'}
    const modes={review:'Review each greeting',email:'Automatic email only',fallback:'Automatic email, SMS if email is unavailable'}
    const status=!board.checked?'Kimlik verification is not current.':!run?'No check recorded for today.':
      'Checked '+date(run.checked)+' Baku · '+run.eligible+' eligible'+(run.failures?' · '+run.failures+' drafts failed':'')
    open(line('Birthdays','Daily at 10:00 Baku',button('Close','close'))+
      '<div class="growthPanel"><div><strong>'+pending.length+' awaiting review</strong><small>'+h(status)+'</small></div>'+button('See example','birthdaySample')+'</div>'+
      '<p>'+h(modes[policy.mode])+' · '+(board.live?'Delivery enabled':'Sending is off.')+'</p>'+
      (board.owner&&board.policy?'<details><summary>Birthday policy</summary><p>One greeting each year at 10:00 Baku. Only verified channels qualify. Only email can include a gift. Choose a maximum per service. Blank means no gift.</p>'+
        Object.entries({hosting:'Hosting',email:'Business email',support:'Technical support',any:'Service code'}).map(([k,label])=>
          '<label>'+label+(k==='any'?' · up to 5 AZN':' · first month, 20 to 100%')+
          '<input type="number" data-cap="'+k+'" min="'+(k==='any'?'0.01':'20')+'" max="'+(k==='any'?5:100)+'" step="'+(k==='any'?'0.01':'1')+'" value="'+(policy.limits?.[k]?policy.limits[k]/(k==='any'?100:1):'')+'"></label>').join('')+
        '<p>One gift per year. Discounts last 7 days. A service code lasts 30 days and cannot be withdrawn. Introductory offers stay in review.</p>'+
        '<label>Delivery<select name="birthdayMode">'+Object.entries(modes).map(([key,text])=>'<option value="'+key+'" '+(policy.mode===key?'selected':'')+'>'+text+'</option>').join('')+'</select></label>'+
        button('Approve policy','birthdayPolicy')+'</details>':'')+
      (board.items.map(x=>{
        const labels=Object.keys(x.messages).map(k=>channel[k]+(x.outcomes?.[k]?' · '+states[x.outcomes[k]]:''))
        if(x.benefit&&x.state==='pending'){
          const g=x.benefit
          labels.push((g.service==='any'?(g.value/100).toFixed(2)+' AZN':types[g.service]+' · '+g.value+'%')+' · '+g.reason+(x.issuance?'':' · Issuance off'))
        }
        return line(x.name||'Customer',labels.join('   /   '),x.state==='pending'?button('Review','birthdayReview',x.id):badge('Reviewed'))
      }).join('')||empty('No greetings to review','Only matching birthdays with an eligible contact channel appear here.'))+
      (board.held?'<p>'+board.held+' withheld after eligibility changed.</p>':''))
  }
  function show(x,example=false){
    const controls=example?button('Close','close'):button('Back','birthdays')
    const review=!example&&board.owner
    const sections=Object.entries(x.messages).map(([k,m])=>
      '<section class="birthdayPart" data-medium="'+k+'"><label class="birthdayChoice">'+
      (review?'<input type="checkbox" checked>':'')+channel[k]+'</label>'+
      '<article class="birthdayLetter" lang="az">'+(k==='email'?'<strong>Sayt.az</strong>':'')+
      (m.subject?'<h2>'+h(m.subject)+'</h2>':'')+'<p>'+h(m.body)+'</p>'+
      (m.button?'<span class="birthdayGift">'+h(m.button)+'</span>':'')+'</article>'+
      (review?'<details><summary>Edit '+channel[k]+' greeting</summary><textarea aria-label="'+channel[k]+' greeting" maxlength="'+(k==='sms'?80:180)+'">'+h(m.wish)+'</textarea></details>':'')+'</section>').join('')
    const popup=open(line(example?'Birthday example':x.name,'Not sent',controls)+
      (example?'<p>Illustration only. The 20% discount is not active.</p>':
       '<small>'+h(x.active.map(k=>types[k]).filter(Boolean).join(' · ')||'No active products')+'</small>')+
      sections+(review?'<div class="journeyActions birthdayDecision">'+button('Test approval',board.live?'birthdayApprove':'birthdayTest',x.id)+button('Skip','birthdaySkip',x.id)+'</div>':''))
    if(!review)return
    const confirm=popup.querySelector('.birthdayDecision button')
    function update(){
      const labels=[]
      for(const part of popup.querySelectorAll('[data-medium]')){
        const k=part.dataset.medium
        const selected=part.querySelector('input').checked
        const field=part.querySelector('textarea')
        field.disabled=!selected
        part.querySelector('article').hidden=!selected
        part.querySelector('details').hidden=!selected
        if(selected)labels.push(channel[k])
        const parts=x.messages[k].body.split('\n\n')
        parts[1]=field.value
        part.querySelector('article p').textContent=parts.join('\n\n')
      }
      confirm.disabled=!labels.length
      confirm.textContent=(board.live?'Approve and send':'Test approval')+(labels.length?' · '+labels.join(' + '):'')
    }
    popup.querySelectorAll('.birthdayPart').forEach(el=>el.oninput=update)
    update()
  }
  return async (action,id,b,d)=>{
    if(busy)return
    if(action==='birthdaySample')return show({messages:{
      sms:{body:'Ad gununuz mubarek, Resad! Yeni yasiniz size sevinc getirsin!\nSayt.az'},
      email:{subject:'Ad gününüz mübarək, Rəşad! 🎉',
        body:'Salam, Rəşad!\n\nSizə can sağlığı, ailənizlə xoş günlər və işlərinizdə uğurlar arzulayırıq.\n\nAd günü hədiyyəniz də var! Növbəti 7 gün ərzində Əsas texniki dəstək paketini seçsəniz, ilk ay üçün 20% endirim alacaqsınız.\n\nSayt.az komandası',
        button:'Hədiyyəmdən istifadə et'}
    }},true)
    if(action==='birthdayReview')return show(board.items.find(x=>x.id===id))
    const x=board?.items.find(x=>x.id===id)
    const wishes={}
    if(action==='birthdayTest'||action==='birthdayApprove')for(const part of d.querySelectorAll('[data-medium]')){
      if(part.querySelector('input').checked)wishes[part.dataset.medium]=part.querySelector('textarea').value.trim()
    }
    const mode=d.querySelector('[name=birthdayMode]')?.value
    const limits={}
    if(action==='birthdayPolicy')for(const input of d.querySelectorAll('[data-cap]')){
      if(!input.reportValidity())return
      if(input.value)limits[input.dataset.cap]=Math.round(Number(input.value)*(input.dataset.cap==='any'?100:1))
    }
    if(action==='birthdayPolicy'&&mode!=='review'&&!confirm('Approve future automatic greetings under this policy? '+(board.live?'Delivery is enabled.':'Delivery stays off until enabled separately.')))return
    const payload=action==='birthdayPolicy'?{action,mode,limits,version:board.policy.version}:action==='birthdays'?{action}:{action:'birthdayDecision',id,revision:x.revision,
      decision:action==='birthdaySkip'?'skip':action==='birthdayApprove'?'approve':'preview',wishes}
    b.disabled=true;busy=true
    const alreadyOpen=d.open
    try{
      board=await api(payload)
      if(root.isConnected&&(!alreadyOpen||d.open))list()
    }catch(err){(d.open?d:root).querySelector('[role=alert]').textContent=err.message}
    finally{b.disabled=false;busy=false}
  }
}
