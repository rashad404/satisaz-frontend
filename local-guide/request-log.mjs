import {appendFileSync,constants,mkdirSync,renameSync,statSync} from 'node:fs'
import {homedir} from 'node:os'
import {join} from 'node:path'

const folder=join(homedir(),'.local','state','sayt-aysel')
const file=join(folder,'requests.jsonl')
export function recordRequest(row){
  try{
    mkdirSync(folder,{recursive:true,mode:0o700})
    if(statSync(file,{throwIfNoEntry:false})?.size>=2*1024*1024)renameSync(file,file+'.1')
    appendFileSync(file,JSON.stringify(row)+'\n',{
      mode:0o600,flag:constants.O_WRONLY|constants.O_APPEND|constants.O_CREAT|constants.O_NOFOLLOW
    })
  }catch{
    console.warn('Aysel request log unavailable',row.requestId,row.stage,row.reason)
  }
}
