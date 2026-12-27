import {
  BufferAttribute, BufferGeometry, Color, Group, IcosahedronGeometry, InstancedMesh, LatheGeometry, LineSegments, MathUtils, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, Points, Quaternion, ShaderMaterial, Vector2, Vector3,
} from 'three'
import type { Land, Weather } from '@/lib/domain/scene'

/** The direction from which the visitor first sees the town. */
export const AZIMUTH = 0.62
/** The same town each time: a number between 0 and 1 for a place. */
export const chance = (a: number, b: number, c = 0) => { const x = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return x - Math.floor(x) }
const step = MathUtils.smoothstep
const noise = (x: number, y: number) => {
  const [i, j] = [Math.floor(x), Math.floor(y)]
  const [u, v] = [step(x - i, 0, 1), step(y - j, 0, 1)]
  return MathUtils.lerp(MathUtils.lerp(chance(i, j), chance(i + 1, j), u), MathUtils.lerp(chance(i, j + 1), chance(i + 1, j + 1), u), v)
}
const layers = (x: number, y: number) => noise(x, y) * 0.55 + noise(x * 2.1 + 7, y * 2.1) * 0.28 + noise(x * 4.3, y * 4.3 + 3) * 0.17
const ridge = (x: number, y: number) => (1 - Math.abs(noise(x, y) * 2 - 1)) * 0.6 + (1 - Math.abs(noise(x * 2.2 + 9, y * 2.2) * 2 - 1)) * 0.28 + noise(x * 5, y * 5) * 0.12

/** How high the land lies at a place, in the metres of the model. The town itself is flat. */
export function heightAt(land: Land, x: number, z: number): number {
  if (land === 'city') return 0
  const r = Math.hypot(x, z)
  const back = -(x * Math.sin(AZIMUTH) + z * Math.cos(AZIMUTH))
  const side = Math.abs(x * Math.cos(AZIMUTH) - z * Math.sin(AZIMUTH))
  if (land === 'desert') {
    const wave = 1 - Math.abs(Math.sin(back * 0.034 + side * 0.012 + noise(x * 0.012, z * 0.012) * 5))
    return step(r, 58, 130) * (3 + wave ** 1.4 * (13 + step(r, 130, 300) * 20))
  }
  if (land === 'mountains') return step(r, 116, 215) * (ridge(x * 0.0105, z * 0.0105) ** 1.7 * 66 + 5)
  // A wall of high white peaks close behind the town, over a belt of firs.
  if (land === 'peaks') return step(r, 128, 235) * (ridge(x * 0.0135 + 4, z * 0.0135) ** 1.5 * 62 + 6)
  if (land === 'valley') {
    const flank = step(side, 30, 105) * step(r, 48, 120) * (8 + layers(x * 0.016, z * 0.016) * 46)
    return Math.max(flank, step(r, 190, 300) * ridge(x * 0.009, z * 0.009) ** 1.6 * 66)
  }
  return step(r, 74, 170) * layers(x * 0.014, z * 0.014) * 48
}

type Tint = { dark: boolean; leaf: Color; grass: Color; low: Color; weather: Weather; land: Land }
/** Paints what is far away into the haze above the ground, which the usual fog would swallow. */
const hazy = (m: MeshStandardMaterial, haze: { value: Color }) => {
  m.fog = false
  m.onBeforeCompile = (s) => {
    s.uniforms.uHaze = haze
    s.vertexShader = s.vertexShader.replace('#include <common>', 'attribute float aHaze; varying float vHaze;\n#include <common>').replace('#include <begin_vertex>', '#include <begin_vertex>\n vHaze = aHaze;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', 'uniform vec3 uHaze; varying float vHaze;\n#include <common>').replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.rgb = mix(gl_FragColor.rgb, uHaze, vHaze);')
  }
  return m
}

