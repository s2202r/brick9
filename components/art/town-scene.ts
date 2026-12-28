import {
  AdditiveBlending, BackSide, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, ConeGeometry, DirectionalLight, DoubleSide, DynamicDrawUsage, Fog,
  HemisphereLight, IcosahedronGeometry, InstancedBufferAttribute, InstancedMesh, MathUtils, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, NormalBlending,
  PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Quaternion, RepeatWrapping, RingGeometry, Scene, ShaderMaterial, SphereGeometry, SRGBColorSpace, Vector3, WebGLRenderer, type Material,
} from 'three'
import { isLand, isWeather, type Land, type Weather } from '@/lib/domain/scene'
import type { PropertyType } from '@/lib/domain/types'
import { heightOf, SHAPES } from './shapes'
import { AZIMUTH, chance, firShape, heightAt, makeClouds, makeFall, makeRiver, makeTerrain } from './town-land'

export type TownItem = { type: PropertyType; tag: HTMLElement | null }
type Options = { items: TownItem[]; calm: boolean; /** Comes to rest after its entrance. */ rest: boolean; gap: Element | null; avoid: Element[]; onFail: () => void; /** The first picture is there. */ onReady: () => void }
export type Town = { drag: (px: number) => void; lean: (x: number) => void; focus: (match: ((type: PropertyType) => boolean) | null) => void; play: (on: boolean) => void; show: (on: boolean) => void; dispose: () => void }

/** One block with half a road on each side, in metres of the model. */
const PITCH = 14
const REACH = 8
/** Blocks for listings, best place first. Seen from the front they stand clear of one another. */
const SPOTS = [[0, 0], [-1, -1], [1, -1], [-1, 1], [-2, 0], [2, -2]] as const
const INTRO_S = 3.4

const settle = (t: number) => { const p = MathUtils.clamp(t, 0, 1) - 1; return 1 + 2.2 * p ** 3 + 1.2 * p ** 2 }

type Look = { dark: boolean; sky: Color; low: Color; glow: Color; walls: Color[]; roof: Color; glass: Color; leaf: Color; ground: Color; tiles: Color[]; road: string; pave: string; grass: string; line: string }
/** Grass and trees of each land: by day, by night. */
const GRASS: Record<Land, [string, string]> = { city: ['#cfe0c4', '#0f2222'], mountains: ['#b7d3a0', '#11261f'], peaks: ['#c3d8b4', '#152b26'], valley: ['#a6cf8c', '#10281d'], forest: ['#9cc587', '#0e241b'], desert: ['#edd2a0', '#2b2119'] }
const LEAF: Record<Land, [string, string]> = { city: ['#7fae7c', '#12382f'], mountains: ['#557f66', '#12342c'], peaks: ['#4f7a66', '#12332e'], valley: ['#6fa866', '#143b2b'], forest: ['#4f8a5c', '#103527'], desert: ['#98a468', '#2c3524'] }
const TILES: Record<Land, [string[], string[]]> = {
  city: [['#d99b7c', '#b9c3c8', '#e0b08e'], ['#3a2b30', '#2b3340', '#42302c']], mountains: [['#c0563f', '#5f8f86', '#8d9ba5'], ['#4a2a28', '#23403e', '#2b3642']],
  peaks: [['#a85a44', '#7d5a48', '#56707e'], ['#422a28', '#33292a', '#22323d']],
  valley: [['#d08a62', '#c4694c', '#d9b08a'], ['#43302c', '#482c26', '#453a30']], forest: [['#8a6a50', '#a5795a', '#6f7d70'], ['#33281f', '#3d2e24', '#29332c']], desert: [['#e2bd86', '#d8ab70', '#edd0a0'], ['#4a3728', '#433121', '#54402f']],
}
function readLook(host: Element, land: Land, weather: Weather): Look {
  const css = getComputedStyle(host)
  const of = (name: string) => new Color(css.getPropertyValue(name).trim())
  const dark = getComputedStyle(document.documentElement).colorScheme === 'dark'
  const n = dark ? 1 : 0
  const [grass, leaf] = [new Color(GRASS[land][n]), new Color(LEAF[land][n])]
  const straw = new Color(dark ? '#2a2618' : '#dccb93')
  const white = new Color(dark ? '#5d7488' : '#fbfdff')
  const dry = { clear: 0, rain: 0, snow: 0, mist: 0, hot: 0.45, dry: 0.8 }[weather]
  if (land !== 'desert') { grass.lerp(straw, dry); leaf.lerp(new Color(dark ? '#38331f' : '#b09a55'), dry * 0.75) }
  if (weather === 'rain') { grass.lerp(new Color(dark ? '#0c2a1c' : '#8cbf83'), 0.4); leaf.multiplyScalar(0.88) }
  const roofs = TILES[land][n].map((c) => new Color(c))
  if (weather === 'snow') { grass.lerp(white, 0.9); leaf.lerp(white, 0.52); for (const c of roofs) c.lerp(white, 0.86) }
  const base = land === 'desert' ? (dark ? { road: '#1c1612', pave: '#3a2d22', line: '#7d6a55' } : { road: '#d3ba91', pave: '#f4e3c2', line: '#fdf5e4' }) : dark ? { road: '#0b131c', pave: '#1a2836', line: '#5f7b8c' } : { road: '#aebcc4', pave: '#e9eef0', line: '#ffffff' }
  if (weather === 'rain') base.road = dark ? '#0d1a26' : '#8496a2'
  if (weather === 'snow') Object.assign(base, dark ? { road: '#2b3c4c', pave: '#4b6072' } : { road: '#c3d0d9', pave: '#ffffff' })
  const roof = new Color(land === 'desert' ? (dark ? '#4a3a2b' : '#ecd6ad') : dark ? '#1b2a38' : '#dfe6e8')
  if (weather === 'snow') roof.lerp(white, 0.85)
  return {
    dark, glow: of('--glow'), low: of('--sky-low'), sky: of('--sky'), glass: new Color(dark ? '#16283a' : '#8fb4c8'), roof, leaf, ground: grass, grass: `#${grass.getHexString()}`, tiles: roofs, ...base,
    walls: (land === 'desert' ? (dark ? ['#3a2c24', '#443328', '#33271f', '#4c3a2c'] : ['#f3dfbd', '#e8cda1', '#f8ead2', '#dfbf92']) : dark ? ['#1d2c3c', '#223447', '#192735', '#2a3a4c'] : ['#ffffff', '#fbf3e6', '#f1f5f6', '#f7e9dc']).map((c) => new Color(c)),
  }
}

