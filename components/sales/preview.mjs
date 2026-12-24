import {mountSales} from './dashboard.mjs'
mountSales(document.querySelector('#sales'),(path,options)=>fetch('/api/sales'+path,{
  ...options,headers:{'Content-Type':'application/json'},cache:'no-store'
}))
