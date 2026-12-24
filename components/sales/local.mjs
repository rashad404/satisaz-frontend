import {mountSales,mountTheme} from './dashboard.mjs'
const root=document.querySelector('#sales')
const call=(path,options={})=>fetch('/sales/api/'+path,{...options,credentials:'same-origin',headers:{'Content-Type':'application/json'},redirect:'error',cache:'no-store'})
let dispose=null,disposeLoginTheme
async function boot(){
  const response=await call('board').catch(()=>null)
  if(response?.ok){
    const data=await response.json()
    let initial=true
    disposeLoginTheme?.()
    if(location.pathname==='/sales/offers'){
      const {mountOffers}=await import('/offers.mjs')
      dispose=mountOffers(root,async payload=>{
        const res=await call('board/outreach',{method:'POST',body:JSON.stringify(payload)})
        if(res.status===401){dispose?.();login()}
        if(!res.ok)throw Error(String(res.status))
        return res.json()
      })
    }else dispose=mountSales(root,async(path,options)=>{
      if(initial){initial=false;return Response.json(data)}
      const out=await call('board'+path,options)
      if(out.status===401){dispose?.();login()}
      return out
    })
    const button=document.createElement('button')
    button.textContent='Sign out'
    button.onclick=async()=>{
      dispose?.()
      try{await call('logout',{method:'POST',body:'{}'})}finally{location.replace('/sales')}
    }
    const mast=root.querySelector('.mast')
    if(location.pathname==='/sales'){
      const offers=document.createElement('button')
      offers.textContent='Offers'
      offers.onclick=()=>location.assign('/sales/offers')
      mast.append(offers)
    }
    mast.append(button)
    return
  }
  login(response?.status!==401?'Local Satis is unavailable. Check the backend on port 8023.':'')
}
function login(error=''){
  root.className='salesdesk'
  root.innerHTML=`<main class="access"><form class="surface detail">
    <small>SATIS.AZ · SAYT.AZ</small>
    <h1>Sales workspace</h1><p>Sign in to view the local Sayt customer database.</p>
    <label>Account<input type="email" autocomplete="username" value="sales-owner@local.invalid" readonly></label>
    <label>Password<input name="password" type="password" autocomplete="current-password" required></label>
    <div role="alert"></div><button class="save">Sign in</button>
    <p class="note">Local data only. No automatic messages or calls.</p></form></main>`
  const form=root.querySelector('form')
  disposeLoginTheme?.()
  disposeLoginTheme=mountTheme(root,form.querySelector('small'))
  const notice=form.querySelector('[role=alert]')
  notice.textContent=error
  form.onsubmit=async e=>{
    e.preventDefault()
    form.querySelector('button').disabled=true
    const body=JSON.stringify({password:form.elements.password.value})
    form.elements.password.value=''
    const result=await call('login',{method:'POST',body}).catch(()=>null)
    if(result?.ok){location.reload();return}
    notice.textContent=result?.status===401?'Incorrect password.':result?.status===429?'Too many attempts. Try again in a minute.':'Local Satis is unavailable.'
    form.querySelector('button').disabled=false
  }
}
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
boot()
