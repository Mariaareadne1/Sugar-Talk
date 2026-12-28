import { PIPE_R, RIM_IN, RIM_OUT, ROD_HALF as HL, ROD_R as R, groundAt, swirl } from './dims'
import type { Target } from './letters'

/** What a sprinkle is doing. */
export const enum S { Gone, Loose, Rest, Roll, Home, Flung }

const G = 19
const SUB = 2
const DT = 1 / 60
const H = DT / SUB
const CELL = 0.066
const GRID = 44
const SINK = R * 0.72 // sprinkles press a little way into the frosting
const TOUCH = 2 * R

/**
 * Every sprinkle is a stiff rod with two ends. The ends fall, land, get pushed apart
 * and slide; the rod keeps its length. That is enough for real piles and real rolling.
 */
export class Sprinkles {
  readonly n: number
  readonly p: Float32Array // ax ay az bx by bz
  readonly q: Float32Array // the same, one step ago
  readonly v: Float32Array
  readonly state: Uint8Array
  readonly roll: Float32Array
  readonly scale: Float32Array
  readonly target: Float32Array // x z angle
  readonly wait: Float32Array
  private readonly age: Float32Array
  private readonly calm: Uint8Array
  private readonly rim: Uint8Array
  private readonly head = new Int32Array(GRID * GRID)
  private readonly next: Int32Array
  private cursor = 0
  /** Landings since the last read, for sound. */
  hits = 0

  constructor(n: number, private readonly rand: () => number) {
    this.n = n
    this.p = new Float32Array(n * 6)
    this.q = new Float32Array(n * 6)
    this.v = new Float32Array(n * 6)
    this.state = new Uint8Array(n)
    this.roll = new Float32Array(n)
    this.scale = new Float32Array(n)
    this.target = new Float32Array(n * 3)
    this.wait = new Float32Array(n)
    this.age = new Float32Array(n)
    this.calm = new Uint8Array(n)
    this.rim = new Uint8Array(n)
    this.next = new Int32Array(n)
  }

  count(): number {
    let c = 0
    for (let i = 0; i < this.n; i++) if (this.state[i] !== S.Gone && this.state[i] !== S.Flung) c++
    return c
  }

  spawn(x: number, y: number, z: number, vx: number, vy: number, vz: number): boolean {
    for (let k = 0; k < this.n; k++) {
      const i = (this.cursor + k) % this.n
      if (this.state[i] !== S.Gone) continue
      this.cursor = i + 1
      const r = this.rand
      const up = r() * 2 - 1, th = r() * 6.283, s = Math.sqrt(1 - up * up)
      const d = [s * Math.cos(th) * HL, up * HL, s * Math.sin(th) * HL]
      const o = i * 6
      const spin = [(r() - 0.5) * 0.5, (r() - 0.5) * 0.5, (r() - 0.5) * 0.5]
      for (let c = 0; c < 3; c++) {
        const at = [x, y, z][c], vel = [vx, vy, vz][c]
        this.p[o + c] = at - d[c]
        this.p[o + 3 + c] = at + d[c]
        this.v[o + c] = vel - spin[c]
        this.v[o + 3 + c] = vel + spin[c]
      }
      this.state[i] = S.Loose
      this.roll[i] = r() * 6.283
      this.scale[i] = 1
      this.age[i] = this.calm[i] = 0
      return true
    }
    return false
  }

  /** The knock on the plate: everything lying on the cake hops. */
  hop(power: number) {
    for (let i = 0; i < this.n; i++) {
      if (this.state[i] === S.Gone || this.state[i] === S.Flung) continue
      const o = i * 6
      const up = power * (0.55 + this.rand() * 0.6)
      for (const e of [0, 3]) {
        this.v[o + e] = (this.rand() - 0.5) * 0.25
        this.v[o + e + 1] = up + (this.rand() - 0.5) * 0.25
        this.v[o + e + 2] = (this.rand() - 0.5) * 0.25
      }
      this.state[i] = S.Loose
      this.calm[i] = 0
    }
  }

