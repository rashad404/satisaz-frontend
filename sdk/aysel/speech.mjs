// 16 kHz signed mono PCM, 100 ms per worklet message. One instance per recording.
export function speechTurn(quietLimit = 13) {
  const chunks = []
  let first = 0, spoken = 0, quiet = 0
  return {
    push(frame) {
      chunks.push(frame)
      let power = 0
      for (const sample of frame) power += sample * sample
      const rms = Math.sqrt(power / frame.length)
      if (rms > 95) {
        if (!spoken) first = chunks.length - 1
        spoken++
        quiet = 0
      } else quiet++
      const limited = chunks.length >= 300
      return { rms, limited, done: limited || (spoken >= 2 && quiet >= quietLimit) }
    },
    frames() {
      if (!spoken || chunks.length < 3) return []
      return chunks.slice(Math.max(0, first - 4), chunks.length - Math.max(0, quiet - 5))
    }
  }
}
