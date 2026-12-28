// A slow, careful photograph: a hundred pictures, each with the sun and one piece of the sky a little elsewhere, put on top of each other. That gives soft shadows and dark corners like in life.
import * as T from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { build } from './scenes.js'

window.photo = async ({ name, dark, w, h, passes }) => {
  const { scene, g, marks, frame } = build(name, dark)
  const r = new T.WebGLRenderer({ alpha: true, preserveDrawingBuffer: true })
  r.setSize(w, h, false); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.setClearColor(0, 0); r.toneMapping = T.NoToneMapping
  scene.environment = new T.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = dark ? 0.05 : 0.2
  const box = new T.Box3().setFromObject(frame ?? g); const center = box.getCenter(new T.Vector3()); const size = box.getSize(new T.Vector3()).length()
  const camera = new T.PerspectiveCamera(22, w / h, 1, 200)
  const way = new T.Vector3(0.78, 0.74, 1).normalize()
  // As near as the whole model allows.
  const corners = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => new T.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z))
  let [near, far] = [5, 120]; const mid = center.clone()
  for (let i = 0; i < 40; i++) {
    const d = (near + far) / 2; camera.position.copy(mid).addScaledVector(way, d); camera.lookAt(mid); camera.updateMatrixWorld()
    const p = corners.map((c) => c.clone().project(camera)); const xs = p.map((q) => q.x); const ys = p.map((q) => q.y)
    const up = new T.Vector3(0, 1, 0).applyQuaternion(camera.quaternion)
    mid.addScaledVector(up, ((Math.max(...ys) + Math.min(...ys)) / 2) * d * Math.tan((11 * Math.PI) / 180) * 0.8)
    if (Math.max(...xs) < 0.94 && Math.min(...xs) > -0.94 && Math.max(...ys) - Math.min(...ys) < 1.82) far = d; else near = d
  }
  const light = (color, intensity) => { const l = new T.DirectionalLight(color, intensity); l.castShadow = true; l.shadow.mapSize.set(2048, 2048); const s = size * 0.55; Object.assign(l.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 1, far: 90 }); l.shadow.bias = -0.0004; l.shadow.normalBias = 0.025; l.target.position.copy(center); scene.add(l, l.target); return l }
  const sun = light(dark ? '#8fb2ff' : '#ffe2b8', dark ? 0.55 : 4.1); const sky = light(dark ? '#5b82c9' : '#cfe4ff', dark ? 0.55 : 1.75)
  scene.add(new T.HemisphereLight(dark ? '#30486e' : '#dcebff', dark ? '#1b1a22' : '#a88f6a', dark ? 0.32 : 0.34))
  const target = new T.WebGLRenderTarget(w, h, { type: T.FloatType, samples: 0 })
  const sum = new Float32Array(w * h * 4); const one = new Float32Array(w * h * 4)
  const halton = (i, b) => { let f = 1; let v = 0; while (i > 0) { f /= b; v += f * (i % b); i = Math.floor(i / b) } return v }
  for (let i = 1; i <= passes; i++) {
    const [a, b, c, d] = [halton(i, 2), halton(i, 3), halton(i, 5), halton(i, 7)]
    camera.setViewOffset(w, h, a - 0.5, b - 0.5, w, h)
    sun.position.copy(center).add(new T.Vector3(dark ? -0.9 : 0.95 + (a - 0.5) * 0.12, dark ? 1.1 : 1.02 + (b - 0.5) * 0.1, dark ? 0.5 : -0.12 + (c - 0.5) * 0.12).normalize().multiplyScalar(40))
    const up = Math.sqrt(1 - c * 0.93); const flat = Math.sqrt(1 - up * up); sky.position.copy(center).add(new T.Vector3(Math.cos(d * 6.2832) * flat, up, Math.sin(d * 6.2832) * flat).multiplyScalar(40))
    r.setRenderTarget(target); r.clear(); r.render(scene, camera); r.readRenderTargetPixels(target, 0, 0, w, h, one)
    for (let k = 0; k < one.length; k++) sum[k] += one[k]
  }
  // Bright things glow into the air round them.
  const px = (k) => sum[k] / passes
  const glow = new Float32Array(w * h * 3)
  if (dark) {
    const s = 4; const [gw, gh] = [Math.ceil(w / s), Math.ceil(h / s)]; let low = new Float32Array(gw * gh * 3)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) low[(Math.floor(y / s) * gw + Math.floor(x / s)) * 3 + c] += Math.max(0, px((y * w + x) * 4 + c) - 0.85) / (s * s)
    const total = new Float32Array(low.length)
    for (const rad of [2, 6, 14]) { let cur = low; for (let n = 0; n < 2; n++) for (const [dx, dy] of [[1, 0], [0, 1]]) { const out = new Float32Array(cur.length); for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) for (let c = 0; c < 3; c++) { let v = 0; for (let q = -rad; q <= rad; q++) { const X = x + dx * q; const Y = y + dy * q; if (X >= 0 && Y >= 0 && X < gw && Y < gh) v += cur[(Y * gw + X) * 3 + c] } out[(y * gw + x) * 3 + c] = v / (2 * rad + 1) } cur = out } for (let k = 0; k < total.length; k++) total[k] += cur[k] * 0.33 }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const fx = Math.min(gw - 1.001, Math.max(0, x / s - 0.5)); const fy = Math.min(gh - 1.001, Math.max(0, y / s - 0.5)); const [ix, iy] = [Math.floor(fx), Math.floor(fy)]; const [tx, ty] = [fx - ix, fy - iy]; const at = (X, Y, c) => total[(Math.min(gh - 1, Y) * gw + Math.min(gw - 1, X)) * 3 + c]; for (let c = 0; c < 3; c++) glow[(y * w + x) * 3 + c] = (at(ix, iy, c) * (1 - tx) + at(ix + 1, iy, c) * tx) * (1 - ty) + (at(ix, iy + 1, c) * (1 - tx) + at(ix + 1, iy + 1, c) * tx) * ty }
  }
  const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h; const ctx = canvas.getContext('2d'); const img = ctx.createImageData(w, h)
  const film = (x) => { x *= dark ? 1.25 : 0.8; return Math.min(1, Math.max(0, (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14))) }
  const srgb = (x) => (x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = (y * w + x) * 4; const o = ((h - 1 - y) * w + x) * 4; const a = px(k + 3); const gl = [0, 1, 2].map((c) => glow[(y * w + x) * 3 + c])
    const A = Math.min(1, Math.max(a, Math.min(0.75, Math.max(...gl) * 1.1)))
    let rgb = [0, 1, 2].map((c) => film(A > 0 ? (px(k + c) + gl[c]) / Math.max(A, 1e-3) : 0))
    const grey = rgb[0] * 0.3 + rgb[1] * 0.59 + rgb[2] * 0.11; rgb = rgb.map((v) => Math.min(1, Math.max(0, grey + (v - grey) * (dark ? 1.02 : 0.98))))
    for (let c = 0; c < 3; c++) img.data[o + c] = srgb(rgb[c]) * 255; img.data[o + 3] = A * 255
  }
  ctx.putImageData(img, 0, 0)
  camera.clearViewOffset(); camera.updateMatrixWorld()
  const flat = (p) => { const v = new T.Vector3(...p).project(camera); return [Math.round(((v.x + 1) / 2) * 1200), Math.round(((1 - v.y) / 2) * 900)] }
  const spots = marks && { front: flat(marks.front), depth: flat(marks.depth), road: flat(marks.road), corners: marks.corners.map(flat) }
  const png = canvas.toDataURL('image/png'); r.dispose(); r.forceContextLoss()
  return { png, spots }
}
window.ready = true