  /** Gives every letter spot a nearby sprinkle and sends the rest to the edge. */
  assign(spots: Target[], fits: (i: number, letter: number) => number) {
    const free: number[] = []
    for (let i = 0; i < this.n; i++) if (this.state[i] === S.Loose || this.state[i] === S.Rest || this.state[i] === S.Home || this.state[i] === S.Roll) free.push(i)
    const order = spots.map((_, k) => k)
    for (let k = order.length - 1; k > 0; k--) {
      const j = Math.floor(this.rand() * (k + 1))
      ;[order[k], order[j]] = [order[j], order[k]]
    }
    for (const k of order) {
      const t = spots[k]
      let best = -1, cost = Infinity
      for (let f = 0; f < free.length; f++) {
        const i = free[f], o = i * 6
        const dx = (this.p[o] + this.p[o + 3]) / 2 - t.x, dz = (this.p[o + 2] + this.p[o + 5]) / 2 - t.z
        const c = Math.hypot(dx, dz) + fits(i, t.letter)
        if (c < cost) { cost = c; best = f }
      }
      if (best < 0) break
      const i = free[best]
      free[best] = free[free.length - 1]
      free.pop()
      this.send(i, t.x, t.z, t.a, 0.12 + t.order * 0.95 + this.rand() * 0.22, 0)
    }
    // The leftovers spread out into an even ring, each keeping its place in line.
    const angle = (i: number) => Math.atan2(this.p[i * 6 + 2] + this.p[i * 6 + 5], this.p[i * 6] + this.p[i * 6 + 3])
    free.sort((a, b) => angle(a) - angle(b))
    const mid = free.length ? free.reduce((s, i, k) => s + angle(i) - (k / free.length) * 2 * Math.PI, 0) / free.length : 0
    for (let k = 0; k < free.length; k++) {
      const i = free[k], o = i * 6
      const x = this.p[o] + this.p[o + 3], z = this.p[o + 2] + this.p[o + 5]
      if (Math.hypot(x, z) / 2 > 0.99) { this.rim[i] = 1; continue }
      const th = mid + (k / free.length) * 2 * Math.PI + (this.rand() - 0.5) * 0.12
      const r = RIM_IN + this.rand() * (RIM_OUT - RIM_IN)
      this.send(i, Math.cos(th) * r, Math.sin(th) * r, this.rand() * 3.14, this.rand() * 0.35, 1)
    }
  }

  private send(i: number, x: number, z: number, a: number, wait: number, rim: number) {
    this.target[i * 3] = x
    this.target[i * 3 + 1] = z
    this.target[i * 3 + 2] = a
    this.wait[i] = wait
    this.age[i] = 0
    this.rim[i] = rim
    this.calm[i] = 0
    this.state[i] = S.Roll
  }

  /** Puts every rolling sprinkle straight into its place. Used when motion is turned down. */
  finish() {
    for (let i = 0; i < this.n; i++) if (this.state[i] === S.Roll) this.place(i, 1)
  }

  rolling(): number {
    let c = 0
    for (let i = 0; i < this.n; i++) if (this.state[i] === S.Roll && !this.rim[i]) c++
    return c
  }

  /** The cake turns fast and throws everything off. */
  fling() {
    for (let i = 0; i < this.n; i++) {
      if (this.state[i] === S.Gone) continue
      this.state[i] = S.Flung
      this.age[i] = -this.rand() * 0.16
    }
  }

  clear() { this.state.fill(S.Gone) }

  /** A finger dragged through the sprinkles. They come back once it has passed. */
  poke(x: number, z: number, vx: number, vz: number, radius: number) {
    for (let i = 0; i < this.n; i++) {
      const s = this.state[i]
      if (s !== S.Home && s !== S.Roll && s !== S.Rest) continue
      const o = i * 6
      const dx = (this.p[o] + this.p[o + 3]) / 2 - x, dz = (this.p[o + 2] + this.p[o + 5]) / 2 - z
      const d = Math.hypot(dx, dz)
      if (d > radius || (this.p[o + 1] < -0.1)) continue
      const push = (1 - d / radius) * 0.9 + 0.15
      for (const e of [0, 3]) {
        this.v[o + e] = (dx / (d + 1e-4)) * push + vx * 0.45 + (this.rand() - 0.5) * 0.3
        this.v[o + e + 1] = 0.25 + this.rand() * 0.45
        this.v[o + e + 2] = (dz / (d + 1e-4)) * push + vz * 0.45 + (this.rand() - 0.5) * 0.3
      }
      if (s === S.Rest) this.state[i] = S.Loose
      else { this.state[i] = S.Roll; this.wait[i] = 0.75 + this.rand() * 0.5; this.age[i] = 0 }
      this.calm[i] = 0
    }
  }

