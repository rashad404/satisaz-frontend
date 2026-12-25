// Local development origin of Sayt. NEXT_PUBLIC_LOCAL_HOST (browser code) or SAYTAZ_HOST (gateway)
// is the address a browser uses to reach the local stack. Only a dotted IPv4 address is accepted;
// anything else means 127.0.0.1. Services always bind loopback. Production never reads this.
const IPV4=/^(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)$/

export function localHost(value){
  return typeof value==='string'&&IPV4.test(value)?value:'127.0.0.1'
}

export function localSaytOrigin(value){
  return `http://${localHost(value)}:3001`
}

// The literal property access lets Next inline the value into browser code.
export const developmentSaytOrigin=localSaytOrigin(process.env.NEXT_PUBLIC_LOCAL_HOST)
