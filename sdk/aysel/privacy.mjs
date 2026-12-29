// Mask values, never classify the intent of a message by its wording.
export function maskCredentials(value){
  if(typeof value!=='string')return value
  return value
    .replace(/-----BEGIN [^-\n]*PRIVATE KEY-----[\s\S]*?(?:-----END [^-\n]*PRIVATE KEY-----|$)/gi,'[masked]')
    .replace(/\b(?:sk-(?:proj-|ant-)?|gh[pousr]_)[A-Za-z0-9_-]{16,}/g,'[masked]')
    .replace(/((?:password|passcode|şifrə(?:m)?|sifre|parol|пароль|secret|token|api[_ -]?key|cvv|otp|pin|verification code|təsdiq kodu|код входа|код подтверждения)["']?\s*(?:[:=]\s*|is\s+)|\bbearer\s+)(?:"[^"]*"|'[^']*'|[^\s&,;]+)/giu,'$1[masked]')
    .replace(/((?:otp|pin|cvv|verification code|təsdiq kodu|код входа|код подтверждения)\s+)\d{3,8}\b/gi,'$1[masked]')
    .replace(/(https?:\/\/)[^/\s@]+:[^/\s@]+@/gi,'$1[masked]@')
}
