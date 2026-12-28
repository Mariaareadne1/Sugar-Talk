/** The heap of sprinkles in the message box, and the ones that leave it to become words. */
export const COLORS = ['#e63e7d', '#ff7dab', '#ffb0cb', '#ff8f4f', '#ffc93f', '#8f72ee']

type Grain = {
  u: number; v: number // where it belongs in the heap: across, and up
  x: number; y: number; vx: number; vy: number
  a: number; va: number
  c: number; size: number // 0 to 1, grows in when new
}
type Flight = {
  x0: number; y0: number; a0: number
  dx: number; dy: number // spot inside the word
  word: HTMLElement; c: number; t: number; time: number; bow: number
}

const COUNT = 430 // on a wide box; a phone gets fewer
const MAX = 118 // the peak levels off below the words
const LONG = 3.1 // half length of a sprinkle, px
const WIDE = 2.5

/** Spreads grains evenly without looking like a grid. */
const spread = (i: number) => [(0.5 + i * 0.7548776662) % 1, (0.5 + i * 0.5698402909) % 1]

export class Grains {
  level = 0
  private heap: Grain[] = []
  private air: Flight[] = []
  private readonly trail = new Float32Array(48) // recent loudness, newest first
  private t = 0
  private open = 0 // 0 no heap, 1 heap
  private want = 0
  private w = 0
  private h = 0
  private cdf = new Float32Array(161)
  private tall = new Float32Array(161)

  constructor(private readonly canvas: HTMLCanvasElement, private readonly still: boolean) {}

  start() {
    this.want = 1
    this.open = 0
    this.trail.fill(0)
    this.fit()
    this.heap = Array.from({ length: Math.round(COUNT * Math.min(1, Math.max(0.6, this.w / 560))) }, (_, i) => this.make(i))
    this.shape()
    for (const g of this.heap) { const [x, y] = this.spot(g); g.x = x; g.y = y + 30 + Math.random() * 40; g.size = 1 }
  }
  stop() { this.want = 0 }
  get idle() { return !this.want && !this.air.length && !this.heap.length }

  private make(i: number): Grain {
    const [u, v] = spread(i)
    return { u, v, x: 0, y: 0, vx: 0, vy: 0, a: Math.random() * Math.PI, va: 0, c: Math.floor(Math.random() * COLORS.length), size: 0 }
  }

