import {
  BufferAttribute, BufferGeometry, DataTexture, Euler, Group, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshPhysicalMaterial,
  Quaternion, RepeatWrapping, RGBAFormat, SphereGeometry, Texture, Vector2, Vector3, MeshLambertMaterial, CircleGeometry,
} from 'three'
import { CAKE_H, PIPE_R, PLATE_R, TABLE_Y, swirl } from '../dims'
import type { Look } from '../looks'

/** Fine air bubbles and drag marks, as a tiling normal map. */
function creamNormals(rand: () => number): DataTexture {
  const N = 256
  const h = new Float32Array(N * N)
  const blob = (x: number, y: number, r: number, a: number, sx = 1) => {
    const R = Math.ceil(r * 2.4 * Math.max(1, sx))
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
      const d = ((i / sx) ** 2 + j * j) / (r * r)
      if (d > 6) continue
      h[(((y + j) % N + N) % N) * N + (((x + i) % N + N) % N)] += a * Math.exp(-d)
    }
  }
  const at = () => Math.floor(rand() * N)
  for (let i = 0; i < 260; i++) blob(at(), at(), 5 + rand() * 13, (rand() - 0.5) * 1.1, 1 + rand() * 1.6)
  for (let i = 0; i < 130; i++) blob(at(), at(), 0.8 + rand() * 1.5, -0.9 - rand() * 0.8)
  const px = new Uint8Array(N * N * 4)
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = h[y * N + ((x + 1) % N)] - h[y * N + ((x + N - 1) % N)]
    const dy = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x]
    const l = Math.hypot(dx * 0.5, dy * 0.5, 1)
    px.set([(-dx * 0.5 / l * 0.5 + 0.5) * 255, (-dy * 0.5 / l * 0.5 + 0.5) * 255, (1 / l * 0.5 + 0.5) * 255, 255], (y * N + x) * 4)
  }
  const t = new DataTexture(px, N, N, RGBAFormat)
  t.wrapS = t.wrapT = RepeatWrapping
  t.magFilter = 1006
  t.minFilter = 1008
  t.generateMipmaps = true
  t.anisotropy = 8
  t.needsUpdate = true
  return t
}

/** The frosted body: spiral marks on top, a soft shoulder, comb lines down the side. */
function body(small: boolean): BufferGeometry {
  const A = small ? 224 : 384, rows = small ? 190 : 280
  const ring: { r: number; y: number; top: number }[] = []
  for (let i = 0; i <= rows; i++) ring.push({ r: (0.95 * i) / rows, y: 0, top: 1 })
  for (let i = 1; i <= 8; i++) {
    const a = (i / 8) * (Math.PI / 2)
    ring.push({ r: 0.95 + 0.05 * Math.sin(a), y: -0.05 + 0.05 * Math.cos(a), top: 1 - i / 8 })
  }
  for (let i = 1; i <= 60; i++) ring.push({ r: 1, y: -0.05 - ((CAKE_H - 0.05) * i) / 60, top: 0 })
  const pos = new Float32Array(ring.length * A * 3)
  const uv = new Float32Array(ring.length * A * 2)
  const index: number[] = []
  ring.forEach((k, j) => {
    for (let i = 0; i < A; i++) {
      const th = (i / A) * Math.PI * 2
      const comb = (1 - k.top) * (0.0055 * Math.sin(k.y * 128 + 0.5 * Math.sin(th * 3)) + 0.006 * Math.sin(th * 4 + k.y * 7))
      const r = k.r + comb
      const x = Math.cos(th) * r, z = Math.sin(th) * r
      const o = j * A + i
      pos.set([x, k.y + (k.top ? swirl(x, z) * k.top : 0), z], o * 3)
      uv.set(k.top > 0.5 ? [x * 1.7, z * 1.7] : [(i / A) * 11 * (i < A ? 1 : 0), k.y * 1.7], o * 2)
      if (j) {
        const n = (i + 1) % A
        const a = (j - 1) * A + i, b = (j - 1) * A + n, c = j * A + i, d = j * A + n
        index.push(a, b, c, b, d, c)
      }
    }
  })
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(pos, 3))
  g.setAttribute('uv', new BufferAttribute(uv, 2))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