  step() {
    for (let k = 0; k < SUB; k++) this.sub()
    for (let i = 0; i < this.n; i++) {
      if (this.state[i] !== S.Flung || this.age[i] < 0.75) continue
      this.scale[i] = Math.max(0, 1 - (this.age[i] - 0.75) / 0.25)
      if (this.scale[i] === 0) this.state[i] = S.Gone
    }
  }

  private sub() {
    const { p, q, v, state, n } = this
    for (let i = 0; i < n; i++) {
      const s = state[i]
      if (s === S.Gone || s === S.Rest || s === S.Home) continue
      const o = i * 6
      this.age[i] += H
      if (s === S.Roll) this.steer(i)
      if (s === S.Flung) this.throwOff(i)
      v[o + 1] -= G * H
      v[o + 4] -= G * H
      for (let c = 0; c < 6; c++) {
        q[o + c] = p[o + c]
        p[o + c] += v[o + c] * H
      }
    }
    this.hash()
    this.collide()
    for (let i = 0; i < n; i++) {
      const s = state[i]
      if (s === S.Gone || s === S.Rest || s === S.Home) continue
      this.stiff(i)
      const landed = this.land(i, 0) | this.land(i, 3)
      this.stiff(i)
      const o = i * 6
      let speed = 0
      for (let c = 0; c < 6; c++) {
        let nv = (p[o + c] - q[o + c]) / H
        if (nv > 9) nv = 9
        else if (nv < -9) nv = -9
        v[o + c] = nv
        speed += nv * nv
      }
      // Turn the rod about its own length by however far it moved sideways.
      const ux = p[o + 3] - p[o], uz = p[o + 5] - p[o + 2], ul = Math.hypot(ux, uz) || 1
      const side = ((v[o] + v[o + 3]) * uz - (v[o + 2] + v[o + 5]) * ux) / (2 * ul)
      this.roll[i] += landed ? (side * H) / R : 0
      if (s === S.Loose) {
        this.calm[i] = landed && speed < 0.02 ? this.calm[i] + 1 : 0
        if (this.calm[i] > 14 || (landed && this.age[i] > 2.5)) { state[i] = S.Rest; v.fill(0, o, o + 6) }
      }
    }
  }

  private steer(i: number) {
    const t = this.age[i] - this.wait[i]
    if (t < 0) return
    const { p, v } = this
    const o = i * 6
    const tx = this.target[i * 3], tz = this.target[i * 3 + 1]
    const cx = (p[o] + p[o + 3]) / 2, cz = (p[o + 2] + p[o + 5]) / 2
    const dx = tx - cx, dz = tz - cz, d = Math.hypot(dx, dz)
    if (this.rim[i]) {
      if (d < 0.02 || t > 3.2) { this.state[i] = S.Loose; this.age[i] = 1.6; return }
    } else if (t > 1.5) {
      this.place(i, Math.min(1, (t - 1.5) * 0.35))
      if (t > 1.95) this.place(i, 1)
      return
    }
    const cur = Math.atan2(p[o + 5] - p[o + 2], p[o + 3] - p[o])
    // Far away it turns broadside and rolls. Close by it turns to lie along the letter.
    const want = d > 0.05 ? Math.atan2(dz, dx) + Math.PI / 2 : this.target[i * 3 + 2]
    let turn = want - cur
    turn -= Math.PI * Math.round(turn / Math.PI)
    if (!this.rim[i] && d < 0.0035 && Math.abs(turn) < 0.08) { this.place(i, 1); return }
    const ease = Math.min(1, t * 5)
    const speed = Math.min(1.15, d * 9) * ease
    const gx = (dx / (d + 1e-6)) * speed, gz = (dz / (d + 1e-6)) * speed
    const w = Math.max(-14, Math.min(14, turn * 13)) * ease
    const hx = ((p[o + 3] - p[o]) / 2) * w, hz = ((p[o + 5] - p[o + 2]) / 2) * w
    const k = 0.35
    v[o] += (gx + hz - v[o]) * k
    v[o + 2] += (gz - hx - v[o + 2]) * k
    v[o + 3] += (gx - hz - v[o + 3]) * k
    v[o + 5] += (gz + hx - v[o + 5]) * k
  }