/** One block from above. It is laid side by side over the whole ground. */
function groundPicture(look: Look) {
  const n = 512
  const c = Object.assign(document.createElement('canvas'), { width: n, height: n })
  const g = c.getContext('2d')!
  const m = n / PITCH
  g.fillStyle = look.road; g.fillRect(0, 0, n, n)
  g.fillStyle = look.pave; g.beginPath(); g.roundRect(1.5 * m, 1.5 * m, 11 * m, 11 * m, 0.7 * m); g.fill()
  g.fillStyle = look.grass; g.beginPath(); g.roundRect(2.05 * m, 2.05 * m, 9.9 * m, 9.9 * m, 0.4 * m); g.fill()
  g.fillStyle = look.line
  for (let i = 0; i < 6; i++) { const at = (2.4 + i * 1.75) * m; g.fillRect(at, 0, 0.8 * m, 0.07 * m); g.fillRect(at, n - 0.07 * m, 0.8 * m, 0.07 * m); g.fillRect(0, at, 0.07 * m, 0.8 * m); g.fillRect(n - 0.07 * m, at, 0.07 * m, 0.8 * m) }
  const t = new CanvasTexture(c)
  t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(REACH * 4 + 1, REACH * 4 + 1); t.colorSpace = SRGBColorSpace; t.anisotropy = 8
  return t
}

const WINDOWS = {
  vertexHead: 'attribute vec3 aInfo; varying vec3 vAt, vFace; flat varying vec3 vInfo;\n#include <common>',
  vertexBody: '#include <begin_vertex>\n vInfo = aInfo; vFace = normal; vAt = position * vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));',
  fragmentHead: `uniform vec3 uGlass, uLamp, uGlow; uniform float uNight; varying vec3 vAt, vFace; flat varying vec3 vInfo;
    float band(float x, float a, float b, float w) { return clamp((x - a) / w + .5, 0., 1.) * clamp((b - x) / w + .5, 0., 1.); }
    #include <common>`,
  // aInfo: a number of its own, the kind of front (0 none, 1 windows, 2 all glass, 3 bands), and how strongly a listing is lit.
  fragmentColor: `#include <color_fragment>
    float side = 1. - step(.5, abs(vFace.y)), pane = 0., bulb = 0.;
    if (side > .5 && vInfo.y > .5) {
      vec2 size = vInfo.y > 2.5 ? vec2(3.2, 1.05) : vInfo.y > 1.5 ? vec2(.62, 1.1) : vec2(.95, 1.05);
      vec2 cell = vec2(abs(vFace.x) > .5 ? vAt.z : vAt.x, vAt.y) / size + vec2(.5, .02), f = fract(cell), w = max(fwidth(cell), 1e-4);
      vec4 edge = vInfo.y > 2.5 ? vec4(.02, .98, .3, .82) : vInfo.y > 1.5 ? vec4(.07, .93, .06, .94) : vec4(.22, .78, .24, .8);
      float even = (edge.y - edge.x) * (edge.w - edge.z);
      pane = mix(band(f.x, edge.x, edge.y, w.x) * band(f.y, edge.z, edge.w, w.y), even, smoothstep(.45, 1.1, max(w.x, w.y)));
      float luck = fract(sin(dot(floor(cell) + floor(vInfo.x * 91.), vec2(12.9898, 78.233))) * 43758.5453);
      bulb = pane * step(mix(.62, .25, vInfo.z), luck) * (.45 + .55 * fract(luck * 17.));
    }
    diffuseColor.rgb = mix(diffuseColor.rgb, uGlow, vInfo.z * mix(.12, .16, uNight));
    diffuseColor.rgb = mix(diffuseColor.rgb, uGlass, pane);`,
  fragmentRough: '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, .12, pane);',
  fragmentMetal: '#include <metalnessmap_fragment>\n metalnessFactor = mix(metalnessFactor, .55, pane);',
  fragmentGlow: `#include <emissivemap_fragment>
    totalEmissiveRadiance += uLamp * bulb * mix(.0, 1., uNight) + uLamp * bulb * vInfo.z * .5 + uGlow * vInfo.z * (.03 + .07 * uNight) * (1. - pane);`,
}

