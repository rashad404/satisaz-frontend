// Mutually exclusive with the standard Satis 8013 preview. No production configuration.
import {proposeGuide} from './copilot.mjs'
import {cleanTurn,hostname} from '../../../sayt/site-frontend/src/lib/aysel-actions.mjs'
import {readFile} from 'node:fs/promises'
import {createServer} from 'node:http'
import {randomUUID} from 'node:crypto'
import {inspectionDetail} from './inspection-detail.mjs'
import {recordRequest} from './request-log.mjs'
import {speechQueue,synthesize,spokenReply} from './speech.mjs'
import {publicKnowledge} from './public-catalogue.mjs'
import {readAudio,transcribe} from './transcription.mjs'
import {pathToFileURL} from 'node:url'
import {localGateway} from './local-host.mjs'
import {createPreviewClient,previewReply} from '../../../kai/lib/preview-reply.js'

// Only compare a standalone name against verified slots. Never trigger a search here.
export function matchedSite(question,names){
  if(typeof question!=='string'||!names)return null
  const text=question.trim().replace(/\s*\.\s*/g,'.')
  const name=hostname(text.replace(/^([a-z0-9-]+)\s+az\.?$/i,'$1.az'))
  if(!name)return null
  const key=Object.keys(names).find(k=>/^site\d+$/.test(k)&&hostname(names[k])===name)
  return key?'['+key+']':null
}

const summaryFile=process.env.AYSEL_CONVERSION_FILE||(
  process.env.STATE_DIRECTORY ? process.env.STATE_DIRECTORY+'/conversion-summary.json' :
  new URL('../../backend/storage/app/private/sales/conversion-summary.json',import.meta.url))
let cachedSummary
async function conversionSummary(){
  if(cachedSummary?.until>Date.now())return cachedSummary.value
  let value=null
  try{
    const raw=await readFile(summaryFile,'utf8')
    if(raw.length<=8192)value=JSON.parse(raw)
  }catch(error){
    if(error.code!=='ENOENT')console.warn('Conversion summary unavailable')
  }
  cachedSummary={value,until:Date.now()+60000}
  return value
}