  private fit() {
    const r = this.canvas.getBoundingClientRect(), d = Math.min(devicePixelRatio, 3)
    // The heap stands on the floor of the box, so it moves with the floor when the box grows.
    const down = r.height - this.h
    if (down && this.h) { for (const g of this.heap) g.y += down; for (const f of this.air) f.y0 += down }
    this.w = r.width
    this.h = r.height
    const W = Math.round(r.width * d), H = Math.round(r.height * d)
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H }
  }

  /**
   * The outline of the heap. Loudness pulls the same sprinkles in and up into a peak;
   * quiet lets them slump. Older loudness has moved outward, so a word rolls down the sides.
   */
  private shape() {
    const n = this.tall.length - 1
    const reach = Math.min(250, this.w * 0.46)
    let sum = 0
    this.cdf[0] = 0
    const loud = this.trail[0] * 0.6 + this.trail[5] * 0.4
    const slope = 0.44 - loud * 0.2
    for (let i = 0; i <= n; i++) {
      const s = (i / n) * 2 - 1, d = Math.abs(s)
      const past = this.trail[Math.min(47, Math.floor(d * 44))]
      const lean = 0.05 * Math.sin(this.t * 0.9)
      const base = Math.exp(-(((s - lean) / slope) ** 2)) + 0.05 * (1 - d)
      const ripple = 1 + past * 0.55 * Math.sin(d * 15 - this.t * 7) * (1 - d) + 0.1 * Math.sin(s * 9 + this.t * 0.7)
      this.tall[i] = Math.max(0, base * ripple) * (d > 0.96 ? (1 - d) * 25 : 1)
      if (i) sum += (this.tall[i] + this.tall[i - 1]) / 2
      this.cdf[i] = sum
    }
    // Every sprinkle takes up the same room, so a narrower heap is a taller one.
    const cell = 27
    const k = (this.heap.length * cell) / ((sum * 2 * reach) / n)
    for (let i = 0; i <= n; i++) { this.cdf[i] /= sum; this.tall[i] = MAX * Math.tanh((this.tall[i] * k) / MAX) }
  }

  private spot(g: Grain): [number, number] {
    const n = this.tall.length - 1
    let lo = 0, hi = n
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (this.cdf[m] < g.u) lo = m; else hi = m }
    const f = (g.u - this.cdf[lo]) / (this.cdf[hi] - this.cdf[lo] || 1)
    const s = ((lo + f) / n) * 2 - 1
    const tall = this.tall[lo] + (this.tall[hi] - this.tall[lo]) * f
    const reach = Math.min(250, this.w * 0.46)
    return [this.w / 2 + s * reach, this.h - 2.5 - g.v * Math.max(2, tall)]
  }

  /** Sends sprinkles from the top of the heap into a word. Returns seconds until it starts to show. */
  become(word: HTMLElement): number {
    if (this.still || !this.heap.length) return 0
    const dots = dotsOf(word)
    if (!dots.length) return 0
    const at = this.place(word)
    const near = this.heap
      .map((g) => ({ g, d: g.y * 1.6 + Math.abs(g.x - (this.w / 2 + (at.x + dots[dots.length - 1][0] / 2 - this.w / 2) * 0.25)) * 0.5 + Math.random() * 16 }))
      .sort((a, b) => a.d - b.d)
    const width = Math.max(...dots.map((d) => d[0]), 1)
    dots.forEach(([dx, dy], i) => {
      const g = near[i % near.length].g
      const late = (dx / width) * 0.22 + Math.random() * 0.1
      this.air.push({ x0: g.x, y0: g.y, a0: g.a, dx, dy, word, c: g.c, t: -late, time: 0.5 + Math.random() * 0.12, bow: 16 + Math.random() * 18 })
      // Its place in the heap is taken by a new one growing in at the bottom.
      if (i < near.length) { g.size = 0; g.c = Math.floor(Math.random() * COLORS.length); g.vx = g.vy = 0 }
    })
    return 0.42
  }

  private place(el: HTMLElement) {
    const a = el.getBoundingClientRect(), b = this.canvas.getBoundingClientRect()
    return { x: a.left - b.left, y: a.top - b.top }
  }

  step(dt: number) {
    this.t += dt
    this.trail.copyWithin(1, 0)
    this.trail[0] = this.still ? this.level * 0.25 : this.level
    this.open += (this.want - this.open) * Math.min(1, dt * 7)
    this.fit()
    if (this.want) this.shape()
    const loud = this.still ? 0 : this.level
    for (let i = this.heap.length - 1; i >= 0; i--) {
      const g = this.heap[i]
      if (this.want) {
        g.size = Math.min(1, g.size + dt * 3.6)
        const [x, y] = this.spot(g)
        // Those near the surface are loose and quick, those underneath are packed in.
        const pull = 120 + g.v * 90, drag = 15
        g.vx += ((x - g.x) * pull - g.vx * drag) * dt
        g.vy += ((y - g.y) * pull - g.vy * drag) * dt
        if (loud > 0.3 && g.v > 0.86 && Math.random() < loud * dt * 5) { g.vy -= 70 + Math.random() * 110 * loud; g.vx += (Math.random() - 0.5) * 60; g.va += (Math.random() - 0.5) * 16 }
        g.va += (g.vx * 0.012 - g.va * 5) * dt
      } else {
        // Finished: they drop out through the bottom of the box.
        g.vy += 900 * dt * (0.6 + g.v * 0.5)
        if (g.y > this.h + 8) { this.heap.splice(i, 1); continue }
      }
      g.x += g.vx * dt
      g.y += g.vy * dt
      g.a += g.va * dt
    }
    for (let i = this.air.length - 1; i >= 0; i--) {
      const f = this.air[i]
      f.t += dt
      if (f.t > f.time + 0.42 || !f.word.isConnected) this.air.splice(i, 1)
    }
  }

  draw() {
    const c = this.canvas.getContext('2d')!
    const d = this.canvas.width / (this.w || 1)
    c.setTransform(d, 0, 0, d, 0, 0)
    c.clearRect(0, 0, this.w, this.h)
    c.lineCap = 'round'
    COLORS.forEach((col, k) => {
      c.strokeStyle = col
      c.lineWidth = WIDE
      c.beginPath()
      for (const g of this.heap) {
        if (g.c !== k || g.size < 0.05) continue
        const l = LONG * g.size, x = Math.cos(g.a) * l, y = Math.sin(g.a) * l
        c.moveTo(g.x - x, g.y - y)
        c.lineTo(g.x + x, g.y + y)
      }
      c.stroke()
    })
    const spots = new Map<HTMLElement, { x: number; y: number }>()
    for (const f of this.air) {
      let at = spots.get(f.word)
      if (!at) spots.set(f.word, (at = this.place(f.word)))
      const p = Math.min(1, Math.max(0, f.t / f.time))
      const e = p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2
      const x1 = at.x + f.dx, y1 = at.y + f.dy
      // Up first, then across, like something thrown.
      const x = f.x0 + (x1 - f.x0) * e
      const y = f.y0 + (y1 - f.y0) * (1 - (1 - e) ** 1.7) - Math.sin(e * Math.PI) * f.bow * 0.35
      const left = 1 - Math.max(0, (f.t - f.time) / 0.42)
      const l = LONG * (1 - e * 0.86), a = f.a0 + e * 2.4
      c.globalAlpha = left
      c.strokeStyle = COLORS[f.c]
      c.lineWidth = WIDE - e * 0.95
      c.beginPath()
      c.moveTo(x - Math.cos(a) * l, y - Math.sin(a) * l)
      c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l)
      c.stroke()
    }
    c.globalAlpha = 1
  }
}

const pad = document.createElement('canvas')
/** Points that lie on the ink of a word, so the sprinkles land where its letters are. */
function dotsOf(word: HTMLElement): [number, number][] {
  const text = word.textContent!.trim()
  const box = word.getBoundingClientRect(), css = getComputedStyle(word)
  const S = 2
  pad.width = Math.max(2, Math.ceil(box.width * S))
  pad.height = Math.max(2, Math.ceil(box.height * S))
  const c = pad.getContext('2d', { willReadFrequently: true })!
  c.scale(S, S)
  c.font = `${css.fontWeight} ${css.fontSize} ${css.fontFamily}`
  c.textBaseline = 'alphabetic'
  const m = c.measureText(text)
  c.fillText(text, 0, (box.height + m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2)
  const px = c.getImageData(0, 0, pad.width, pad.height).data
  const ink: [number, number][] = []
  for (let y = 0; y < pad.height; y++) for (let x = 0; x < pad.width; x++) if (px[(y * pad.width + x) * 4 + 3] > 120) ink.push([x / S, y / S])
  // Keep them apart so they trace the letters instead of clumping.
  const out: [number, number][] = []
  const max = Math.min(90, text.length * 11)
  for (let tries = 0; tries < max * 14 && out.length < max && ink.length; tries++) {
    const p = ink[Math.floor(Math.random() * ink.length)]
    if (out.every((q) => (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 > 3.2)) out.push(p)
  }
  return out
}