/** Mountains, hills or dunes round the back of the town. */
export function makeTerrain(land: Land, weather: Weather, haze: { value: Color }) {
  const [across, deep] = [150, 46]
  const [at, mist, index]: [number[], number[], number[]] = [[], [], []]
  const wet = weather === 'rain' ? 0.16 : weather === 'mist' ? 0.34 : weather === 'snow' ? 0.08 : 0
  for (let j = 0; j <= deep; j++) for (let i = 0; i <= across; i++) {
    const [a, r] = [AZIMUTH + Math.PI + (i / across - 0.5) * 4.8, 40 + (j / deep) ** 1.25 * 350]
    const [x, z] = [Math.sin(a) * r, Math.cos(a) * r]
    const h = heightAt(land, x, z)
    at.push(x, h - 0.5, z)
    mist.push(MathUtils.clamp((r - 90) / (land === 'peaks' ? 1100 : 620) + wet + Math.max(0, 1 - h / 12) * step(r, 130, 260) * 0.35, 0, 0.9))
    if (i < across && j < deep) { const n = j * (across + 1) + i; index.push(n, n + across + 1, n + 1, n + 1, n + across + 1, n + across + 2) }
  }
  const shape = new BufferGeometry()
  shape.setAttribute('position', new BufferAttribute(new Float32Array(at), 3))
  shape.setAttribute('color', new BufferAttribute(new Float32Array(at.length), 3))
  shape.setAttribute('aHaze', new BufferAttribute(new Float32Array(mist), 1))
  shape.setIndex(index)
  shape.computeVertexNormals()
  const material = hazy(new MeshStandardMaterial({ roughness: 1, vertexColors: true, flatShading: land === 'mountains' || land === 'peaks' || land === 'valley' }), haze)
  const mesh = new Mesh(shape, material)
  mesh.receiveShadow = true
  const paint = ({ dark, grass, leaf }: Tint) => {
    const [rock, white, green, sand, shade] = [new Color(dark ? '#26384a' : '#8d9aa3'), new Color(dark ? (land === 'peaks' ? '#c4d6e6' : '#93aabd') : '#ffffff'), grass.clone().lerp(leaf, 0.55), new Color(dark ? '#4a382b' : '#edc98d'), new Color(dark ? '#33271f' : '#d9a765')]
    const [p, n, c] = [shape.getAttribute('position'), shape.getAttribute('normal'), shape.getAttribute('color')]
    const tint = new Color()
    for (let k = 0; k < p.count; k++) {
      const [x, y, z, up] = [p.getX(k), p.getY(k), p.getZ(k), n.getY(k)]
      const rough = noise(x * 0.06, z * 0.06)
      if (land === 'desert') tint.copy(shade).lerp(sand, step(up, 0.86, 0.99))
      else {
        tint.copy(green).multiplyScalar(0.82 + rough * 0.34)
        if (land === 'peaks') { const cold = step(y + rough * 9, 12, 19); tint.lerp(rock, cold); tint.lerp(white, cold * step(up, 0.34, 0.5)) } else if (land !== 'forest') { tint.lerp(rock, step(y + rough * 14, 20, 32)); tint.lerp(white, step(y + rough * 12, 34, 40) * step(up, 0.35, 0.6)) }
      }
      if (weather === 'snow') tint.lerp(white, 0.35 + 0.6 * step(up, 0.5, 0.85))
      c.setXYZ(k, tint.r, tint.g, tint.b)
    }
    c.needsUpdate = true
  }
  return { mesh, paint, dispose: () => { shape.dispose(); material.dispose() } }
}

/** A fir in three tiers. */
export const firShape = () => new LatheGeometry([[0, -0.95], [0.95, -0.85], [0.42, -0.05], [0.72, 0], [0.28, 0.75], [0.48, 0.8], [0, 1.75]].map(([x, y]) => new Vector2(x, y)), 7)

const CLOUDS: Record<Weather, number> = { clear: 8, hot: 2, dry: 3, rain: 20, mist: 10, snow: 14 }
/** Clouds that move round the town very slowly. */
export function makeClouds(weather: Weather, haze: { value: Color }) {
  const puffs: Matrix4[] = []
  const straight = new Quaternion()
  for (let i = 0; i < CLOUDS[weather]; i++) {
    const [a, r, y] = [AZIMUTH + Math.PI + (chance(i, 3) - 0.5) * 3.4, 190 + chance(i, 5) * 110, 62 + chance(i, 7) * 42]
    const big = (weather === 'rain' ? 13 : 8) + chance(i, 9) * 6
    for (let k = -2; k <= 2; k++) {
      const s = big * (1 - Math.abs(k) * 0.24) * (0.8 + chance(i, k, 4) * 0.4)
      puffs.push(new Matrix4().compose(new Vector3(Math.sin(a) * r + Math.cos(a) * k * big * 0.8, y + chance(k, i) * 2.5, Math.cos(a) * r - Math.sin(a) * k * big * 0.8), straight, new Vector3(s, s * 0.42, s)))
    }
  }
  const shape = new IcosahedronGeometry(1, 2)
  shape.setAttribute('aHaze', new BufferAttribute(new Float32Array(shape.getAttribute('position').count).fill(weather === 'rain' ? 0.2 : 0.35), 1))
  const material = hazy(new MeshStandardMaterial({ roughness: 1 }), haze)
  const mesh = new InstancedMesh(shape, material, puffs.length)
  puffs.forEach((m, i) => mesh.setMatrixAt(i, m))
  mesh.frustumCulled = false
  const paint = ({ dark }: Tint) => {
    material.color.set(dark ? (weather === 'rain' ? '#22303d' : '#31475c') : weather === 'rain' ? '#a3b2bc' : '#ffffff')
    material.emissive.set(dark ? '#0a1420' : weather === 'rain' ? '#5e6c76' : '#8b98a2')
  }
  return { mesh, paint, move: (t: number) => { mesh.rotation.y = t * 0.0035 }, dispose: () => { mesh.dispose(); shape.dispose(); material.dispose() } }
}

