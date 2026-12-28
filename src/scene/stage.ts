import {
  BackSide, BasicShadowMap, BoxGeometry, Color, DirectionalLight, HalfFloatType, HemisphereLight, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshBasicMaterial, NeutralToneMapping, NoBlending,
  OrthographicCamera, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Scene, WebGLRenderer, WebGLRenderTarget, type InstancedMesh,
} from 'three'

import { softShadows } from './softshadow'

export type Stage = {
  renderer: WebGLRenderer; scene: Scene; camera: PerspectiveCamera
  dabs: WebGLRenderTarget
  /** Draws the sprinkles seen from straight above, for the frosting to pick up. */
  drawDabs(rods: InstancedMesh): void
  setQuality(q: number): void
}

/** A photo studio: one big soft window, a strip of fill, a pink bounce from the table. */
function studio(renderer: WebGLRenderer) {
  const s = new Scene()
  s.add(new Mesh(new BoxGeometry(20, 12, 20), new MeshBasicMaterial({ color: new Color(0.62, 0.56, 0.57), side: BackSide })))
  const card = (w: number, h: number, x: number, y: number, z: number, power: number, tint = '#ffffff') => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(tint).multiplyScalar(power), side: 2 }))
    m.position.set(x, y, z)
    m.lookAt(0, 0, 0)
    s.add(m)
  }
  card(6, 5, -6, 4.8, -4, 8.5, '#fff6ec')
  card(2, 6, 8, 3, -1, 3.2, '#ffeef2')
  card(7, 1.2, 0, 5.6, 5, 2.4)
  card(16, 16, 0, -5.8, 0, 0.75, '#f2a3b8')
  const pm = new PMREMGenerator(renderer)
  const t = pm.fromScene(s, 0.02).texture
  pm.dispose()
  return t
}

export function makeStage(canvas: HTMLCanvasElement, small: boolean): Stage {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  renderer.toneMapping = NeutralToneMapping
  renderer.toneMappingExposure = 1
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = BasicShadowMap
  softShadows({ width: 4.8, depth: 9, light: 0.2, search: small ? 8 : 14, taps: small ? 16 : 22 })
  const scene = new Scene()
  scene.environment = studio(renderer)
  scene.environmentIntensity = 0.68

  const sun = new DirectionalLight('#fff0df', 3.1)
  sun.position.set(-3.4, 3.9, -2.4)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -2.4, right: 2.4, top: 2.4, bottom: -2.4, near: 1, far: 10 })
  sun.shadow.bias = -0.0008
  sun.shadow.normalBias = 0.02
  scene.add(sun, new HemisphereLight('#fff4f6', '#e8a0b4', 0.35))

  const camera = new PerspectiveCamera(27, 1, 0.5, 40)
  const size = small ? 512 : 1024
  const dabs = new WebGLRenderTarget(size, size, { type: HalfFloatType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, depthBuffer: true })
  const above = new OrthographicCamera(-1.1, 1.1, 1.1, -1.1, 0.1, 1)
  // Looking down, left and right come out swapped; the frosting shader swaps them back.
  above.position.set(0, 0.17, 0)
  above.up.set(0, 0, 1)
  above.lookAt(0, -1, 0)
  above.near = 0.07
  above.updateProjectionMatrix()
  const flat = new MeshBasicMaterial({ blending: NoBlending, side: 2 })
  flat.toneMapped = false
  const only = new Scene()
  const clear = new Color()
  return {
    renderer, scene, camera, dabs,
    drawDabs(rods) {
      const parent = rods.parent!, mat = rods.material
      only.add(rods)
      rods.material = flat
      renderer.getClearColor(clear)
      const alpha = renderer.getClearAlpha()
      const auto = renderer.shadowMap.autoUpdate
      renderer.shadowMap.autoUpdate = false
      renderer.setClearColor(0x000000, 0)
      renderer.setRenderTarget(dabs)
      renderer.clear()
      renderer.render(only, above)
      renderer.setRenderTarget(null)
      renderer.setClearColor(clear, alpha)
      renderer.shadowMap.autoUpdate = auto
      rods.material = mat
      parent.add(rods)
    },
    setQuality(q) { renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2) * q) },
  }
}
