// Server only. Keep the voice ID and API key outside the web bundle.
export async function azerbaijaniSpeech(text,signal,env=process.env,send=fetch){
  const voice=env.ELEVENLABS_VOICE_ID_AZ
  if(!env.ELEVENLABS_API_KEY||!/^[-_a-zA-Z0-9]{10,48}$/.test(voice||''))throw Error('Voice unavailable')
  if(typeof text!=='string'||!text.trim()||text.length>2400)throw Error('Invalid speech')
  const res=await send('https://api.elevenlabs.io/v1/text-to-dialogue',{
    method:'POST',redirect:'error',signal:AbortSignal.any([signal,AbortSignal.timeout(27000)]),
    headers:{'xi-api-key':env.ELEVENLABS_API_KEY,'Content-Type':'application/json'},
    body:JSON.stringify({model_id:'eleven_v4',language_code:'az',inputs:[{voice_id:voice,text}]})
  })
  if(!res.ok||!res.headers.get('content-type')?.startsWith('audio/mpeg'))throw Error('Speech failed '+res.status)
  const audio=Buffer.from(await res.arrayBuffer())
  if(audio.length<1000||audio.length>4000000||!(audio.toString('ascii',0,3)==='ID3'||(audio[0]===255&&(audio[1]&224)===224)))
    throw Error('Invalid MP3')
  return audio
}
