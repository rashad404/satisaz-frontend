export function speechPlayer(url){
  const player=new Audio(url)
  player.preservesPitch=true
  player.defaultPlaybackRate=1.18
  player.playbackRate=player.defaultPlaybackRate
  return player
}

// Keep the audio context unlocked by the launcher's Send gesture across client-side navigation.
let pending=null
export function prepareSpeech(owner){
  if(!voiceOn(speechKey(owner)))return
  try{
    pending?.close().catch(()=>{})
    const context=new (window.AudioContext||window.webkitAudioContext)()
    pending=context
    context.resume().catch(()=>{})
    setTimeout(()=>{
      if(pending===context){pending=null;context.close().catch(()=>{})}
    },30000)
  }catch{/* Chat remains usable without audio support. */}
}
export function takeSpeechContext(){
  const context=pending
  pending=null
  return context
}

export const speechKey=owner=>'sayt.aysel.speech.v1.'+(owner??'guest')

export function voiceOn(key){
  try{return localStorage.getItem(key)!=='off'}catch{return true}
}
export function saveVoice(key,on){
  try{localStorage.setItem(key,on?'on':'off')}catch{/* The current page still respects the selection. */}
}
