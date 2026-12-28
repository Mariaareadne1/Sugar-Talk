/** Speech to text keeps changing its mind. Finds how many words stay the same from the start. */
export function same(before: string[], after: string[]): number {
  const bare = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}']/gu, '')
  let i = 0
  while (i < before.length && i < after.length && bare(before[i]) === bare(after[i])) i++
  return i
}
export const split = (t: string) => t.trim().split(/\s+/).filter(Boolean)

/** A stand-in voice: words and loudness on a clock. */
export const SAMPLE = 'tell her happy birthday from me, and save me a slice of cake'
export function sampleAt(t: number): { text: string; level: number; over: boolean } {
  const words = split(SAMPLE)
  let at = 0.45
  let said = 0, level = 0
  for (const w of words) {
    const long = 0.17 + w.length * 0.034
    if (t >= at && t < at + long) level = (0.5 + 0.5 * Math.abs(Math.sin(at * 5.3))) * Math.sin(((t - at) / long) * Math.PI) ** 0.5
    if (t >= at + long * 0.75) said++
    at += long + (/[,.]$/.test(w) ? 0.42 : 0.05)
  }
  return { text: words.slice(0, said).join(' '), level, over: t > at + 0.9 }
}
