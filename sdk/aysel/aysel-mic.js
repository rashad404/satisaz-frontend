// Downmix at the source and emit 100 ms of mono PCM at a time.
class AyselMic extends AudioWorkletProcessor {
  constructor(){
    super()
    this.samples=new Int16Array(1600)
    this.pos=this.phase=this.sum=this.count=0
  }
  process(inputs){
    const channel=inputs[0]?.[0]
    if(!channel)return true
    for(const sample of channel){
      this.sum+=sample
      this.count++
      this.phase+=16000
      if(this.phase<sampleRate)continue
      this.phase-=sampleRate
      this.samples[this.pos++]=Math.round(32767*Math.max(-1,Math.min(1,this.sum/this.count)))
      this.sum=this.count=0
      if(this.pos===1600){
        this.port.postMessage(this.samples,[this.samples.buffer])
        this.samples=new Int16Array(1600)
        this.pos=0
      }
    }
    return true
  }
}
registerProcessor('aysel-mic',AyselMic)
