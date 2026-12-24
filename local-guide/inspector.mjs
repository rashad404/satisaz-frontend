import {DatabaseSync} from 'node:sqlite'
import {mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {inspectionDetail} from './inspection-detail.mjs'

const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i
const digest=value=>createHash('sha256').update(value).digest('hex')
const outcomes=new Set(['displayed','background','typing','interaction','hidden','blur','busy','covered','unmount','replaced','dismissed','navigated'])
export function openInspector(file,now=Date.now){
  if(!file){
    const dir=fileURLToPath(new URL('../../backend/storage/app/private/aysel-inspector/',import.meta.url))
    mkdirSync(dir,{mode:0o700,recursive:true})
    file=dir+'turns.sqlite'
  }
  const db=new DatabaseSync(file)
  db.exec('PRAGMA busy_timeout=1000;PRAGMA secure_delete=ON;CREATE TABLE IF NOT EXISTS turns (id TEXT PRIMARY KEY, chat TEXT, at INTEGER, detail TEXT, outcome TEXT, changed INTEGER, flagged INTEGER DEFAULT 0); CREATE INDEX IF NOT EXISTS recent_turns ON turns(at);')
  function prune(){
    db.prepare('DELETE FROM turns WHERE at<?').run(now()-7*86400000)
    db.exec('DELETE FROM turns WHERE rowid IN (SELECT rowid FROM turns ORDER BY at DESC,rowid DESC LIMIT -1 OFFSET 1000)')
  }
  prune()
  return {db,prune,
    record(metrics,chat,entry){
      if(!uuid.test(metrics.requestId)||!uuid.test(chat))return
      const detail=inspectionDetail(metrics,entry)
      db.prepare('INSERT OR IGNORE INTO turns(id,chat,at,detail,outcome) VALUES(?,?,?,?,?)')
        .run(metrics.requestId,digest(chat),now(),JSON.stringify(detail),entry.followUp?'scheduled':'none')
      prune()
    },
    event({requestId,chat,event}){
      if(!uuid.test(chat))return
      if(uuid.test(requestId)&&['rendered','rejected','lookup_invalid','cart_rejected'].includes(event)){
        db.prepare("UPDATE turns SET detail=json_set(detail,'$.metrics.display',?,'$.metrics.displayAt',?) WHERE id=? AND chat=?")
          .run(event,now(),requestId,digest(chat))
        return
      }
      if(uuid.test(requestId)&&['lookup_available','lookup_taken','lookup_unconfirmed'].includes(event)){
        const row=db.prepare('SELECT detail FROM turns WHERE id=? AND chat=?').get(requestId,digest(chat))
        if(!row)return
        const detail=JSON.parse(row.detail)
        const branch=event.slice(7)
        const accepted=detail.metrics.recovery==='corrected'?detail.retry:detail.original
        const variants=detail.selectedLookup||accepted?.lookupReplies
        if(detail.metrics.action!=='lookup'||detail.reply||!variants?.[branch])return
        detail.reply=variants[branch]
        detail.metrics.lookupResult=branch
        db.prepare('UPDATE turns SET detail=? WHERE id=? AND chat=?').run(JSON.stringify(detail),requestId,digest(chat))
        return
      }
      if(event==='forget'){
        db.prepare('DELETE FROM turns WHERE chat=?').run(digest(chat))
        return
      }
      if(!uuid.test(requestId)||!outcomes.has(event))return
      const allowed=event==='dismissed'?['displayed','background']:['scheduled','scheduled']
      db.prepare('UPDATE turns SET outcome=?,changed=? WHERE id=? AND chat=? AND outcome IN (?,?)')
        .run(event,now(),requestId,digest(chat),...allowed)
    }
  }
}
