import { ROD_LEN, ROD_R, TEXT_R } from './dims'

type P = [number, number]
type Glyph = { w: number; s: P[][] }

/** Elliptical arc in degrees, counter-clockwise when `to` is larger. y points up. */
function arc(cx: number, cy: number, rx: number, ry: number, from: number, to: number): P[] {
  const n = Math.max(4, Math.ceil(Math.abs(to - from) / 9))
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = ((from + ((to - from) * i) / n) * Math.PI) / 180
    return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)] as P
  })
}
const g = (w: number, ...s: P[][]): Glyph => ({ w, s })

/**
 * A single-line alphabet drawn for sprinkles. Ordinary fonts are outlines, and
 * sprinkles need to lie along the middle of each stroke. Cap height is 1.
 */
const SIX: P[][] = [[...arc(0.66, 0.3, 0.64, 0.7, 112, 180), ...arc(0.31, 0.3, 0.29, 0.3, 175, -180)]]
const GLYPHS: Record<string, Glyph> = {
  A: g(0.8, [[0, 0], [0.4, 1], [0.8, 0]], [[0.15, 0.33], [0.65, 0.33]]),
  B: g(0.64, [[0, 0], [0, 1], [0.33, 1], ...arc(0.33, 0.765, 0.24, 0.235, 90, -90), [0, 0.53]], [[0.33, 0.53], ...arc(0.35, 0.265, 0.29, 0.265, 90, -90), [0, 0]]),
  C: g(0.76, arc(0.45, 0.5, 0.45, 0.5, 47, 313)),
  D: g(0.74, [[0, 0], [0, 1], [0.24, 1], ...arc(0.24, 0.5, 0.5, 0.5, 90, -90), [0, 0]]),
  E: g(0.55, [[0.55, 1], [0, 1], [0, 0], [0.55, 0]], [[0, 0.52], [0.46, 0.52]]),
  F: g(0.53, [[0.53, 1], [0, 1], [0, 0]], [[0, 0.5], [0.44, 0.5]]),
  G: g(0.84, [...arc(0.45, 0.5, 0.45, 0.5, 47, 330), [0.84, 0.46], [0.5, 0.46]]),
  H: g(0.7, [[0, 0], [0, 1]], [[0.7, 0], [0.7, 1]], [[0, 0.52], [0.7, 0.52]]),
  I: g(0.02, [[0.01, 0], [0.01, 1]]),
  J: g(0.47, [[0.47, 1], [0.47, 0.26], ...arc(0.235, 0.26, 0.235, 0.26, 0, -165)]),
  K: g(0.62, [[0, 0], [0, 1]], [[0.58, 1], [0, 0.4]], [[0.2, 0.6], [0.62, 0]]),
  L: g(0.52, [[0, 1], [0, 0], [0.52, 0]]),
  M: g(0.88, [[0, 0], [0, 1], [0.44, 0.34], [0.88, 1], [0.88, 0]]),
  N: g(0.72, [[0, 0], [0, 1], [0.72, 0], [0.72, 1]]),
  O: g(0.92, arc(0.46, 0.5, 0.46, 0.5, 90, 450)),
  P: g(0.6, [[0, 0], [0, 1], [0.32, 1], ...arc(0.32, 0.73, 0.28, 0.27, 90, -90), [0, 0.46]]),
  Q: g(0.92, arc(0.46, 0.5, 0.46, 0.5, 90, 450), [[0.58, 0.26], [0.9, -0.06]]),
  R: g(0.63, [[0, 0], [0, 1], [0.32, 1], ...arc(0.32, 0.74, 0.27, 0.26, 90, -90), [0, 0.48]], [[0.32, 0.48], [0.63, 0]]),
  S: g(0.6, [...arc(0.3, 0.76, 0.26, 0.24, 35, 265), ...arc(0.3, 0.26, 0.29, 0.26, 85, -148)]),
  T: g(0.7, [[0, 1], [0.7, 1]], [[0.35, 1], [0.35, 0]]),
  U: g(0.68, [[0, 1], [0, 0.33], ...arc(0.34, 0.33, 0.34, 0.33, 180, 360), [0.68, 1]]),
  V: g(0.76, [[0, 1], [0.38, 0], [0.76, 1]]),
  W: g(1.08, [[0, 1], [0.27, 0], [0.54, 0.86], [0.81, 0], [1.08, 1]]),
  X: g(0.68, [[0, 1], [0.68, 0]], [[0.68, 1], [0, 0]]),
  Y: g(0.7, [[0, 1], [0.35, 0.47], [0.7, 1]], [[0.35, 0.47], [0.35, 0]]),
  Z: g(0.62, [[0, 1], [0.62, 1], [0, 0], [0.62, 0]]),
  '0': g(0.66, arc(0.33, 0.5, 0.33, 0.5, 90, 450)),
  '1': g(0.24, [[0, 0.8], [0.24, 1], [0.24, 0]]),
  '2': g(0.58, [...arc(0.29, 0.71, 0.28, 0.29, 165, -35), [0, 0], [0.58, 0]]),
  '3': g(0.58, arc(0.28, 0.765, 0.25, 0.235, 145, -90), arc(0.28, 0.265, 0.29, 0.265, 90, -145)),
  '4': g(0.64, [[0.47, 0], [0.47, 1], [0, 0.29], [0.64, 0.29]]),
  '5': g(0.58, [[0.52, 1], [0.09, 1], [0.05, 0.54], ...arc(0.28, 0.32, 0.3, 0.32, 125, -145)]),
  '6': g(0.6, ...SIX),
  '7': g(0.56, [[0, 1], [0.56, 1], [0.17, 0]]),
  '8': g(0.58, arc(0.29, 0.77, 0.235, 0.23, -90, 270), arc(0.29, 0.27, 0.29, 0.27, 90, 450)),
  '9': g(0.6, ...SIX.map((s) => s.map(([x, y]) => [0.6 - x, 1 - y] as P))),
  '!': g(0.02, [[0.01, 1], [0.01, 0.34]], [[0.01, 0.04], [0.01, 0]]),
  '?': g(0.54, [...arc(0.27, 0.74, 0.26, 0.26, 165, -60), [0.27, 0.4], [0.27, 0.3]], [[0.27, 0.04], [0.27, 0]]),
  '.': g(0.02, [[0.01, 0.04], [0.01, 0]]),
  ',': g(0.08, [[0.08, 0.08], [0.0, -0.12]]),
  "'": g(0.02, [[0.01, 1.02], [0.01, 0.8]]),
  '-': g(0.34, [[0, 0.46], [0.34, 0.46]]),
  '+': g(0.5, [[0, 0.46], [0.5, 0.46]], [[0.25, 0.21], [0.25, 0.71]]),
  ':': g(0.02, [[0.01, 0.62], [0.01, 0.58]], [[0.01, 0.1], [0.01, 0.06]]),
  '&': g(0.74, [[0.74, 0], [0.17, 0.65], ...arc(0.32, 0.79, 0.19, 0.21, 205, -45), ...arc(0.28, 0.25, 0.27, 0.25, 125, 330), [0.72, 0.45]]),
  '♥': g(0.92, [[0.46, 0.02], [0.08, 0.47], ...arc(0.24, 0.7, 0.23, 0.25, 205, 15), [0.46, 0.74], ...arc(0.68, 0.7, 0.23, 0.25, 165, -25), [0.84, 0.47], [0.46, 0.02]]),
}