/** The town: built once, drawn only while something moves and somebody can see it. */
export function startTown(host: HTMLElement, { items, calm, rest, gap, avoid, onFail, onReady }: Options): Town {
  const around = host.closest<HTMLElement>('[data-land]')?.dataset
  const land = isLand(around?.land) ? around.land : 'city'
  const weather = isWeather(around?.weather) ? around.weather : 'clear'
  const phone = matchMedia('(max-width: 640px)').matches
  const renderer = new WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(devicePixelRatio, phone ? 1.75 : 1.6))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  const canvas = renderer.domElement
  canvas.setAttribute('aria-hidden', 'true')
  canvas.className = 'town-canvas absolute inset-0 size-full'
  host.prepend(canvas)

  const scene = new Scene()
  const camera = new PerspectiveCamera(44, 1, 1, 700)
  const rubbish: { dispose: () => void }[] = [renderer]
  const keep = <T extends { dispose: () => void }>(x: T) => { rubbish.push(x); return x }
  const uniforms = { uGlass: { value: new Color() }, uLamp: { value: new Color('#ffcf87') }, uGlow: { value: new Color() }, uNight: { value: 0 } }

  // Sky
  const skyLook = { uSky: { value: new Color() }, uLow: { value: new Color() }, uGlow: { value: new Color() }, uNight: { value: 0 }, uSunny: { value: 1 }, uSun: { value: new Vector3() } }
  const skyMaterial = keep(new ShaderMaterial({
    side: BackSide, depthWrite: false, fog: false, uniforms: skyLook,
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform vec3 uSky, uLow, uGlow, uSun; uniform float uNight, uSunny; varying vec3 vDir;
      void main() { vec3 d = normalize(vDir); float up = max(d.y, 0.);
        vec3 c = mix(uLow, uSky, smoothstep(0., .34, up));
        float near = max(dot(d, uSun), 0.);
        c += mix(vec3(1., .86, .62) * uSunny * (pow(near, 14.) * .16 + pow(near, 260.) * .5), (vec3(1., .5, .24) * pow(near, 5.) * .26 + uGlow * pow(near, 3.) * .05) * (1. - smoothstep(0., .3, up)), uNight);
        vec2 grid = vec2(atan(d.x, d.z) * 90., d.y * 110.); vec2 cell = floor(grid); float luck = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
        c += uNight * min(uSunny, 1.) * step(.965, luck) * smoothstep(.32, .0, length(fract(grid) - .5)) * smoothstep(.1, .3, up) * .7 * fract(luck * 91.);
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  }))
  const dome = new Mesh(keep(new SphereGeometry(450, 32, 20)), skyMaterial)
  scene.add(dome)
  const fog = new Fog(0xffffff, 70, 190)
  scene.fog = fog

  // Light
  const sun = new DirectionalLight(0xffffff, 1)
  sun.position.set(-46, 58, -8)
  sun.castShadow = true
  sun.shadow.mapSize.setScalar(phone ? 1536 : 2048)
  Object.assign(sun.shadow.camera, { left: -62, right: 62, top: 62, bottom: -62, near: 1, far: 190 })
  sun.shadow.normalBias = 0.12
  const air = new HemisphereLight(0xffffff, 0xffffff, 1)
  scene.add(sun, air)

  // Ground
  const groundMaterial = keep(new MeshStandardMaterial(weather === 'rain' ? { roughness: 0.34, metalness: 0.12 } : { roughness: 0.95 }))
  const size = (REACH * 4 + 1) * PITCH
  const ground = new Mesh(keep(new PlaneGeometry(size, size)), groundMaterial)
  ground.rotation.x = -Math.PI / 2
  ground.receiveShadow = true
  scene.add(ground)

  // What lies round it, and what falls on it
  const haze = { value: new Color() }
  const terrain = land === 'city' ? null : keep(makeTerrain(land, weather, haze))
  const clouds = keep(makeClouds(weather, haze))
  const river = land === 'valley' ? keep(makeRiver(-3 * PITCH, PITCH, REACH)) : null
  const fall = weather === 'rain' || weather === 'snow' || weather === 'mist' ? keep(makeFall(weather, phone)) : null
  fall?.dots(renderer.getPixelRatio())
  const nature = [terrain, clouds, river, fall].filter((x) => x !== null)
  for (const x of nature) scene.add(x.mesh)

  // What stands on it
  type Part = { x: number; y: number; z: number; w: number; h: number; d: number; front: number; seed: number; shade: number; item: number; wait: number; base: number }
  const parts: Part[] = []
  const roofs: Part[] = []
  const trees: { x: number; z: number; s: number; wait: number; base: number }[] = []
  const home = new Map(items.slice(0, SPOTS.length).map((_, i) => [SPOTS[i]!.join(), i]))
  const waitOf = (x: number, z: number) => Math.hypot(x, z) / 75
  // A town on a mountain climbs it in terraces; `base` is the terrace the next buildings stand on.
  let base = 0
  const put = (list: Part[], x: number, z: number, w: number, d: number, h: number, front: number, y = 0, item = -1) => list.push({ x, y, z, w, d, h, front, seed: chance(x, z, h), shade: chance(z, x), item, wait: waitOf(x, z), base })
  const bare = land === 'desert' ? 0.72 : weather === 'dry' ? 0.4 : 0
  const plant = (x: number, z: number, s: number) => { if (chance(x, z, 77) >= bare) trees.push({ x, z, s, wait: waitOf(x, z) + 0.15, base }) }
  const wood = (x: number, z: number, n: number, y = false) => { for (let k = 0; k < n; k++) { const [a, b] = [x + (chance(x, z, k) - 0.5) * 13, z + (chance(z, x, k + 20) - 0.5) * 13]; if (y) base = heightAt(land, a, b) - 0.6; plant(a, b, 0.8 + chance(x, k, z) * 0.9) } }
  const tower = (x: number, z: number, w: number, d: number, h: number, front: number, item = -1) => {
    put(parts, x, z, w, d, h, front, 0, item)
    if (h > 9) { put(parts, x, z, w + 0.5, d + 0.5, 1.5, 0, 0, item); put(parts, x, z, w * 0.5, d * 0.5, 0.9, 0, h, item); put(parts, x, z, w + 0.24, d + 0.24, 0.24, 0, h - 0.1, item) } else put(parts, x, z, w + 0.2, d + 0.2, 0.2, 0, h - 0.05, item)
  }
  for (let i = -REACH; i <= REACH; i++) for (let j = -REACH; j <= REACH; j++) {
    const [x, z] = [i * PITCH, j * PITCH]
    // How far behind the middle, as the visitor first sees it. The tall ones stand there and make the skyline.
    const back = -(i * Math.sin(AZIMUTH) + j * Math.cos(AZIMUTH))
    if (back < -5.5) continue
    const item = home.get(`${i},${j}`)
    base = 0
    if (land !== 'city' && item === undefined) {
      if (land === 'valley' && j === -3) continue
      if (heightAt(land, x, z) > 0.7) { if (land !== 'desert') wood(x, z, land === 'forest' ? (phone ? 7 : 13) : phone ? 4 : 7, true); continue }
      if (land === 'forest' && back > 0.4 && chance(i, j, 9) < 0.5) { wood(x, z, phone ? 12 : 20); continue }
      if (land === 'mountains' && back >= 1.7) { const up = (back - 1.2) * 2.7; put(parts, x, z, 12.4, 12.4, up, 0, 0, -2); put(parts, x, z, 11.6, 11.6, 0.25, 0, up, -3); base = up }
    }
    if (item !== undefined) {
      const type = items[item]!.type
      SHAPES[type].forEach(([l, t, w, d, h]) => tower(x + (l + w / 2 - 50) / 10, z + (t + d / 2 - 50) / 10, w / 10, d / 10, h / 10, type === 'warehouse' ? 0 : type === 'office' ? 2 : 1, item))
      if (heightOf(type) < 100) for (const [a, b] of [[-4.6, 4.7], [4.6, 4.7], [4.7, -4.7]] as const) plant(x + a, z + b, 0.75)
      continue
    }
    const luck = chance(i, j, 5)
    if (luck < 0.13 || (back < 1 && back > -1.5 && Math.abs(i) + Math.abs(j) > 1 && luck < 0.3)) {
      for (let k = 0; k < 11; k++) plant(x + (chance(i, j, k) - 0.5) * 9, z + (chance(j, i, k + 20) - 0.5) * 9, 0.7 + chance(i, k, j) * 0.7)
    } else if (back < 1.7 || (land !== 'city' && luck < 0.72)) {
      for (const [a, b] of [[-2.5, -2.5], [2.5, -2.5], [-2.5, 2.5], [2.5, 2.5]] as const) {
        const r = chance(x + a, z + b)
        if (r < 0.16) { plant(x + a, z + b, 1.2); plant(x + a + 1.4, z + b + 0.8, 0.8); continue }
        const [w, d, h] = [2.9 + r, 3.3 + chance(a, x, z) * 0.6, (r > 0.72 ? 3.2 : 2.15) * (land === 'desert' ? 1 + chance(z, a, x) * 0.7 : 1)]
        put(parts, x + a, z + b, w, d, h, 1)
        if (land !== 'desert' && (r < 0.62 || land === 'mountains')) put(roofs, x + a, z + b, w + 0.5, d + 0.5, 1.25, 0, h); else put(parts, x + a, z + b, w + 0.24, d + 0.24, 0.2, 0, h)
        plant(x + a + (a > 0 ? 2.2 : -2.2), z + b, 0.55)
      }
    } else {
      // The skyline swells to the right of the words and stays low behind them.
      const right = i * Math.cos(AZIMUTH) - j * Math.sin(AZIMUTH)
      const tall = (4.5 + Math.min(back, 5) * 1.9) * (phone ? 0.8 : MathUtils.clamp(0.8 + right * 0.13, 0.42, 1.25)) * (land === 'city' ? 1.08 : 0.5)
      const count = luck > 0.62 ? 1 : 2
      for (let k = 0; k < count; k++) {
        const r = chance(i, j, k + 40)
        const h = tall * (0.55 + r * 1.15)
        const front = land === 'city' ? 1 + Math.floor(chance(j, i, k + 60) * 3) : 1
        if (count === 1) { tower(x, z, 7.4, 7, h * 0.72, front); tower(x, z, 5, 4.8, h * 1.12, front) } else tower(x + (k ? 2.7 : -2.7), z + (r - 0.5) * 2.4, 4.3, 5.4 + r * 2, h, front)
      }
      plant(x + 4.8, z + 4.8, 0.7); plant(x - 4.8, z + 4.8, 0.7)
    }
  }

  const windowed = keep(new MeshStandardMaterial({ roughness: 0.82, metalness: 0 }))
  windowed.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms)
    s.vertexShader = s.vertexShader.replace('#include <common>', WINDOWS.vertexHead).replace('#include <begin_vertex>', WINDOWS.vertexBody)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', WINDOWS.fragmentHead).replace('#include <color_fragment>', WINDOWS.fragmentColor).replace('#include <roughnessmap_fragment>', WINDOWS.fragmentRough).replace('#include <metalnessmap_fragment>', WINDOWS.fragmentMetal).replace('#include <emissivemap_fragment>', WINDOWS.fragmentGlow)
  }
  const cube = keep(new BoxGeometry(1, 1, 1).translate(0, 0.5, 0))
  const info = new InstancedBufferAttribute(new Float32Array(parts.flatMap((p) => [p.seed, p.front, 0])), 3)
  info.setUsage(DynamicDrawUsage)
  cube.setAttribute('aInfo', info)
  const boxes = keep(new InstancedMesh(cube, windowed, parts.length))
  // A roof with a ridge.
  const gable = keep(new BufferGeometry())
  const [A, B, C, D, E, F] = [[-0.5, 0, 0.5], [0.5, 0, 0.5], [0.5, 0, -0.5], [-0.5, 0, -0.5], [0, 1, 0.5], [0, 1, -0.5]] as const
  gable.setAttribute('position', new BufferAttribute(new Float32Array([A, B, E, C, D, F, B, C, F, B, F, E, D, A, E, D, E, F].flat()), 3))
  gable.computeVertexNormals()
  const roofMaterial = keep(new MeshStandardMaterial({ roughness: 0.9 }))
  const tops = keep(new InstancedMesh(gable, roofMaterial, roofs.length))
  const leafMaterial = keep(new MeshStandardMaterial({ roughness: 1, flatShading: true }))
  const crowns = keep(new InstancedMesh(keep(land === 'mountains' || land === 'peaks' || land === 'forest' ? firShape() : new IcosahedronGeometry(1, 1)), leafMaterial, trees.length))
  for (const m of [boxes, tops, crowns]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m) }

  // Each listing: a lit edge round its lot, a beam into the sky, and a ring that spreads.
  const flat = keep(new BoxGeometry(1, 1, 1))
  const beamShape = keep(new BoxGeometry(9.6, 1, 9.6, 1, 1, 1).translate(0, 0.5, 0))
  const lots = items.slice(0, SPOTS.length).map((item, i) => {
    const [x, z] = [SPOTS[i]![0] * PITCH, SPOTS[i]![1] * PITCH]
    const edge = keep(new MeshBasicMaterial({ transparent: true }))
    const wash = keep(new MeshBasicMaterial({ transparent: true, depthWrite: false }))
    const beam = keep(new ShaderMaterial({
      transparent: true, depthWrite: false, side: DoubleSide, uniforms: { uGlow: { value: new Color() }, uOn: { value: 1 } },
      vertexShader: 'varying float vUp; varying float vCap; void main() { vUp = position.y; vCap = abs(normal.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'uniform vec3 uGlow; uniform float uOn; varying float vUp, vCap; void main() { if (vCap > .5) discard; gl_FragColor = vec4(uGlow, pow(1. - vUp, 2.2) * uOn);\n#include <colorspace_fragment>\n}',
    }))
    const ringMaterial = keep(new MeshBasicMaterial({ transparent: true, depthWrite: false, side: DoubleSide }))
    const pieces: Mesh[] = []
    const add = (g: BufferGeometry, m: Material) => { const p = new Mesh(g, m); pieces.push(p); scene.add(p); return p }
    for (const [dx, dz, w, d] of [[0, -4.9, 10, 0.22], [0, 4.9, 10, 0.22], [-4.9, 0, 0.22, 10], [4.9, 0, 0.22, 10]] as const) { const e = add(flat, edge); e.position.set(x + dx, 0.2, z + dz); e.scale.set(w, 0.3, d) }
    if (item.type === 'plot') for (const [dx, dz] of [[-4.9, -4.9], [4.9, -4.9], [4.9, 4.9], [-4.9, 4.9]] as const) { const e = add(flat, edge); e.position.set(x + dx, 1.1, z + dz); e.scale.set(0.34, 2.2, 0.34) }
    const floor = add(flat, wash); floor.position.set(x, 0.05, z); floor.scale.set(9.8, 0.08, 9.8)
    const light = add(beamShape, beam); light.position.set(x, 0.1, z)
    const ring = add(keep(new RingGeometry(0.965, 1, 64)), ringMaterial); ring.position.set(x, 0.12, z); ring.rotation.x = -Math.PI / 2
    const high = heightOf(item.type) / 10
    light.scale.y = high + 13
    return { item, on: 1, want: 1, edge, wash, beam, ring, ringMaterial, at: new Vector3(x, high + 1.6, z), width: 0, height: 0, lift: 0 }
  })

  // Traffic
  const CARS = phone ? 46 : 84
  const cars = keep(new InstancedMesh(keep(new BoxGeometry(1.15, 0.5, 0.6).translate(0, 0.32, 0)), keep(new MeshStandardMaterial({ roughness: 0.4 })), CARS))
  const lampShape = keep(new ConeGeometry(0.5, 4.2, 12, 1, true).rotateZ(Math.PI / 2).translate(2.7, 0.3, 0))
  const lampMaterial = keep(new MeshBasicMaterial({ color: '#ffdf9e', transparent: true, opacity: 0.4, blending: AdditiveBlending, depthWrite: false }))
  const lamps = keep(new InstancedMesh(lampShape, lampMaterial, CARS))
  const paint = ['#ffffff', '#d8dee2', '#3a4a56', '#c9d3d8']
  const drive = Array.from({ length: CARS }, (_, i) => ({ lane: Math.round(chance(i, 1) * 8) - 4, along: chance(i, 2) * 150 - 75, speed: 3.5 + chance(i, 3) * 4, across: i % 2 === 0, way: chance(i, 4) > 0.5 ? 1 : -1 }))
  drive.forEach((_, i) => cars.setColorAt(i, new Color(paint[i % 4])))
  cars.frustumCulled = lamps.frustumCulled = false
  scene.add(cars, lamps)

  const put3 = new Matrix4(); const at = new Vector3(); const big = new Vector3(); const turned = new Quaternion(); const UP = new Vector3(0, 1, 0)
  const straight = new Quaternion()
  const grow = (time: number) => {
    const of = (wait: number) => (time >= INTRO_S ? 1 : Math.max(0.001, settle((time - 0.25 - wait) / 1.15)))
    const place = (mesh: InstancedMesh, list: Part[]) => {
      list.forEach((p, i) => { const g = of(p.wait); mesh.setMatrixAt(i, put3.compose(at.set(p.x, p.base + p.y * g, p.z), straight, big.set(p.w, p.h * g, p.d))) })
      mesh.instanceMatrix.needsUpdate = true
    }
    place(boxes, parts); place(tops, roofs)
    trees.forEach((p, i) => { const g = of(p.wait) * p.s; crowns.setMatrixAt(i, put3.compose(at.set(p.x, p.base + 1.15 * g, p.z), straight, big.set(0.95 * g, 1.2 * g, 0.95 * g))) })
    crowns.instanceMatrix.needsUpdate = true
    renderer.shadowMap.needsUpdate = true
  }
  renderer.shadowMap.autoUpdate = false
  const moveCars = (time: number) => {
    drive.forEach((c, i) => {
      const run = ((((c.along + time * c.speed * c.way + 75) % 150) + 150) % 150) - 75
      const side = (c.lane + 0.5) * PITCH + 0.62 * c.way * (c.across ? 1 : -1)
      turned.setFromAxisAngle(UP, c.across ? (c.way > 0 ? 0 : Math.PI) : c.way > 0 ? -Math.PI / 2 : Math.PI / 2)
      put3.compose(c.across ? at.set(run, 0, side) : at.set(side, 0, run), turned, big.setScalar(1))
      cars.setMatrixAt(i, put3); lamps.setMatrixAt(i, put3)
    })
    cars.instanceMatrix.needsUpdate = lamps.instanceMatrix.needsUpdate = true
  }

  let look = readLook(host, land, weather)
  let reflection: { dispose: () => void } | null = null
  const dress = () => {
    look = readLook(host, land, weather)
    const { dark, glow, low, sky } = look
    fog.color.copy(low); haze.value.copy(low).lerp(sky, 0.45)
    skyLook.uSky.value.copy(sky); skyLook.uLow.value.copy(low); skyLook.uGlow.value.copy(glow); skyLook.uNight.value = dark ? 1 : 0
    skyLook.uSun.value.set(-0.62, dark ? 0.02 : 0.24, -0.75).normalize()
    uniforms.uGlass.value.copy(look.glass); uniforms.uGlow.value.copy(glow); uniforms.uNight.value = dark ? 1 : weather === 'rain' ? 0.45 : weather === 'mist' ? 0.25 : 0
    const light = { clear: 1, hot: 1.22, dry: 1.08, rain: 0.42, mist: 0.55, snow: 0.72 }[weather]
    skyLook.uSunny.value = { clear: 1, hot: 2.4, dry: 1.3, rain: 0, mist: 0.25, snow: 0.35 }[weather]
    sun.color.set(dark ? '#a9c6ff' : weather === 'hot' ? '#ffd596' : weather === 'rain' || weather === 'snow' || weather === 'mist' ? '#eef4fa' : '#ffe9c9'); sun.intensity = (dark ? 0.9 : 2.5) * light
    air.color.set(dark ? '#4d6f96' : '#e6f2fa'); air.groundColor.set(dark ? '#0c1420' : '#d9d2c4'); air.intensity = (dark ? 0.9 : 1.05) * (weather === 'rain' || weather === 'mist' ? 1.45 : 1)
    groundMaterial.map?.dispose()
    groundMaterial.map = groundPicture(look); groundMaterial.needsUpdate = true
    const stone = new Color(dark ? '#243240' : '#b8bdb9')
    for (const x of nature) x.paint({ dark, leaf: look.leaf, grass: look.ground, low, weather, land })
    parts.forEach((p, i) => boxes.setColorAt(i, p.item === -2 ? stone : p.item === -3 ? look.ground : p.item >= 0 || p.front > 0 ? look.walls[Math.floor(p.shade * 4)]! : look.roof))
    roofs.forEach((p, i) => tops.setColorAt(i, look.tiles[Math.floor(p.shade * 3)]!))
    trees.forEach((p, i) => crowns.setColorAt(i, new Color(look.leaf).multiplyScalar(0.82 + chance(p.x, p.z) * 0.36)))
    for (const m of [boxes, tops, crowns]) if (m.instanceColor) m.instanceColor.needsUpdate = true
    for (const l of lots) {
      l.edge.color.copy(glow); l.wash.color.copy(glow); l.ringMaterial.color.copy(glow); l.beam.uniforms.uGlow!.value.copy(glow)
      l.beam.blending = dark ? AdditiveBlending : NormalBlending
      l.beam.needsUpdate = true
    }
    lamps.visible = dark
    // Glass shows the sky it stands under.
    const maker = new PMREMGenerator(renderer)
    const outside = new Scene().add(new Mesh(dome.geometry, skyMaterial))
    reflection?.dispose()
    const made = maker.fromScene(outside, 0, 1, 1000)
    scene.environment = made.texture; scene.environmentIntensity = dark ? 0.7 : 0.55
    reflection = made
    maker.dispose()
  }

  // Where the camera is
  let [turn, turnTo, leanTo] = [0, 0, 0]
  let close = 1
  let closeTo = 1
  let distance = 100
  const HOME = new Vector3(-3, 3, -3)
  const aim = HOME.clone()
  const aimTo = HOME.clone()
  const stand = (time: number) => {
    const p = calm ? 1 : 1 - (1 - MathUtils.clamp(time / INTRO_S, 0, 1)) ** 4
    const a = AZIMUTH + turn - (1 - p) * 1.15
    const up = MathUtils.lerp(1.12, land === 'city' ? (phone ? 0.29 : 0.25) : phone ? 0.17 : 0.215, p)
    const r = distance * close * MathUtils.lerp(1.75, 1, p)
    camera.position.set(aim.x + Math.sin(a) * Math.cos(up) * r, aim.y + Math.sin(up) * r, aim.z + Math.cos(a) * Math.cos(up) * r)
    camera.lookAt(aim)
    camera.updateMatrixWorld()
  }
  let [width, height] = [0, 0]
  let walls: { l: number; t: number; r: number; b: number }[] = []
  const fit = () => {
    const box = host.getBoundingClientRect()
    if (box.width === 0 || box.height === 0) return
    width = box.width; height = box.height
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    // The town's middle goes where the page has left room for it.
    const room = gap?.getBoundingClientRect()
    const beside = matchMedia('(min-width: 1024px)').matches && gap !== null
    const left = gap?.getAttribute('data-town-gap') === 'left'
    const [fx, fy] = [beside ? (left ? 0.34 : 0.66) : 0.5, room && room.height > 0 && !beside ? (room.top + room.height * (land === 'city' ? 0.62 : 0.74) - box.top) / height : room && beside && !left ? Math.min(0.6, (room.bottom - box.top) / height - 0.15) : 0.6]
    camera.setViewOffset(width, height, width * (0.5 - fx), height * (0.5 - fy), width, height)
    // Wide enough for the listings on every screen.
    const wide = beside ? 82 : width < 640 ? 52 : 66
    distance = wide / (2 * Math.tan((camera.fov * Math.PI) / 360) * camera.aspect)
    distance = MathUtils.clamp(distance, 52, 170)
    fog.near = distance * (weather === 'mist' ? 0.72 : weather === 'rain' ? 0.8 : land === 'city' ? 0.95 : 1.25); fog.far = distance + (land === 'city' ? 115 : 270) * (weather === 'mist' ? 0.45 : weather === 'rain' ? 0.85 : 1)
    fall?.span((height * renderer.getPixelRatio()) / (2 * Math.tan((camera.fov * Math.PI) / 360)))
    walls = avoid.map((e) => e.getBoundingClientRect()).map((r) => ({ l: r.left - box.left, t: r.top - box.top, r: r.right - box.left, b: r.bottom - box.top }))
    for (const l of lots) if (l.item.tag) { l.width = l.item.tag.offsetWidth; l.height = (l.item.tag.firstElementChild as HTMLElement).offsetHeight }
  }
  const point = new Vector3()
  const nameThem = (time: number) => {
    const taken = [...walls]
    for (const l of lots) {
      const tag = l.item.tag
      if (!tag) continue
      point.copy(l.at).project(camera)
      const [pole, y] = [((point.x + 1) / 2) * width, ((1 - point.y) / 2) * height]
      // On a narrow screen the name moves in from the edge and its pole stays where it was.
      const half = l.width / 2
      const x = pole > 12 && pole < width - 12 ? MathUtils.clamp(MathUtils.clamp(pole, half + 6, width - half - 6), pole - half + 16, pole + half - 16) : pole
      const room = (lift: number) => {
        const me = { l: x - l.width / 2 - 4, t: y - 20 - lift - l.height - 4, r: x + l.width / 2 + 4, b: y - 20 - lift }
        return me.l > 0 && me.r < width && me.t > 0 && !taken.some((o) => me.l < o.r && me.r > o.l && me.t < o.b && me.b > o.t) ? me : null
      }
      // A name that would lie on another one goes up on a longer pole.
      const lift = l.want > 0 && time > INTRO_S * 0.62 ? [0, 34, 68, 102, -44, -88, -132].find((n) => room(n)) : undefined
      const free = lift !== undefined
      if (free) { taken.push(room(lift)!); l.lift += (lift - l.lift) * (calm || l.lift === 0 ? 1 : 0.2); if (Math.abs(lift - l.lift) > 0.5) dirty = true }
      tag.style.setProperty('--off', `${(pole - x).toFixed(1)}px`)
      // Below its own top the name simply lies on the building.
      const down = Math.max(0, -20 - l.lift)
      tag.style.setProperty('--pole', `${Math.max(0, 20 + l.lift)}px`)
      tag.style.transform = `translate(${x.toFixed(1)}px, ${(y + down).toFixed(1)}px) translate(-50%, -100%)`
      tag.dataset.on = String(free)
    }
  }

  let [prepared, gone] = [false, false]
  let [time, clock, playing, seen, frame, slow, dirty] = [calm ? INTRO_S : 0, 0, !calm, true, 0, 0, true]
  let grown = false
  const draw = () => {
    if (!grown) { grow(time); grown = time >= INTRO_S }
    const lit = MathUtils.clamp((time - 1.5) / 1.2, 0, 1)
    lots.forEach((l) => {
      const s = l.on * lit
      l.edge.opacity = 0.15 + 0.85 * s; l.wash.opacity = 0.22 * s; l.beam.uniforms.uOn!.value = (look.dark ? 0.24 : 0.22) * s
      const pulse = calm ? 0.35 : (clock * 0.34 + l.at.x * 0.03 + 10) % 1
      l.ring.scale.setScalar(7 + pulse * 6); l.ringMaterial.opacity = (1 - pulse) * 0.75 * s
    })
    parts.forEach((p, i) => { if (p.item >= 0) info.setZ(i, lots[p.item]!.on * lit) })
    info.needsUpdate = true
    clouds.move(clock); fall?.move(clock); moveCars(clock); stand(time); nameThem(time)
    renderer.render(scene, camera)
  }
  let last = 0
  const step = (now: number) => {
    frame = 0
    const dt = Math.min((now - last) / 1000, 0.1)
    // After its entrance the town moves slowly, so half the pictures are enough.
    if (time >= INTRO_S && now - last < 30 && Math.abs(turnTo + leanTo - turn) < 0.002) { frame = requestAnimationFrame(step); return }
    if (last > 0 && time < INTRO_S) { if (now - last > 90) slow++; if (slow > 6) { renderer.setPixelRatio(1); fit(); time = INTRO_S; playing = false } }
    last = now
    if (time < INTRO_S) time = Math.min(INTRO_S, time + dt)
    if (rest && time >= INTRO_S) playing = false
    if (playing) clock += dt
    const ease = 1 - Math.exp(-dt * 7)
    turn += (turnTo + leanTo - turn) * ease
    close += (closeTo - close) * ease * 0.6
    aim.lerp(aimTo, ease * 0.6)
    let settled = Math.abs(turnTo + leanTo - turn) < 0.0008 && Math.abs(closeTo - close) < 0.0008 && aim.distanceTo(aimTo) < 0.02
    for (const l of lots) { l.on += (l.want - l.on) * ease; if (Math.abs(l.want - l.on) > 0.004) settled = false }
    dirty = false
    draw()
    if (playing || time < INTRO_S || !settled || dirty) wake()
  }
  const wake = () => { dirty = true; if (prepared && seen && !document.hidden && frame === 0) frame = requestAnimationFrame(step) }
  const stir = () => { if (frame === 0) last = performance.now() - 16; if (calm) { turn = turnTo; close = closeTo; aim.copy(aimTo); for (const l of lots) l.on = l.want } wake() }

  const size2 = new ResizeObserver(() => { fit(); if (width && prepared) draw() })
  const theme = () => { dress(); stir() }
  const dark = matchMedia('(prefers-color-scheme: dark)')
  const mode = new MutationObserver(theme)
  const lost = (e: Event) => { e.preventDefault(); onFail() }
  const back = () => { if (!document.hidden) stir() }
  dress(); fit()
  // The phone prepares the picture beside the page, so a tap on a link never waits for it.
  // Some never say that they are ready; then it is drawn anyway.
  void Promise.race([renderer.compileAsync(scene, camera), new Promise((done) => setTimeout(done, 5000))]).then(() => {
    if (gone) return
    prepared = true
    draw()
    requestAnimationFrame(() => { canvas.classList.add('on') })
    onReady()
    if (!calm) stir()
  }).catch(() => { if (!gone) onFail() })
  size2.observe(host); for (const e of avoid) size2.observe(e)
  dark.addEventListener('change', theme)
  mode.observe(document.documentElement, { attributes: true, attributeFilter: ['data-mode'] })
  canvas.addEventListener('webglcontextlost', lost)
  document.addEventListener('visibilitychange', back)

  return {
    drag: (px) => { turnTo = MathUtils.clamp(turnTo + px, -0.85, 0.85); stir() },
    lean: (x) => { leanTo = x * 0.07; stir() },
    focus: (wanted) => {
      // A kind that is for sale but not among the six in the town leaves the town as it is.
      const match = wanted && lots.some((l) => wanted(l.item.type)) ? wanted : null
      for (const l of lots) l.want = !match || match(l.item.type) ? 1 : 0; 
      // The camera goes to what was picked.
      const shown = lots.filter((l) => l.want > 0)
      aimTo.copy(HOME)
      if (match) aimTo.lerp(shown.reduce((sum, l) => sum.add(l.at), new Vector3()).divideScalar(shown.length).setY(4), 0.85)
      closeTo = match ? (shown.length === 1 ? 0.62 + Math.max(...shown.map((l) => l.at.y)) * 0.017 : 0.88) : 1
      stir()
     },
    play: (on) => { playing = on; stir() },
    show: (on) => { seen = on; if (on) stir(); else { cancelAnimationFrame(frame); frame = 0 } },
    dispose: () => {
      gone = true
      cancelAnimationFrame(frame); size2.disconnect(); mode.disconnect()
      dark.removeEventListener('change', theme); document.removeEventListener('visibilitychange', back); canvas.removeEventListener('webglcontextlost', lost)
      reflection?.dispose(); groundMaterial.map?.dispose(); rubbish.toReversed().forEach((x) => x.dispose()); renderer.forceContextLoss(); canvas.remove()
    },
  }
}
