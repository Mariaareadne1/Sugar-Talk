/** A cake as a link. The message, the frosting and the loudness of the voice all live in the address. */
export type Cake = { text: string; frosting: number; voice: number[] }

const MAX_VOICE = 96
export const VOICE_HZ = 8

export function pack(c: Cake): string {
  const voice = c.voice.slice(0, MAX_VOICE)
  const bytes = [1, c.frosting, voice.length]
  for (let i = 0; i < voice.length; i += 2) {
    const q = (v = 0) => Math.round(Math.min(1, Math.max(0, v)) * 15)
    bytes.push((q(voice[i]) << 4) | q(voice[i + 1]))
  }
  bytes.push(...new TextEncoder().encode(c.text))
  return 'c-' + btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function unpack(hash: string): Cake | null {
  const m = /^#?c-([\w-]{4,900})$/.exec(hash)
  if (!m) return null
  try {
    const raw = atob(m[1].replace(/-/g, '+').replace(/_/g, '/'))
    const b = Uint8Array.from(raw, (ch) => ch.charCodeAt(0))
    if (b[0] !== 1 || b[2] > MAX_VOICE) return null
    const end = 3 + Math.ceil(b[2] / 2)
    const voice: number[] = []
    for (let i = 0; i < b[2]; i++) {
      const v = b[3 + (i >> 1)]
      voice.push((i % 2 ? v & 15 : v >> 4) / 15)
    }
    const text = new TextDecoder('utf-8', { fatal: true }).decode(b.slice(end))
    return text.trim() ? { text, frosting: b[1], voice } : null
  } catch {
    return null
  }
}
