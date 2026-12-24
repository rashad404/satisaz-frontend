// Explicit operator check only. Reads a greeting fixture from stdin and writes a WAV to stdout.
import {readFileSync} from 'node:fs'
import {speechQueue,synthesize} from './speech.mjs'
if(process.stdout.isTTY||!process.env.OPENAI_API_KEY)process.exit(1)
const {reply,addressName}=JSON.parse(readFileSync(0,'utf8'))
const queue=speechQueue()
const item=queue.take(queue.issue(reply,'az',[],addressName))
if(!item)process.exit(2)
process.stdout.write(await synthesize(item,process.env.OPENAI_API_KEY,new AbortController().signal))
