/** Shared sizes. The cake is 1 unit in radius and the frosted top sits at y = 0. */
export const ROD_HALF = 0.021 // half the straight part of a sprinkle
export const ROD_R = 0.0088
export const ROD_LEN = 2 * (ROD_HALF + ROD_R)
export const CAKE_H = 0.62
export const PLATE_R = 1.32
export const TABLE_Y = -0.98
export const PIPE_R = 0.915 // centre line of the piped border
export const PIPE_W = 0.082
export const TEXT_R = 0.735 // everything written stays inside this circle
export const RIM_IN = 0.81 // leftover sprinkles roll out to this band
export const RIM_OUT = 0.855

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** Height of the spatula marks on top of the cake: one long spiral, uneven like a hand made it. */
export function swirl(x: number, z: number): number {
  const r = Math.hypot(x, z)
  const th = Math.atan2(z, x)
  const wob = 0.05 * Math.sin(th * 3 + 1.2) + 0.035 * Math.sin(th * 5 - r * 7)
  const turn = r * 6.2 - th / (2 * Math.PI) + wob
  const f = turn - Math.floor(turn)
  // A slow rise and a softer fall, so each pass overlaps the one before.
  const ridge = f < 0.72 ? smooth(0, 0.72, f) : 1 - smooth(0.72, 1, f)
  const amp = 0.017 * (0.65 + 0.35 * Math.sin(th * 2 + r * 5))
  const lump = 0.004 * Math.sin(x * 5.1 + 0.7) * Math.sin(z * 4.3 + 1.9)
  // Fine drag lines from the edge of the spatula, following the same spiral
  const drag = 0.0016 * Math.sin(turn * 25 + 2 * Math.sin(th * 2)) * (0.5 + 0.5 * Math.sin(th * 3 + r * 9))
  return ((ridge - 0.5) * amp + drag) * smooth(0.02, 0.2, r) + lump
}

/** What a falling sprinkle lands on at (x, z). */
export function groundAt(x: number, z: number): number {
  const r = Math.hypot(x, z)
  if (r <= 1.005) {
    const d = (r - PIPE_R) / PIPE_W
    const bump = d > -1 && d < 1 ? 0.078 * Math.sqrt(1 - d * d) : 0
    return swirl(x, z) + bump
  }
  return r < PLATE_R ? -CAKE_H : TABLE_Y
}