  private place(i: number, f: number) {
    const { p } = this
    const o = i * 6
    const tx = this.target[i * 3], tz = this.target[i * 3 + 1]
    let a = this.target[i * 3 + 2]
    if (Math.cos(a) * (p[o + 3] - p[o]) + Math.sin(a) * (p[o + 5] - p[o + 2]) < 0) a += Math.PI
    for (const [e, s] of [[0, -1], [3, 1]]) {
      const x = tx + Math.cos(a) * HL * s, z = tz + Math.sin(a) * HL * s
      p[o + e] += (x - p[o + e]) * f
      p[o + e + 2] += (z - p[o + e + 2]) * f
      p[o + e + 1] += (groundAt(x, z) + SINK - p[o + e + 1]) * f
    }
    if (f === 1) {
      this.state[i] = this.rim[i] ? S.Rest : S.Home
      this.v.fill(0, o, o + 6)
    }
  }

  private throwOff(i: number) {
    if (this.age[i] < 0) return
    const { p, v } = this
    const o = i * 6
    const x = (p[o] + p[o + 3]) / 2, z = (p[o + 2] + p[o + 5]) / 2, r = Math.hypot(x, z) + 1e-4
    if (r > 1.0) return
    const k = Math.min(1, this.age[i] * 5) * 0.12
    const out = 1.2 + r * 2.6, around = 3.4 * r
    for (const e of [0, 3]) {
      v[o + e] += ((x / r) * out - (z / r) * around - v[o + e]) * k
      v[o + e + 2] += ((z / r) * out + (x / r) * around - v[o + e + 2]) * k
      if (r > PIPE_R - 0.16 && v[o + e + 1] < 1.1) v[o + e + 1] = 1.1 + this.rand() * 0.5
    }
  }

  private stiff(i: number) {
    const { p } = this
    const o = i * 6
    const dx = p[o + 3] - p[o], dy = p[o + 4] - p[o + 1], dz = p[o + 5] - p[o + 2]
    const l = Math.hypot(dx, dy, dz) || 1e-6
    const f = ((l - 2 * HL) / l) * 0.5
    p[o] += dx * f; p[o + 1] += dy * f; p[o + 2] += dz * f
    p[o + 3] -= dx * f; p[o + 4] -= dy * f; p[o + 5] -= dz * f
  }

  /** Lands one end on whatever is below it. Returns 1 while it is touching. */
  private land(i: number, e: number): number {
    const { p, q } = this
    const o = i * 6 + e
    let x = p[o], z = p[o + 2]
    const r = Math.hypot(x, z)
    if (r < 1.06 && r > 0.8 && p[o + 1] < -0.09) {
      // Against the side of the cake
      const f = 1.06 / r
      p[o] = x = x * f
      p[o + 2] = z = z * f
    }
    const rr = Math.hypot(x, z)
    const onCake = rr <= 1.005
    const floor = (this.state[i] === S.Roll && rr < PIPE_R - 0.09 ? swirl(x, z) : groundAt(x, z)) + (onCake ? SINK : R)
    if (p[o + 1] > floor) return 0
    const fall = (q[o + 1] - p[o + 1]) / H
    if (fall > 0.8) this.hits++
    p[o + 1] = floor
    // Frosting is soft, china is not.
    if (fall > 0.9) q[o + 1] = floor - fall * (onCake ? 0.13 : 0.38) * H * (0.5 + this.rand())
    else q[o + 1] = floor
    const s = this.state[i]
    if (s === S.Flung) return 1
    // Easy to roll sideways, hard to slide lengthways.
    const a = i * 6
    const ux = p[a + 3] - p[a], uz = p[a + 5] - p[a + 2], ul = Math.hypot(ux, uz) || 1
    const dx = p[o] - q[o], dz = p[o + 2] - q[o + 2]
    const along = (dx * ux + dz * uz) / ul
    const grip = s === S.Roll ? 0.1 : onCake ? 0.4 : 0.12
    const drag = s === S.Roll ? 0.0 : onCake ? 0.14 : 0.03
    p[o] -= (ux / ul) * along * grip + dx * drag
    p[o + 2] -= (uz / ul) * along * grip + dz * drag
    return 1
  }

