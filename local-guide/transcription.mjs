// Accept only a bounded stream of signed little-endian 16 kHz mono samples.
export async function readAudio(body){
  let size=0
  const chunks=[]
  for await(const chunk of body){
    size+=chunk.length
    if(size>960000)throw new RangeError()
    chunks.push(chunk)
  }
  if(size<8000||size%2)throw new RangeError()
  const audio=Buffer.concat(chunks)
  let audible=0
  for(let i=0;i<size;i+=2)if(Math.abs(audio.readInt16LE(i))>200)audible++
  if(audible<320)throw new RangeError()
  return audio
}

export async function transcribe(audio,key,signal,send=fetch){
  const header=Buffer.alloc(44)
  header.write('RIFF');header.writeUInt32LE(audio.length+36,4);header.write('WAVEfmt ',8)
  header.writeUInt32LE(16,16);header.writeUInt16LE(1,20);header.writeUInt16LE(1,22)
  header.writeUInt32LE(16000,24);header.writeUInt32LE(32000,28)
  header.writeUInt16LE(2,32);header.writeUInt16LE(16,34);header.write('data',36)
  header.writeUInt32LE(audio.length,40)
  const form=new FormData()
  form.append('model','gpt-transcribe')
  form.append('file',new Blob([header,audio],{type:'audio/wav'}),'voice.wav')
  form.append('prompt','Conversation with Aysel about website creation, ready-made templates on Ureb.com and custom development on Sayt.az. Ureb is a brand name and may take Azerbaijani case endings, as in Urebdə or Urebdən. Preserve brand names when spoken. Do not infer a choice or add words. Speech may switch between Azerbaijani, English and Russian. Preserve the spoken languages, names, numbers and domain spellings. Do not translate.')
  for(const word of ['Sayt.az','Ureb','Ureb.com','Kimlik.az','Aysel','hostinq','Standart','cPanel','DNS','nameserver'])form.append('keywords[]',word)
  for(let attempt=0;attempt<2;attempt++){
    const res=await send('https://api.openai.com/v1/audio/transcriptions',{
      method:'POST',headers:{Authorization:'Bearer '+key},body:form,redirect:'error',signal
    })
    if(!res.ok){
      const code=(await res.json().catch(()=>null))?.error?.code
      throw Object.assign(Error('Transcription failed'),{status:res.status,code:/^[a-z_]{2,48}$/.test(code)?code:'provider_error'})
    }
    const result=await res.json()
    if(typeof result.text!=='string')throw Error('Unexpected response')
    if(result.text.trim())return result.text.trim()
    form.delete('prompt')
    form.delete('keywords[]')
  }
  throw new RangeError('No speech detected')
}
