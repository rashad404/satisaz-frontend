// Checkout arithmetic only. Never issues a redeemable credential or changes a balance.
export function previewCode({value,subtotal,day,used=false,stacked=false,own=true,purchase=true}){
  const reject=reason=>({applied:0,reason})
  if(!Number.isInteger(value)||value<1||value>500)return reject('Invalid gift amount')
  if(!own)return reject('Only the recipient can use this code')
  if(!purchase)return reject('New service purchases only. No cash or account credit.')
  if(used)return reject('Already used')
  if(stacked)return reject('Cannot combine with another offer')
  if(!Number.isInteger(day)||day<0||day>=30)return reject('Outside the 30-day window')
  if(!Number.isSafeInteger(subtotal)||subtotal<=0)return reject('Enter a service price')
  const applied=Math.min(subtotal,value)
  return {applied,due:subtotal-applied,unused:value-applied}
}