  private hash() {
    const { p, state, head, next, n } = this
    head.fill(-1)
    for (let i = 0; i < n; i++) {
      if (state[i] === S.Gone || state[i] === S.Flung) continue
      const o = i * 6
      const cx = Math.floor((p[o] + p[o + 3]) / 2 / CELL) + GRID / 2, cz = Math.floor((p[o + 2] + p[o + 5]) / 2 / CELL) + GRID / 2
      if (cx < 0 || cz < 0 || cx >= GRID || cz >= GRID) { next[i] = -2; continue }
      const c = cz * GRID + cx
      next[i] = head[c]
      head[c] = i
    }
  }

  private collide() {
    const { p, state, head, next, n } = this
    for (let i = 0; i < n; i++) {
      const s = state[i]
      if (s !== S.Loose && s !== S.Roll) continue
      if (next[i] === -2) continue
      // The last few climb over the crowd at the edge rather than wait behind it.
      if (s === S.Roll && this.rim[i] && this.age[i] - this.wait[i] > 1.5) continue
      const o = i * 6
      const cx = Math.floor((p[o] + p[o + 3]) / 2 / CELL) + GRID / 2, cz = Math.floor((p[o + 2] + p[o + 5]) / 2 / CELL) + GRID / 2
      for (let gz = Math.max(0, cz - 1); gz <= Math.min(GRID - 1, cz + 1); gz++) for (let gx = Math.max(0, cx - 1); gx <= Math.min(GRID - 1, cx + 1); gx++) {
        for (let j = head[gz * GRID + gx]; j >= 0; j = next[j]) {
          if (j === i) continue
          const moving = state[j] === S.Loose || state[j] === S.Roll
          if (moving && j < i) continue
          this.apart(i, j, moving)
        }
      }
    }
  }

  private apart(i: number, j: number, both: boolean) {
    const { p } = this
    const a = i * 6, b = j * 6
    if (Math.abs(p[a + 1] + p[a + 4] - p[b + 1] - p[b + 4]) > 4 * (HL + R)) return
    // Closest points between two segments
    const d1x = p[a + 3] - p[a], d1y = p[a + 4] - p[a + 1], d1z = p[a + 5] - p[a + 2]
    const d2x = p[b + 3] - p[b], d2y = p[b + 4] - p[b + 1], d2z = p[b + 5] - p[b + 2]
    const rx = p[a] - p[b], ry = p[a + 1] - p[b + 1], rz = p[a + 2] - p[b + 2]
    const A = d1x * d1x + d1y * d1y + d1z * d1z + 1e-9, E = d2x * d2x + d2y * d2y + d2z * d2z + 1e-9
    const F = d2x * rx + d2y * ry + d2z * rz, C = d1x * rx + d1y * ry + d1z * rz, B = d1x * d2x + d1y * d2y + d1z * d2z
    const den = A * E - B * B
    let s = den > 1e-9 ? Math.min(1, Math.max(0, (B * F - C * E) / den)) : 0.5
    let t = (B * s + F) / E
    if (t < 0) { t = 0; s = Math.min(1, Math.max(0, -C / A)) }
    else if (t > 1) { t = 1; s = Math.min(1, Math.max(0, (B - C) / A)) }
    let nx = rx + d1x * s - d2x * t, ny = ry + d1y * s - d2y * t, nz = rz + d1z * s - d2z * t
    let d = Math.hypot(nx, ny, nz)
    if (d >= TOUCH) return
    if (d < 1e-5) { nx = 0; ny = 1; nz = 0; d = 1 }
    // Rods on their way to a letter slip past each other instead of jamming.
    const soft = this.state[i] === S.Roll ? 0.3 : 0.75
    const push = ((TOUCH - Math.min(d, TOUCH)) / d) * soft * (both ? 0.5 : 1)
    nx *= push; ny *= push; nz *= push
    p[a] += nx * (1 - s); p[a + 1] += ny * (1 - s); p[a + 2] += nz * (1 - s)
    p[a + 3] += nx * s; p[a + 4] += ny * s; p[a + 5] += nz * s
    if (!both) return
    p[b] -= nx * (1 - t); p[b + 1] -= ny * (1 - t); p[b + 2] -= nz * (1 - t)
    p[b + 3] -= nx * t; p[b + 4] -= ny * t; p[b + 5] -= nz * t
  }
}

