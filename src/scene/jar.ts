import {
  CanvasTexture, Color, CylinderGeometry, Euler, Group, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, Quaternion,
  SRGBColorSpace, Vector2, Vector3, type Material,
} from 'three'
import { DYES, MIX } from '../looks'
import { rodGeometry } from './rods'

const RAD = 0.185
const TALL = 0.44

export type Jar = { group: Group; mouth: Vector3; shake(level: number, t: number): void }

/** A glass shaker with a steel lid. Built upright, lid on top. */
export function makeJar(rand: () => number, rodMat: Material): Jar {
  const group = new Group()
  const glassShape = [[0, 0], [RAD - 0.03, 0], [RAD - 0.006, 0.012], [RAD, 0.035], [RAD, TALL - 0.06], [RAD - 0.012, TALL - 0.025], [RAD - 0.035, TALL]]
  const glass = new Mesh(
    new LatheGeometry(glassShape.map(([x, y]) => new Vector2(x, y)), 64),
    new MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.16, roughness: 0.03, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.7, depthWrite: false, side: 2 }),
  )
  glass.renderOrder = 3
  group.add(glass)

  // Only the sprinkles against the glass can be seen, so only those exist.
  const N = 720
  const fill = new InstancedMesh(rodGeometry(6), rodMat, N)
  const m = new Matrix4(), q = new Quaternion(), c = new Color()
  for (let i = 0; i < N; i++) {
    const cap = i < 130
    const a = rand() * Math.PI * 2
    const r = cap ? Math.sqrt(rand()) * (RAD - 0.03) : RAD - 0.024 - rand() * 0.022
    const y = cap ? 0.02 + rand() * 0.015 : 0.02 + rand() * (TALL - 0.07)
    q.setFromEuler(new Euler(rand() * 0.9 + (rand() < 0.5 ? 0 : 1.2), -a, rand() * 0.24))
    fill.setMatrixAt(i, m.compose(new Vector3(Math.cos(a) * r, y, Math.sin(a) * r), q, new Vector3(1, 1, 1)))
    fill.setColorAt(i, c.copy(DYES[MIX[Math.floor(rand() * MIX.length)]]))
  }
  const core = new Mesh(new CylinderGeometry(RAD - 0.045, RAD - 0.045, TALL - 0.07, 24), new MeshStandardMaterial({ color: '#a8415a', roughness: 1 }))
  core.position.y = TALL / 2
  fill.frustumCulled = false
  group.add(core, fill)

  const steel = new MeshPhysicalMaterial({ color: '#e9e6e4', metalness: 1, roughness: 0.24, side: 2 })
  const lidShape = [[RAD + 0.004, TALL - 0.055], [RAD + 0.012, TALL - 0.05], [RAD + 0.012, TALL + 0.012], [RAD - 0.004, TALL + 0.032], [0.13, TALL + 0.05], [0.06, TALL + 0.062], [0, TALL + 0.065]]
  const lid = new Mesh(new LatheGeometry(lidShape.map(([x, y]) => new Vector2(x, y)), 64), steel)
  const holes = new InstancedMesh(new CylinderGeometry(0.0125, 0.0125, 0.004, 14), new MeshStandardMaterial({ color: '#241317', roughness: 1 }), 19)
  let h = 0
  for (const [ring, n] of [[0, 1], [0.052, 6], [0.102, 12]] as const) for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2
    const y = ring === 0 ? TALL + 0.066 : ring < 0.06 ? TALL + 0.064 : TALL + 0.0565
    q.setFromEuler(new Euler(Math.sin(a) * ring * 1.6, 0, -Math.cos(a) * ring * 1.6))
    holes.setMatrixAt(h++, m.compose(new Vector3(Math.cos(a) * ring, y, Math.sin(a) * ring), q, new Vector3(1, 1, 1)))
  }
  group.add(lid, holes)

  // Paper label
  const cv = document.createElement('canvas')
  cv.width = 1024; cv.height = 256
  const x = cv.getContext('2d')!
  const paint = () => {
    x.fillStyle = '#fff7f2'; x.fillRect(0, 0, 1024, 256)
    x.fillStyle = '#e23b69'; x.fillRect(0, 0, 1024, 16); x.fillRect(0, 240, 1024, 16)
    x.font = '800 92px "Figtree Variable", system-ui, sans-serif'
    x.textAlign = 'center'; x.textBaseline = 'middle'
    x.fillText('sprinkles', 512, 116)
    x.font = '600 34px "Figtree Variable", system-ui, sans-serif'
    x.fillText('shake well, say something nice', 512, 192)
  }
  paint()
  const tex = new CanvasTexture(cv)
  tex.colorSpace = SRGBColorSpace
  tex.anisotropy = 8
  void document.fonts?.ready.then(() => { paint(); tex.needsUpdate = true })
  const label = new Mesh(new CylinderGeometry(RAD + 0.002, RAD + 0.002, 0.17, 48, 1, true, -1.35, 2.7), new MeshStandardMaterial({ map: tex, roughness: 0.75 }))
  label.position.y = TALL * 0.44
  group.add(label)
  group.traverse((o) => { if (o instanceof Mesh && !(o instanceof InstancedMesh) && o !== glass) o.castShadow = true })

  const mouth = new Vector3(0, TALL + 0.07, 0)
  return {
    group, mouth,
    shake(level, t) {
      // The load lags behind the glass when it is shaken.
      fill.position.set(Math.sin(t * 47) * 0.006 * level, Math.sin(t * 39 + 1) * 0.012 * level, 0)
      fill.rotation.y = Math.sin(t * 21) * 0.05 * level
    },
  }
}
