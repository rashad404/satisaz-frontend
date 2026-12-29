import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs'
import {resolve,join,relative} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'

const source = fileURLToPath(new URL('.',import.meta.url))
const files = ['handoff.mjs','handoffServer.mjs','privacy.mjs','AyselAssistant.jsx','AyselSupport.jsx','AyselRecorder.jsx','AyselPlayback.jsx','speechPreference.mjs','VoiceSignal.jsx','AyselDock.jsx','AyselControls.jsx','Aysel.module.css','speech.mjs']
const assets = ['aysel-mic.js','aysel-portrait-448.webp']

export function install(root, components, check=false) {
  const hashes = {}
  function sync(target, content) {
    if (existsSync(target) && readFileSync(target).equals(content)) return
    if (check) throw Error('Aysel SDK mismatch in '+target+'. Run npm run aysel:sync in the workspace.')
    writeFileSync(target,content)
  }
  for (const file of [...files,...assets]) {
    const dir=join(root,files.includes(file)?components:'public')
    if (!check) mkdirSync(dir,{recursive:true})
    const target=join(dir,file)
    const content=readFileSync(join(source,file))
    hashes[relative(root,target).split('\\').join('/')]=createHash('sha256').update(content).digest('hex')
    sync(target,content)
  }
  sync(join(root,'aysel-sdk.json'),Buffer.from(JSON.stringify(hashes,null,2)+'\n'))
}
if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  for (const [dir,components] of [['sayt/site-frontend','src/app/aysel'],['ureb/frontend','components/aysel']]) {
    install(resolve(source,'../../../..',dir),components,process.argv.includes('--check'))
  }
}
