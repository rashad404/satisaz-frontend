// Gateway addresses derived from SAYTAZ_HOST. The validator is shared with the Next components
// (components/chat/localOrigins.mjs). The gateway always listens on 127.0.0.1; a remote browser
// reaches it through a tailnet forward, so the Host header may carry the configured address.
import {localHost} from '../components/chat/localOrigins.mjs'
export {localHost}

export function localGateway(value=process.env.SAYTAZ_HOST){
  const host=localHost(value)
  return {
    host,
    origin:`http://${host}:3001`,
    // 3189 is the second Sayt copy Codex runs on this Mac.
    origins:[`http://${host}:3001`,`http://${host}:3189`],
    hosts:[...new Set(['127.0.0.1:8013',`${host}:8013`])],
  }
}