/** One squeeze from a star nozzle: fat at the front, pulled out to a tail. Points along +x, sits on y = 0. */
function shell(small: boolean): BufferGeometry {
  const T = small ? 12 : 18, A = small ? 24 : 40
  const pos: number[] = [], uv: number[] = [], index: number[] = []
  for (let j = 0; j <= T; j++) {
    const t = j / T
    const size = 1.36 * Math.pow(t + 0.004, 0.42) * Math.pow(1 - t, 0.72) + 0.012
    const x = -0.62 + t * 1.9
    const y = 0.32 + 0.42 * Math.sin(Math.min(1, t * 1.5) * Math.PI) * (1 - t * 0.55) - t * 0.24
    for (let i = 0; i < A; i++) {
      const a = (i / A) * Math.PI * 2
      const ridge = 1 - 0.2 * Math.pow(Math.abs(Math.sin(a * 4 + t * 0.5)), 0.75)
      pos.push(x - Math.sin(a) * size * 0.34 * (1 - t) * 0.6, y + Math.sin(a) * size * ridge * 0.72, Math.cos(a) * size * ridge * 0.86)
      uv.push(i / A, t * 0.5)
      if (j) {
        const n = (i + 1) % A, p = (j - 1) * A
        index.push(p + i, j * A + i, p + n, p + n, j * A + i, j * A + n)
      }
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

export type Cake = {
  group: Group
  /** Colors ease toward the chosen look. */
  dress(look: Look, k: number): void
  dabs: { value: Texture | null }
  table: MeshLambertMaterial
}

export function makeCake(rand: () => number, small: boolean): Cake {
  const group = new Group()
  const normals = creamNormals(rand)
  const dabs: { value: Texture | null } = { value: null }

  const cream = (dabbed: boolean) => {
    const m = new MeshPhysicalMaterial({
      roughness: 0.56, clearcoat: 0.22, clearcoatRoughness: 0.42, normalMap: normals, normalScale: new Vector2(0.32, 0.32), envMapIntensity: 0.85,
    })
    m.onBeforeCompile = (s) => {
      s.uniforms.uDabs = dabs
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vAt;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvec4 atL = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\natL = instanceMatrix * atL;\n#endif\nvAt = atL.xyz;')
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vAt;\nuniform sampler2D uDabs;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec3 cream = diffuseColor.rgb;
          ${dabbed ? `
          // Sprinkles sit in the frosting: a tight dark line where they touch it, and a breath of their dye around them.
          if (vAt.y > -0.04) {
            vec2 at = vec2(-vAt.x, vAt.z) / 2.2 + 0.5;
            vec4 near = textureLod(uDabs, at, 1.2);
            vec4 wide = textureLod(uDabs, at, 3.2);
            diffuseColor.rgb *= 1.0 - 0.42 * near.a;
            diffuseColor.rgb *= mix(vec3(1.0), wide.rgb / max(wide.a, 0.001) * 0.55 + 0.42, min(1.0, wide.a * 0.55));
          }` : ''}
          // Creases between the piping go deeper in color, not gray.
          float r = length(vAt.xz);
          float crease = vAt.y > -0.03 ? smoothstep(0.80, 0.90, r) * (1.0 - smoothstep(0.0, 0.05, vAt.y)) : smoothstep(-0.44, -0.6, vAt.y);
          diffuseColor.rgb *= mix(vec3(1.0), cream * 0.75 + 0.05, crease * 0.55);`)
        // Light travels a little way through butter and sugar, so shadows stay warm.
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += cream * 0.07;')
    }
    m.customProgramCacheKey = () => 'cream' + dabbed
    return m
  }

  const base = cream(true)
  const piping = cream(false)
  const top = new Mesh(body(small), base)
  top.castShadow = top.receiveShadow = true
  group.add(top)

  // Piping: a border on top, a bigger one at the foot, and garlands around the side.
  const mats: Matrix4[] = []
  const put = (x: number, y: number, z: number, e: Euler, s: number, sy = s) => {
    const j = 1 + (rand() - 0.5) * 0.08
    mats.push(new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(e), new Vector3(s * j, sy * j, s * j)))
  }
  const TOP = 46
  for (let i = 0; i < TOP; i++) {
    const a = (i / TOP) * Math.PI * 2
    put(Math.cos(a) * PIPE_R, -0.012, Math.sin(a) * PIPE_R, new Euler(0, -a - Math.PI / 2 + (rand() - 0.5) * 0.1, 0), 0.08, 0.078)
  }
  const FOOT = 48
  for (let i = 0; i < FOOT; i++) {
    const a = (i / FOOT) * Math.PI * 2
    put(Math.cos(a) * 1.045, -CAKE_H - 0.01, Math.sin(a) * 1.045, new Euler(0, -a - Math.PI / 2 + (rand() - 0.5) * 0.1, 0), 0.09)
  }
  const SWAGS = 12, PER = 11
  const pearls: Vector3[] = []
  for (let s = 0; s < SWAGS; s++) {
    const a0 = (s / SWAGS) * Math.PI * 2
    pearls.push(new Vector3(Math.cos(a0) * 1.03, -0.105, Math.sin(a0) * 1.03))
    for (let i = 0; i < PER; i++) {
      const t = (i + 0.5) / PER
      const a = a0 + (t / SWAGS) * Math.PI * 2
      const y = -0.115 - 0.17 * 4 * t * (1 - t)
      const slope = Math.atan2(-0.17 * 4 * (1 - 2 * t), (Math.PI * 2) / SWAGS)
      const q = new Quaternion().setFromEuler(new Euler(0, -a - Math.PI / 2, 0))
        .multiply(new Quaternion().setFromEuler(new Euler(-Math.PI / 2, 0, 0)))
        .multiply(new Quaternion().setFromEuler(new Euler(0, slope, 0)))
      const sz = 0.034 + 0.017 * Math.sin(t * Math.PI)
      mats.push(new Matrix4().compose(new Vector3(Math.cos(a) * 1.0, y, Math.sin(a) * 1.0), q, new Vector3(sz * 1.15, sz, sz)))
    }
  }
  const shells = new InstancedMesh(shell(small), piping, mats.length)
  mats.forEach((m, i) => shells.setMatrixAt(i, m))
  shells.castShadow = shells.receiveShadow = true
  shells.frustumCulled = false
  group.add(shells)

  const pearl = new MeshPhysicalMaterial({ color: '#fff3ee', roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.1, iridescence: 0.5, iridescenceIOR: 1.5 })
  const beads = new InstancedMesh(new SphereGeometry(0.034, 24, 16), pearl, pearls.length)
  pearls.forEach((v, i) => beads.setMatrixAt(i, new Matrix4().makeTranslation(v)))
  beads.castShadow = beads.receiveShadow = true
  group.add(beads)

  // China stand with a fluted rim
  const y0 = -CAKE_H - 0.015
  const profile = [[0, 0], [0.9, 0], [1.16, 0.004], [1.24, 0.022], [PLATE_R, 0.05], [PLATE_R + 0.014, 0.044], [PLATE_R + 0.012, 0.03], [1.24, -0.012], [1.1, -0.03], [0.42, -0.05], [0.2, -0.1], [0.15, -0.18], [0.2, -0.27], [0.46, -0.325], [0.5, -0.345], [0, -0.345]]
  const stand = new LatheGeometry(profile.map(([x, y]) => new Vector2(x, y)), 240)
  const sp = stand.getAttribute('position')
  const v = new Vector3()
  for (let i = 0; i < sp.count; i++) {
    v.fromBufferAttribute(sp, i)
    const r = Math.hypot(v.x, v.z)
    const w = Math.max(0, (r - 1.14) / (PLATE_R - 1.14))
    const wave = Math.abs(Math.cos(Math.atan2(v.z, v.x) * 14)) ** 0.7
    const f = 1 + w * (0.034 * wave - 0.012)
    sp.setXYZ(i, v.x * f, v.y + w * wave * 0.014, v.z * f)
  }
  stand.computeVertexNormals()
  const china = new MeshPhysicalMaterial({ color: '#fdfaf7', roughness: 0.2, clearcoat: 0.9, clearcoatRoughness: 0.08, side: 2 })
  const plate = new Mesh(stand, china)
  plate.position.y = y0
  plate.castShadow = plate.receiveShadow = true
  group.add(plate)

  const table = new MeshLambertMaterial()
  const floor = new Mesh(new CircleGeometry(16, 48).rotateX(-Math.PI / 2), table)
  floor.position.y = TABLE_Y
  floor.receiveShadow = true

  const holder = new Group()
  holder.add(group, floor)
  return {
    group: holder, dabs, table,
    dress(look, k) {
      base.color.lerp(look.frosting, k)
      piping.color.lerp(look.piping, k)
      table.color.lerp(look.table, k)
    },
  }
}