/** Rain or snow in front of the visitor. The graphics card moves it. */
export function makeFall(kind: 'rain' | 'snow' | 'mist', phone: boolean) {
  const count = kind === 'mist' ? (phone ? 26 : 44) : kind === 'rain' ? (phone ? 900 : 2200) : phone ? 1100 : 2600
  const ends = kind === 'rain' ? 2 : 1
  const at = new Float32Array(count * ends * 3)
  const end = new Float32Array(count * ends)
  // Banks of mist lie low and behind the first houses, so the town stays to be seen.
  if (kind === 'mist') for (let i = 0; i < count; i++) {
    const [back, side] = [10 + chance(i, 1) * 130, (chance(i, 3) - 0.5) * 230]
    at.set([-back * Math.sin(AZIMUTH) + side * Math.cos(AZIMUTH), 2 + chance(i, 2) * (4 + back * 0.16), -back * Math.cos(AZIMUTH) - side * Math.sin(AZIMUTH)], i * 3)
    end[i] = chance(i, 4)
  } else for (let i = 0; i < count; i++) for (let e = 0; e < ends; e++) {
    at.set([(chance(i, 1) - 0.5) * 190, chance(i, 2) * 80, (chance(i, 3) - 0.5) * 190], (i * ends + e) * 3)
    end[i * ends + e] = kind === 'rain' ? e : chance(i, 4)
  }
  const shape = new BufferGeometry()
  shape.setAttribute('position', new BufferAttribute(at, 3))
  shape.setAttribute('aEnd', new BufferAttribute(end, 1))
  const uniforms = { uTime: { value: 0 }, uTint: { value: new Color() }, uFade: { value: 0.5 }, uDots: { value: 1 }, uSpan: { value: 1000 } }
  const moves = {
    rain: 'p.y = mod(p.y - uTime * 58., 80.); p.x += p.y * .07; if (aEnd > .5) { p.y += 2.1; p.x += .15; }',
    snow: 'p.y = mod(p.y - uTime * (3.4 + aEnd * 2.6), 80.); p.x += sin(uTime * .7 + aEnd * 40.) * 1.6; p.z += cos(uTime * .5 + aEnd * 30.) * 1.4;',
    mist: 'p.x += sin(uTime * .05 + aEnd * 40.) * 14.; p.z -= sin(uTime * .05 + aEnd * 40.) * 10.;',
  }
  const material = new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms,
    vertexShader: `attribute float aEnd; uniform float uTime, uDots, uSpan; void main() { vec3 p = position;
      ${moves[kind]}
      vec4 v = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * v; gl_PointSize = ${kind === 'mist' ? '(26. + aEnd * 26.) * uSpan / -v.z' : 'clamp((60. + aEnd * 80.) / -v.z * 7., 4., 20.) * uDots * .6'}; }`,
    fragmentShader: `uniform vec3 uTint; uniform float uFade; void main() { ${kind === 'mist' ? 'float d = length((gl_PointCoord - .5) * vec2(1., 2.2)); gl_FragColor = vec4(uTint, uFade * pow(smoothstep(.5, .0, d), 1.6));' : kind === 'snow' ? 'float d = length(gl_PointCoord - .5); if (d > .5) discard; gl_FragColor = vec4(uTint, uFade * smoothstep(.5, .15, d));' : 'gl_FragColor = vec4(uTint, uFade);'}
      #include <colorspace_fragment>
    }`,
  })
  const mesh = kind === 'rain' ? new LineSegments(shape, material) : new Points(shape, material)
  mesh.frustumCulled = false
  const paint = ({ dark, low }: Tint) => { if (kind === 'mist') { uniforms.uTint.value.copy(low); uniforms.uFade.value = dark ? 0.5 : 0.62; return } uniforms.uTint.value.set(kind === 'snow' ? '#ffffff' : dark ? '#a9c4da' : '#5f7a8b'); uniforms.uFade.value = kind === 'snow' ? 0.95 : dark ? 0.3 : 0.38 }
  return { mesh, paint, move: (t: number) => { uniforms.uTime.value = t }, dots: (n: number) => { uniforms.uDots.value = n }, span: (px: number) => { uniforms.uSpan.value = px }, dispose: () => { shape.dispose(); material.dispose() } }
}

/** The river of the valley, with a bridge at every road. */
export function makeRiver(z: number, pitch: number, reach: number) {
  const all = new Group()
  const length = (reach * 2 + 1) * pitch
  const shape = new PlaneGeometry(length, pitch * 0.8)
  const water = new MeshStandardMaterial({ roughness: 0.12, metalness: 0.35 })
  const face = new Mesh(shape, water)
  face.rotation.x = -Math.PI / 2; face.position.set(0, 0.14, z); face.receiveShadow = true
  const plank = new PlaneGeometry(2.6, pitch)
  const stone = new MeshStandardMaterial({ roughness: 0.9 })
  all.add(face)
  for (let k = -reach; k < reach; k++) { const b = new Mesh(plank, stone); b.rotation.x = -Math.PI / 2; b.position.set((k + 0.5) * pitch, 0.2, z); b.receiveShadow = true; all.add(b) }
  return { mesh: all, paint: ({ dark, weather }: Tint) => { water.color.set(weather === 'snow' ? (dark ? '#48637a' : '#cfe4ef') : dark ? '#1b4a66' : '#62b3cf'); stone.color.set(dark ? '#26343f' : '#c6ced2') }, dispose: () => { for (const d of [shape, water, plank, stone]) d.dispose() } }
}