export async function publishedAnswers(internal){
  if(internal&&process.env.AYSEL_REVIEW_ENABLED!=='1')return []
  const widget=internal?'https://api.satis.az/api/widget/sayt-aysel-review':'http://127.0.0.1:8023/api/widget/sayt-guide-local'
  const response=await fetch(widget+'/guide-answers',{redirect:'error',credentials:'omit',signal:AbortSignal.timeout(900)})
  if(!response.ok)throw Error('Public FAQ unavailable')
  const {data}=await response.json()
  return Array.isArray(data)?data:[]
}
async function accountFacts(internal,ticket,requestId){
  if(typeof ticket!=='string'||!/^[a-f0-9]{64}$/.test(ticket))throw Error('Invalid context')
  const api=internal?'https://api.websiteca.com':'http://127.0.0.1:8001'
  const res=await fetch(api+'/api/aysel/context',{method:'POST',redirect:'error',credentials:'omit',
    cache:'no-store',signal:AbortSignal.timeout(4000),headers:{'Content-Type':'application/json',Accept:'application/json'},
    body:JSON.stringify({ticket,requestId})})
  if(!res.ok)throw Error('Context unavailable')
  const json=await res.json()
  const facts=json.body??json.data
  if(facts?.verified!==true)throw Error('Context unavailable')
  return facts
}
export function previewServer(client=null,record=recordRequest,internal=false,readFacts=null,inspector=null,resolve=accountFacts,voiceKey=null,speak=synthesize,recognize=transcribe,localHostValue=process.env.SAYTAZ_HOST){
  const gateway=localGateway(localHostValue)
  const origins=internal?['https://sayt.az']:[gateway.origin]
  const hosts=internal?['127.0.0.1:8043']:gateway.hosts
  let active=0
  const budget=[]
  const voices=speechQueue()
  const purge=setInterval(voices.prune,60000)
  purge.unref()
  let speaking=0
  let transcribing=0
  const recordings=[]
  const server=createServer(async (req,res)=>{
    const start=Date.now()
    const supplied=req.headers['x-request-id']
    const requestId=typeof supplied==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(supplied)?supplied:randomUUID()
    const trace={stage:'adapter'}
    let chat
    const capture=internal&&req.url==='/api/aysel/draft'&&req.headers['x-aysel-inspect']==='1'
    const inspection=inspector||capture?{}:null
    let logging=false
    const end=(code,value={},failure)=>{
      if(logging){
        const {failure:detail,...metrics}=trace
        const row={at:new Date(start).toISOString(),requestId,...metrics,http:code,ms:Date.now()-start,
          status:value.status||'error',reason:detail||failure||value.reason||null}
        record(row)
        if(capture){
          const detail=inspectionDetail(row,{...inspection,reply:value.reply,followUp:value.followUp})
          delete detail.prompt
          value={...value,inspection:Buffer.byteLength(JSON.stringify(detail))<100000?detail:{metrics:{...row,detailOmitted:'size'}}}
        }
        if(inspector&&chat){
          try{inspector.record(row,chat,{...inspection,selectedLookup:value.lookupReplies,reply:value.reply,followUp:value.followUp})}
          catch{console.warn('Inspector write failed',requestId)}
        }
        res.setHeader('X-Request-ID',requestId)
      }
      res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'})
      res.end(JSON.stringify(value))
    }
    const editor=internal&&req.headers.origin==='https://ureb.com'&&req.method==='POST'&&
      ['/api/aysel/transcribe','/api/aysel/editor-speech','/api/aysel/editor'].includes(req.url)
    if(!hosts.includes(req.headers.host)||(!editor&&!origins.includes(req.headers.origin)))return end(403)
    res.setHeader('Access-Control-Allow-Origin',req.headers.origin)
    res.setHeader('Vary','Origin')
    res.setHeader('Access-Control-Allow-Headers','Content-Type, X-Request-ID')
    res.setHeader('Access-Control-Allow-Methods','POST, GET, OPTIONS')
    if(req.method==='OPTIONS')return end(204)
    if(req.url==='/api/aysel/status'&&req.method==='GET')return end(200,{enabled:!!client,voice:!!voiceKey,provider:'anthropic',workspace:'sayt-az'})
    if(editor&&req.url==='/api/aysel/editor'){
      const token=process.env.UREB_AYSEL_TOKEN
      if(!token||req.headers.authorization!=='Bearer '+token)return end(403)
      if(!client)return end(503)
      if(req.headers['x-aysel-check']==='ready')return end(200,{ready:true})
      if(req.headers['content-type']!=='application/json')return end(415)
      let data
      try{
        const parts=[]
        let size=0
        for await(const chunk of req){size+=chunk.length;if(size>131072)return end(413);parts.push(chunk)}
        data=JSON.parse(Buffer.concat(parts).toString())
      }catch{return end(400)}
      if(typeof data?.caller!=='string'||!/^[a-f0-9]{64}$/.test(data.caller))return end(422)
      logging=true
      trace.stage='editor_input'
      const caller='ureb:'+data.caller
      const now=Date.now()
      while(budget.length&&budget[0].at<=now-60000)budget.shift()
      if(active>=6||budget.length>=20||budget.filter(entry=>entry.caller===caller).length>=10)return end(429)
      active++;budget.push({at:now,caller})
      try{
        const proposal=await previewReply(data,client,trace,[],null,null,{},null,false,'ureb')
        return end(200,{...proposal,requestId,status:'ready'})
      }catch{
        // Return only diagnostic codes to the internal caller. Never forward provider errors or draft content.
        return end(503,{requestId,stage:trace.stage,reason:trace.failure,failedBatch:trace.failedBatch,
          batchStage:trace.batchStage,providerStatus:trace.providerStatus},'editor_unavailable')
      }finally{active--}
    }
    if(req.url==='/api/aysel/transcribe'&&req.method==='POST'){
      logging=true
      trace.stage='transcription'
      if(!voiceKey)return end(503,{},'missing_key')
      if(req.headers['content-type']!=='application/octet-stream')return end(415,{},'format')
      while(recordings.length&&recordings[0]<Date.now()-60000)recordings.shift()
      if(transcribing>=6||recordings.length>=30)return end(429,{},'limit')
      const abort=new AbortController()
      res.once('close',()=>abort.abort())
      transcribing++
      try{
        const audio=await readAudio(req)
        if(recordings.length>=30)return end(429,{},'limit')
        recordings.push(Date.now())
        const text=await recognize(audio,voiceKey,AbortSignal.any([abort.signal,AbortSignal.timeout(20000)]))
        return end(200,{status:'ready',text})
      }catch(error){
        if(error instanceof RangeError)return end(422,{},'audio')
        trace.providerStatus=error.status
        return end(503,{},error.code&&/^[a-z_]{2,48}$/.test(error.code)?error.code:'transcription_failed')
      }finally{transcribing--}
    }
    if(editor&&req.url==='/api/aysel/editor-speech'){
      if(!voiceKey)return end(503)
      if(req.headers['content-type']!=='application/json')return end(415)
      let data
      try{
        let raw=''
        for await(const chunk of req){raw+=chunk;if(raw.length>2048)return end(413)}
        data=JSON.parse(raw)
      }catch{return end(400)}
      if(!['az','en','ru'].includes(data?.language)||typeof data.text!=='string'||!data.text.trim()||data.text.length>400)return end(422)
      if(speaking>=6)return end(429)
      const abort=new AbortController()
      res.once('close',()=>abort.abort())
      speaking++
      try{
        const {bytes,type}=await spokenReply({language:data.language,text:data.text},voiceKey,abort.signal,speak)
        res.writeHead(200,{'Content-Type':type,'Cache-Control':'private, no-store','Content-Length':bytes.length})
        res.end(bytes)
      }catch{return end(503)}finally{speaking--}
      return
    }
    if(req.url==='/api/aysel/speech'&&req.method==='POST'){
      if(!voiceKey)return end(503)
      if(speaking>=6)return end(429)
      if(req.headers['content-type']!=='application/json')return end(415)
      let data
      try{
        let raw=''
        for await(const chunk of req){raw+=chunk;if(raw.length>128)return end(413)}
        data=JSON.parse(raw)
      }catch{return end(400)}
      if(speaking>=6)return end(429)
      const item=voices.take(data?.id,data?.result)
      if(!item)return end(404)
      const abort=new AbortController()
      res.once('close',()=>abort.abort())
      speaking++
      try{
        const {bytes,type}=await spokenReply(item,voiceKey,abort.signal,speak)
        res.writeHead(200,{'Content-Type':type,'Cache-Control':'private, no-store','Content-Length':bytes.length})
        res.end(bytes)
      }catch{if(!res.destroyed)return end(503)}
      finally{speaking--}
      return
    }
    if(inspector&&req.url==='/api/aysel/outcome'&&req.method==='POST'&&req.headers['content-type']==='application/json'){
      try{
        let raw=''
        for await(const chunk of req){raw+=chunk;if(raw.length>512)return end(413)}
        inspector.event(JSON.parse(raw))
        return end(204)
      }catch{return end(400)}
    }
    if(req.url!=='/api/aysel/draft'||req.method!=='POST')return end(404)
    logging=true
    if(!client)return internal?end(503,{status:'unavailable'},'missing_client'):end(200,{status:'unconfigured'},'missing_client')
    if(req.headers['content-type']!=='application/json')return end(415,{},'content_type')
    try{
      let text=''
      req.setEncoding('utf8')
      for await (const chunk of req){text+=chunk;if(text.length>262144)return end(413,{},'body_size')}
      const data=JSON.parse(text)
      cleanTurn(data)
      const copilot=req.headers['x-aysel-recheck']==='copilot'
      const recheck=copilot||req.headers['x-aysel-recheck']==='1'
      if(data?.staffGuidance!==undefined){
        if(!recheck||copilot||capture||typeof data.staffGuidance!=='string'||[...data.staffGuidance].length>1200)
          return end(400,{},'request_shape')
      }
      const prices=data?.speechPrices
      if(data&&typeof data==='object')delete data.speechPrices
      if(capture)inspection.question=data?.question
      if(inspector&&typeof data?.chat==='string'){
        chat=data.chat
        inspection.question=data.question
        delete data.chat
      }
      if(!data||data.workspace!=='sayt-az'||Object.keys(data).some(key=>!['workspace','language','question','context','view','step','selection','offers','visibleTargets','cycle','ticket','toolState','staffGuidance'].includes(key)))return end(400,{},'request_shape')
      const now=Date.now()
      while(budget.length&&budget[0].at<=now-60000)budget.shift()
      const id=req.headers['x-aysel-caller']
      const caller=typeof id==='string'&&/^[a-f0-9]{64}$/.test(id)?id:'direct'
      if(recheck&&(active>=4||budget.length>=15))return end(429,{},'staff_busy')
      if(active>=6||budget.length>=20)return end(429,{},active>=6?'concurrent_limit':'minute_limit')
      if(budget.filter(entry=>entry.caller===caller).length>=10)return end(429,{},'user_limit')
      active++;budget.push({at:now,caller})
      try{
        const learning=conversionSummary()
        const sources=readFacts?Promise.all([readFacts(internal).catch(()=>{trace.faqUnavailable=true;return []}),
          publicKnowledge(internal,data.language).catch(()=>({}))]):Promise.resolve([[],{}])
        let account=null,domainNames=null
        if(Object.hasOwn(data,'ticket')){
          trace.stage='account'
          try{
            const {domainNames:names,...facts}=await resolve(internal,data.ticket,requestId)
            account=facts
            if(facts.verified===true){
              domainNames=names
              const site=matchedSite(data.question,names)
              if(site)account.mentionedSites=[site]
            }
          }
          catch{trace.accountUnavailable=true}
          delete data.ticket
        }
        const [published,knowledge]=await sources
        if(copilot){
          const suggestion=await proposeGuide(data,client,account,knowledge.catalogue,trace)
          return end(200,suggestion,'staff_preview')
        }
        const response=await previewReply(data,client,trace,[...published,...(knowledge.entries||[])],inspection,account,knowledge.catalogue,await learning,recheck)
        if(recheck){
          trace.staffPreview=true
          if(trace.accountUnavailable)response.disposition='human'
          if(trace.recovery==='help_offered')return end(503,{status:'unavailable'},'review_unavailable')
        }
        // Resolve once, before the inbox, speech and browser receive the answer.
        if(domainNames&&response.status==='ready'&&typeof response.reply==='string'){
          response.reply=response.reply.replace(/\[(site\d+)\]/g,(ref,key)=>
            Object.hasOwn(domainNames,key)&&hostname(domainNames[key])||ref)
        }
        if(!recheck&&voiceKey&&response.status==='ready'){
          const spokenLanguage=response.language||data.language
          response.speech=response.view==='lookup'?voices.lookup(spokenLanguage,response.lookupReplies):
            voices.issue(response.reply,spokenLanguage,prices,response.addressName,account)
          response.followUpSpeech=voices.issue(response.followUp?.text,spokenLanguage,prices)
        }
        return end(200,response)
      }
      finally{active--}
    }catch(error){return error instanceof SyntaxError?end(400,{},'invalid_json'):end(500,{},'adapter_error')}
  })
  server.on('close',()=>clearInterval(purge))
  return server
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const client=createPreviewClient(process.env.AYSEL_TEST_ANTHROPIC_API_KEY)
  if(process.argv.includes('--check')){
    if(!client)process.exit(1)
    const probe={messages:{create:async body=>{
      try{
        const res=await client.messages.create(body)
        const types=res.content.map(block=>block.type).filter(t=>['thinking','text','redacted_thinking','tool_use'].includes(t))
        console.log('Claude response',res.stop_reason,'blocks',types,'output count',res.usage?.output_tokens)
        return res
      }catch(error){
        console.log('Claude API error',Number(error.status)||'no HTTP response')
        throw Error('Preview check failed')
      }
    }}}
    const {catalogue}=await publicKnowledge(false,'az')
    const result=await previewReply({language:'az',question:'İki sayt üçün hansı hostinq paketini məsləhət görürsünüz?'},probe,{},[],null,null,catalogue)
    console.log('Draft status:',result.status,result.view||'',result.plan||'',result.reason||'')
    // Exercise the real reviewer with a deliberately false claim, without any customer data.
    const invalid={...client,messages:{create:body=>body.output_config.format.schema.properties.reply?
      {stop_reason:'end_turn',content:[{type:'text',text:JSON.stringify({view:'stay',plan:'none',reply:'Bütün hostinq paketlərində limitsiz disk sahəsi var və saytınızın fasiləsiz işləməsinə zəmanət veririk.'})}]}:
      client.messages.create(body)}}
    const trace={}
    const checked=await previewReply({language:'az',question:'Hostinqdə disk sahəsi nə qədərdir?'},invalid,trace)
    console.log('Unsupported claim:',checked.status,trace.reviewCodes)
    process.exit(result.status==='ready'&&checked.status==='blocked'&&trace.reviewCodes?.includes('unsupported_product_claim')?0:1)
  }
  const {openInspector}=await import('./inspector.mjs')
  // Same development client as Sayt. Ureb's server authenticates over loopback.
  if(process.env.APP_ENV==='local'&&process.env.SAYT_LOCAL_EDITOR==='1'&&process.env.UREB_AYSEL_TOKEN){
    previewServer(client,undefined,true,publishedAnswers,null,undefined,process.env.OPENAI_API_KEY).listen(8043,'127.0.0.1')
  }
  const inspector=openInspector()
  setInterval(()=>inspector.prune(),3600000).unref()
  const server=previewServer(client,recordRequest,false,publishedAnswers,inspector,undefined,process.env.OPENAI_API_KEY)
  server.on('error',e=>{console.error('Preview not started:',e.code);process.exitCode=1})
  server.listen(8013,'127.0.0.1',()=>{
    console.log('Local Satis draft adapter on 127.0.0.1:8013. Anthropic:',client?'configured':'unconfigured')
  })
}
