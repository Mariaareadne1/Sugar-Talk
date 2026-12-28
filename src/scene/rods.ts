import { CapsuleGeometry, Color, DynamicDrawUsage, InstancedMesh, Material, MeshPhysicalMaterial } from 'three'
import { ROD_HALF, ROD_R } from '../dims'
import { DYES, MIX } from '../looks'
import { S, type Sprinkles } from '../physics'

export function rodGeometry(detail = 8) {
  const g = new CapsuleGeometry(ROD_R, ROD_HALF * 2, 3, detail, 3)
  const p = g.getAttribute('position')
  // Real ones are cut from long threads: a little bent, a little uneven.
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / ROD_HALF
    p.setX(i, p.getX(i) * (1 + 0.07 * y) + 0.0016 * (1 - y * y))
  }
  g.computeVertexNormals()
  return g
}

export const rodMaterial = () => new MeshPhysicalMaterial({ roughness: 0.42, clearcoat: 0.45, clearcoatRoughness: 0.3, envMapIntensity: 0.9 })

export type Rods = { mesh: InstancedMesh; dye: Uint8Array; sync(s: Sprinkles): void }

export function makeRods(n: number, rand: () => number, material: Material, small: boolean): Rods {
  const mesh = new InstancedMesh(rodGeometry(small ? 6 : 8), material, n)
  mesh.instanceMatrix.setUsage(DynamicDrawUsage)
  mesh.castShadow = mesh.receiveShadow = true
  mesh.frustumCulled = false
  const dye = new Uint8Array(n)
  const c = new Color()
  for (let i = 0; i < n; i++) {
    dye[i] = MIX[Math.floor(rand() * MIX.length)]
    const k = 0.92 + rand() * 0.14
    mesh.setColorAt(i, c.copy(DYES[dye[i]]).multiplyScalar(k))
  }
  const m = mesh.instanceMatrix.array as Float32Array
  return {
    mesh, dye,
    sync(s) {
      const { p, roll, state, scale } = s
      for (let i = 0; i < n; i++) {
        const o = i * 6, k = i * 16
        if (state[i] === S.Gone) { m.fill(0, k, k + 15); m[k + 15] = 1; continue }
        let ux = p[o + 3] - p[o], uy = p[o + 4] - p[o + 1], uz = p[o + 5] - p[o + 2]
        const l = Math.hypot(ux, uy, uz) || 1
        ux /= l; uy /= l; uz /= l
        // Any direction square to the rod, then turned by how far it has rolled
        let ax = -uz, az = ux
        const al = Math.hypot(ax, az)
        if (al > 1e-4) { ax /= al; az /= al } else { ax = 1; az = 0 }
        const bx = -az * uy, by = az * ux - ax * uz, bz = ax * uy
        const c = Math.cos(roll[i]), q = Math.sin(roll[i]), z = scale[i]
        const xx = ax * c + bx * q, xy = by * q, xz = az * c + bz * q
        m[k] = xx * z; m[k + 1] = xy * z; m[k + 2] = xz * z
        m[k + 4] = ux * z; m[k + 5] = uy * z; m[k + 6] = uz * z
        m[k + 8] = (xy * uz - xz * uy) * z; m[k + 9] = (xz * ux - xx * uz) * z; m[k + 10] = (xx * uy - xy * ux) * z
        m[k + 12] = (p[o] + p[o + 3]) / 2; m[k + 13] = (p[o + 1] + p[o + 4]) / 2; m[k + 14] = (p[o + 2] + p[o + 5]) / 2
        m[k + 15] = 1
      }
      mesh.instanceMatrix.needsUpdate = true
    },
  }
}