/** Keeps what can be written on a cake and drops the rest. */
export function tidy(text: string): string {
  return text
    .replace(/[\u2764\u2665\u{1F493}-\u{1F49F}]\uFE0F?/gu, '♥')
    .replace(/[‘’`´]/g, "'")
    .replace(/[–—]/g, '-')
    .replace(/…/g, '...')
    .normalize('NFC')
    .toLocaleUpperCase()
    .replace(/[^\p{L}\p{M}\p{N}\s.,!?'\-+:&♥]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
}

const traced = new Map<string, Glyph>()
/** Letters outside the alphabet above (é, ñ, Ж, 愛) are drawn once and thinned to a line. */
function glyph(ch: string): Glyph {
  const known = GLYPHS[ch] ?? traced.get(ch)
  if (known) return known
  const made = typeof document === 'undefined' ? g(0.6, [[0, 0], [0.6, 0], [0.6, 1], [0, 1], [0, 0]]) : trace(ch)
  traced.set(ch, made)
  return made
}

function trace(ch: string): Glyph {
  const S = 112, base = 84, cap = 56
  const c = document.createElement('canvas')
  c.width = c.height = S
  const x = c.getContext('2d', { willReadFrequently: true })!
  x.font = `500 ${cap / 0.72}px "Figtree Variable", system-ui, sans-serif`
  x.fillText(ch, 16, base)
  const src = x.getImageData(0, 0, S, S).data
  const on = new Uint8Array(S * S)
  for (let i = 0; i < on.length; i++) on[i] = src[i * 4 + 3] > 110 ? 1 : 0
  for (let k = 0; k < S; k++) on[k] = on[(S - 1) * S + k] = on[k * S] = on[k * S + S - 1] = 0
  // Zhang-Suen thinning
  const around = [-S, -S + 1, 1, S + 1, S, S - 1, -1, -S - 1]
  for (let changed = true; changed; ) {
    changed = false
    for (const pass of [0, 1]) {
      const drop: number[] = []
      for (let i = S; i < S * (S - 1); i++) {
        if (!on[i]) continue
        const n = around.map((o) => on[i + o])
        const sum = n.reduce((a, b) => a + b, 0)
        if (sum < 2 || sum > 6) continue
        let turns = 0
        for (let k = 0; k < 8; k++) if (!n[k] && n[(k + 1) % 8]) turns++
        if (turns !== 1) continue
        const [a, b] = pass ? [n[0] * n[2] * n[6], n[0] * n[4] * n[6]] : [n[0] * n[2] * n[4], n[2] * n[4] * n[6]]
        if (!a && !b) drop.push(i)
      }
      for (const i of drop) on[i] = 0
      if (drop.length) changed = true
    }
  }
  // Follow the lines that are left, ends first
  const left = new Set<number>()
  on.forEach((v, i) => v && left.add(i))
  const next = (i: number) => [0, 2, 4, 6, 1, 3, 5, 7].map((k) => i + around[k]).filter((j) => left.has(j))
  const lines: P[][] = []
  while (left.size) {
    const all = [...left]
    let i: number | undefined = all.find((j) => next(j).length === 1) ?? all[0]
    const line: P[] = []
    while (i !== undefined) {
      left.delete(i)
      line.push([(i % S) - 16, base - Math.floor(i / S)])
      i = next(i)[0]
    }
    if (line.length > 3 || !lines.length) {
      const soft = line.map((_, k): P => {
        const part = line.slice(Math.max(0, k - 2), k + 3)
        return [part.reduce((a, p) => a + p[0], 0) / part.length / cap, part.reduce((a, p) => a + p[1], 0) / part.length / cap]
      })
      lines.push(soft)
    }
  }
  if (!lines.length) return g(0.1)
  const xs = lines.flat().map((p) => p[0])
  const lo = Math.min(...xs), hi = Math.max(...xs)
  return { w: hi - lo, s: lines.map((l) => l.map(([a, b]) => [a - lo, b] as P)) }
}

const GAP = 0.25 // between letters, in cap heights
const SPACE = 0.55
const LEAD = 1.36

/** `sq` narrows the letters, for long words like congratulations. */
const gapAt = (sq: number) => GAP * Math.max(0.8, sq)
const spaceAt = (sq: number) => SPACE * sq + gapAt(sq)
const wordWidth = (w: string, sq: number) => [...w].reduce((sum, ch, i) => sum + glyph(ch).w * sq + (i ? gapAt(sq) : 0), 0)

/** Breaks words into exactly the given rows of a circle at cap height `s`, or returns null. */
function wrap(words: string[], widths: number[], s: number, sq: number, rows: number, shift: number): string[] | null {
  const lines: string[] = []
  let w = 0
  for (let r = 0; r < rows; r++) {
    const y = Math.abs(r - (rows - 1) / 2 + shift) * LEAD * s + s / 2
    if (y >= TEXT_R) return null
    const room = 2 * Math.sqrt(TEXT_R * TEXT_R - y * y)
    const line: string[] = []
    let used = 0
    while (w < words.length) {
      const add = (widths[w] + (line.length ? spaceAt(sq) : 0)) * s
      if (used + add > room) break
      used += add
      line.push(words[w++])
    }
    if (!line.length) return null
    lines.push(line.join(' '))
  }
  return w === words.length ? lines : null
}

const MIN_CAP = 0.15
const GOOD_CAP = 0.2
const MAX_CAP = 0.56

export type Layout = { cap: number; squeeze: number; shift: number; lines: string[] }

/** The largest lettering that fits, or null when the cake is full. */
export function layout(text: string): Layout | null {
  const words = tidy(text).split(' ').filter(Boolean)
  if (!words.length) return null
  let best = null as Layout | null
  for (const squeeze of [1, 0.84, 0.7, 0.6]) {
    const widths = words.map((w) => wordWidth(w, squeeze))
    // Moving the block up or down a little gives a long first or last line more room.
    for (let rows = 1; rows <= Math.min(6, words.length); rows++) for (const shift of rows > 1 ? [0, 0.2, -0.2, 0.45, -0.45] : [0]) {
      // Some sizes fail and smaller ones work, so scan from big to small.
      for (let s = MAX_CAP; s >= (best ? best.cap * (shift ? 1.05 : 1) + 1e-4 : MIN_CAP); s -= 0.006) {
        const lines = wrap(words, widths, s, squeeze, rows, shift)
        if (!lines) continue
        best = { cap: s, squeeze, shift, lines }
        break
      }
    }
    if (best && best.cap >= GOOD_CAP) break
  }
  return best
}

/** As many whole words as fit, for something that is too long. */
export function fit(text: string): string {
  let words = tidy(text).split(' ').filter(Boolean)
  while (words.length > 1 && !layout(words.join(' '))) words = words.slice(0, -1)
  if (words.length === 1 && !layout(words[0])) {
    let one = [...words[0]]
    while (one.length > 1 && !layout(one.join(''))) one = one.slice(0, -1)
    return one.join('')
  }
  return words.join(' ')
}

export type Target = { x: number; z: number; a: number; order: number; letter: number }

/** Where every sprinkle has to end up. `a` is the angle it lies at; `order` runs 0 to 1 in reading order. */
export function targets(text: string, rand: () => number): Target[] {
  const plan = layout(text)
  if (!plan) return []
  const { cap, lines, squeeze, shift } = plan
  const lanes = Math.min(3, Math.max(1, Math.round((cap * 0.125) / (ROD_R * 2.25))))
  const out: Target[] = []
  let letter = -1
  lines.forEach((line, row) => {
    const width = line.split(' ').reduce((sum, w, i) => sum + wordWidth(w, squeeze) + (i ? spaceAt(squeeze) : 0), 0) * cap
    const zBase = (row - (lines.length - 1) / 2 + shift) * LEAD * cap + cap / 2
    let pen = -width / 2
    for (const word of line.split(' ')) {
      for (const ch of word) {
        const gl = glyph(ch)
        letter++
        for (const stroke of gl.s) {
          for (const run of splitCorners(stroke.map(([x, y]): P => [pen + x * cap * squeeze, zBase - y * cap]))) lay(run, lanes, rand, (x, z, a) => {
            const order = (row + (x + TEXT_R) / (2 * TEXT_R)) / lines.length
            // No room here? Nudge it along its stroke before giving up on it.
            for (const n of [0, 0.7, -0.7, 1.4, -1.4, 2, -2]) {
              const nx = x + Math.cos(a) * n * ROD_R, nz = z + Math.sin(a) * n * ROD_R
              if (!clear(out, nx, nz, a)) continue
              out.push({ x: nx, z: nz, a, order, letter })
              break
            }
          })
        }
        pen += (gl.w * squeeze + gapAt(squeeze)) * cap
      }
      pen += SPACE * squeeze * cap
    }
  })
  return out
}

function splitCorners(line: P[]): P[][] {
  const runs: P[][] = []
  let run: P[] = [line[0]]
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = line[i - 1], [bx, by] = line[i]
    if (Math.hypot(bx - ax, by - ay) < 1e-5) continue
    run.push(line[i])
    const c = line[i + 1]
    if (!c) break
    let turn = Math.abs(Math.atan2(c[1] - by, c[0] - bx) - Math.atan2(by - ay, bx - ax))
    if (turn > Math.PI) turn = 2 * Math.PI - turn
    if (turn > 0.6) { runs.push(run); run = [line[i]] }
  }
  if (run.length > 1) runs.push(run)
  return runs
}

function lay(run: P[], lanes: number, rand: () => number, put: (x: number, z: number, a: number) => void) {
  const at: number[] = [0]
  for (let i = 1; i < run.length; i++) at.push(at[i - 1] + Math.hypot(run[i][0] - run[i - 1][0], run[i][1] - run[i - 1][1]))
  const whole = at[at.length - 1]
  // Stop just short of each end, so the next stroke has room to meet it.
  const inset = whole > ROD_LEN * 1.4 ? ROD_R * 0.9 : 0
  const len = whole - inset * 2
  const point = (d: number): P => {
    d = Math.min(whole, Math.max(0, d + inset))
    let i = 1
    while (i < at.length - 1 && at[i] < d) i++
    const t = (d - at[i - 1]) / (at[i] - at[i - 1] || 1)
    return [run[i - 1][0] + (run[i][0] - run[i - 1][0]) * t, run[i - 1][1] + (run[i][1] - run[i - 1][1]) * t]
  }
  const n = Math.max(1, Math.round(len / (ROD_LEN * 1.03)))
  const step = len / n
  for (let lane = 0; lane < lanes; lane++) {
    const off = (lane - (lanes - 1) / 2) * ROD_R * 2.25
    const brick = lane % 2 ? 0.5 : 0
    for (let k = 0; k < n + (brick ? 1 : 0); k++) {
      const mid = Math.min(len - step * 0.3, Math.max(step * 0.3, (k + 0.5 - brick) * step))
      const [ax, ay] = point(mid - ROD_LEN * 0.4), [bx, by] = point(mid + ROD_LEN * 0.4)
      const [cx, cy] = len < ROD_LEN ? point(len / 2) : point(mid)
      const a = Math.atan2(by - ay, bx - ax)
      const jitter = (rand() - 0.5) * 0.16
      put(cx - Math.sin(a) * off + (rand() - 0.5) * 0.003, cy + Math.cos(a) * off + (rand() - 0.5) * 0.003, a + jitter)
    }
  }
}

/** Two sprinkles can touch but not share a spot. */
function clear(all: Target[], x: number, z: number, a: number): boolean {
  const h = ROD_LEN / 2 - ROD_R
  for (const t of all) {
    if (Math.abs(t.x - x) > ROD_LEN || Math.abs(t.z - z) > ROD_LEN) continue
    let near = Infinity
    for (const p of [-1, 0, 1]) for (const q of [-1, 0, 1]) {
      near = Math.min(near, Math.hypot(
        x + Math.cos(a) * h * p - t.x - Math.cos(t.a) * h * q,
        z + Math.sin(a) * h * p - t.z - Math.sin(t.a) * h * q))
    }
    if (near < ROD_R * 1.1) return false
  }
  return true
}
