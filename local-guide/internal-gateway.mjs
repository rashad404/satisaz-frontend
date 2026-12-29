// Separate service for an explicitly configured Sayt host. No widget, live Kai inbox or bot.
import {previewServer,publishedAnswers} from './kai-preview.mjs'
import {createPreviewClient} from '../../../kai/lib/preview-reply.js'
if(process.env.NODE_ENV!=='production'||process.env.AYSEL_GATEWAY_ENABLED!=='1')
  throw Error('Aysel gateway is disabled')
const reviewKey=process.env.AYSEL_GATEWAY_DEEPSEEK_KEY||process.env.DEEPSEEK_API_KEY
const client=createPreviewClient(process.env.AYSEL_GATEWAY_ANTHROPIC_KEY,reviewKey)
if(!reviewKey?.trim())console.warn('Ureb copy review uses Claude because the DeepSeek credential is missing')
if(!client)console.warn('Aysel is awaiting dedicated provider configuration')
previewServer(client,undefined,true,publishedAnswers,null,undefined,process.env.OPENAI_API_KEY).listen(8043,'127.0.0.1')
