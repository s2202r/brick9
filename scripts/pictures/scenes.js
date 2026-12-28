// Small models of what is for sale, made of plain shapes. render.mjs photographs them; nothing here reaches a visitor's phone.
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

let night = false
let seed = 1
const rnd = () => { const x = Math.sin(seed++ * 127.1) * 43758.5453; return x - Math.floor(x) }
const cache = new Map()
const mat = (color, o = {}) => {
  const key = color + JSON.stringify(o)
  if (!cache.has(key)) cache.set(key, new T.MeshStandardMaterial({ color, roughness: 0.82, metalness: 0, ...o }))
  return cache.get(key)
}
export const M = {
  white: () => mat('#f3efe8'), cream: () => mat('#e9d9bf'), clay: () => mat('#ab5f45'), wood: () => mat('#9a6238', { roughness: 0.6 }), dark: () => mat('#3b4247', { roughness: 0.5 }), stone: () => mat('#a7a39a'),
  grass: () => mat('#718f4b', { roughness: 1 }), soil: () => mat('#80614a', { roughness: 1 }), soil2: () => mat('#664c3a', { roughness: 1 }), path: () => mat('#d9d2c4'), road: () => mat('#4c5359', { roughness: 0.95 }), line: () => mat('#f4f1e6'),
  kerb: () => mat('#c9c7c0'), water: () => mat('#3c9db4', { roughness: 0.08, metalness: 0.1 }), steel: () => mat('#c3ccd2', { roughness: 0.35, metalness: 0.6 }), solar: () => mat('#17365f', { roughness: 0.18, metalness: 0.4 }), leaf: ['#53793f', '#648a48', '#456c38', '#76994f'],
  glass: (on) => (night && on ? new T.MeshStandardMaterial({ color: '#ffb95e', emissive: '#ffab4a', emissiveIntensity: 1.5 + rnd() * 1.1, roughness: 0.4 }) : mat(night ? '#1c3550' : '#7fb0cc', { roughness: 0.06, metalness: 0.55 })),
}
const add = (g, mesh, x, y, z) => { mesh.position.set(x, y, z); mesh.castShadow = mesh.receiveShadow = true; g.add(mesh); return mesh }
/** A box that stands on y, with slightly soft edges that catch the light. */
export const box = (g, m, x, y, z, w, h, d, r = 0.04) => add(g, new T.Mesh(r > 0 ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)) : new T.BoxGeometry(w, h, d), m), x, y + h / 2, z)
const cyl = (g, m, x, y, z, r, h, r2 = r, n = 20) => add(g, new T.Mesh(new T.CylinderGeometry(r2, r, h, n), m), x, y + h / 2, z)

/** A piece of land cut out of the ground, with its soil showing. */
function island(g, w, d) {
  box(g, M.grass(), 0, -0.35, 0, w, 0.35, d, 0.16)
  box(g, M.soil(), 0, -0.95, 0, w - 0.08, 0.72, d - 0.08, 0.14)
  box(g, M.soil2(), 0, -1.35, 0, w - 0.3, 0.55, d - 0.3, 0.2)
  for (let i = 0; i < w * d * 1.3; i++) { const [x, z] = [(rnd() - 0.5) * (w - 0.7), (rnd() - 0.5) * (d - 0.7)]; const t = add(g, new T.Mesh(new T.ConeGeometry(0.035, 0.13 + rnd() * 0.1, 4), mat(M.leaf[i % 4])), x, 0.05, z); t.rotation.y = rnd() * 3 }
}
export function tree(g, x, z, s = 1, tall = 1) {
  cyl(g, M.wood(), x, 0, z, 0.1 * s, 0.9 * s * tall, 0.07 * s, 8)
  for (let i = 0; i < 6; i++) {
    const a = (i / 5) * Math.PI * 2 + rnd()
    const r = (i === 5 ? 0.55 : 0.36 + rnd() * 0.16) * s
    const geo = new T.IcosahedronGeometry(r, 3)
    const p = geo.attributes.position
    for (let k = 0; k < p.count; k++) { const n = 1 + 0.13 * Math.sin(p.getX(k) * 13 / s + i) * Math.sin(p.getY(k) * 15 / s) * Math.sin(p.getZ(k) * 12 / s + i * 2); p.setXYZ(k, p.getX(k) * n, p.getY(k) * n, p.getZ(k) * n) }
    geo.computeVertexNormals()
    const out = i === 5 ? 0 : 0.36 * s
    add(g, new T.Mesh(geo, mat(M.leaf[(i + Math.floor(x * 7 + 50)) % 4], { roughness: 0.95 })), x + Math.cos(a) * out, 0.9 * s * tall + (i === 5 ? 0.5 : 0.12 + rnd() * 0.25) * s, z + Math.sin(a) * out)
  }
}
export function palm(g, x, z, s = 1) {
  cyl(g, mat('#a5835c'), x, 0, z, 0.09 * s, 2.3 * s, 0.06 * s, 8)
  for (let i = 0; i < 9; i++) { const l = new T.Mesh(new T.SphereGeometry(0.62 * s, 10, 6), mat(M.leaf[i % 3])); l.scale.set(1, 0.07, 0.2); const h = new T.Group(); l.position.x = 0.55 * s; h.add(l); h.rotation.set(0, (i / 9) * Math.PI * 2, -0.32 - (i % 2) * 0.28, 'YXZ'); l.castShadow = l.receiveShadow = true; h.position.set(x, 2.3 * s, z); g.add(h) }
}
const bush = (g, x, z, s = 0.3) => { for (let i = 0; i < 3; i++) add(g, new T.Mesh(new T.IcosahedronGeometry(s * (0.7 + rnd() * 0.4), 2), mat(M.leaf[i])), x + (rnd() - 0.5) * s, s * 0.45, z + (rnd() - 0.5) * s) }
const hedge = (g, x, z, w, d, h = 0.34) => box(g, mat('#55803f', { roughness: 1 }), x, 0, z, w, h, d, 0.1)

/** Wall opening on the side the camera sees: 'z' looks along +z, 'x' along +x. */
function win(g, side, x, y, z, w, h, on = rnd() > 0.28, frame = M.white()) {
  const t = 0.05
  const put = (m, a, b, ww, hh, out, dd) => (side === 'z' ? box(g, m, x + a, y + b, z + out, ww, hh, dd, 0) : box(g, m, x + out, y + b, z - a, dd, hh, ww, 0))
  put(M.glass(on), 0, 0, w, h, 0.005, 0.05)
  put(frame, 0, -t, w + t * 2, t, 0.03, 0.1); put(frame, 0, h, w + t * 2, t, 0.03, 0.1)
  put(frame, -w / 2 - t / 2, 0, t, h, 0.03, 0.1); put(frame, w / 2 + t / 2, 0, t, h, 0.03, 0.1)
  if (w > 0.5) put(frame, 0, 0, 0.035, h, 0.03, 0.07)
}
function rails(g, x, y, z, w, d, glass) {
  const m = glass ? mat('#b9dbe6', { transparent: true, opacity: 0.45, roughness: 0.05, metalness: 0.3 }) : M.steel()
  box(g, m, x, y, z + d / 2, w, 0.34, 0.03, 0); box(g, m, x + w / 2, y, z, 0.03, 0.34, d, 0)
  box(g, M.steel(), x, y + 0.34, z + d / 2, w + 0.04, 0.035, 0.05, 0); box(g, M.steel(), x + w / 2, y + 0.34, z, 0.05, 0.035, d + 0.04, 0)
}
export function car(g, x, z, color, turn = 0, y = 0) {
  const c = new T.Group()
  box(c, mat(color, { roughness: 0.25, metalness: 0.3 }), 0, 0.12, 0, 1.15, 0.24, 0.52, 0.09)
  box(c, M.glass(false), -0.04, 0.33, 0, 0.66, 0.2, 0.45, 0.08); box(c, mat(color, { roughness: 0.25, metalness: 0.3 }), -0.04, 0.5, 0, 0.54, 0.05, 0.42, 0.02)
  for (const a of [-0.35, 0.35]) for (const b of [-0.25, 0.25]) { const w = cyl(c, M.dark(), a, 0, b, 0.115, 0.09); w.rotation.x = Math.PI / 2; w.position.y = 0.12 }
  if (night) for (const b of [-0.16, 0.16]) box(c, new T.MeshStandardMaterial({ color: '#fff2c8', emissive: '#ffe9ae', emissiveIntensity: 5 }), 0.575, 0.2, b, 0.02, 0.06, 0.1, 0)
  c.position.set(x, y, z); c.rotation.y = turn; g.add(c)
}
function lamp(g, x, z, h = 1.5) {
  cyl(g, M.dark(), x, 0, z, 0.035, h, 0.025, 8)
  add(g, new T.Mesh(new T.SphereGeometry(0.1, 16, 12), night ? new T.MeshStandardMaterial({ color: '#ffd98a', emissive: '#ffc766', emissiveIntensity: 6 }) : mat('#fbf6e8')), x, h + 0.06, z)
  if (night) { const p = new T.PointLight('#ffb65c', 3.4, 5, 1.7); p.position.set(x, h, z); g.add(p) }
}
/** A road along the front (z), with kerbs and a broken line. */
function road(g, z, w, len, along = 'x') {
  const put = (m, a, y, b, l, h, d) => (along === 'x' ? box(g, m, a, y, b, l, h, d, 0) : box(g, m, b, y, a, d, h, l, 0))
  put(M.road(), 0, 0, z, len, 0.035, w)
  for (const s of [-1, 1]) put(M.kerb(), 0, 0, z + s * (w / 2 + 0.05), len, 0.08, 0.1)
  for (let a = -len / 2 + 0.4; a < len / 2 - 0.2; a += 0.9) put(M.line(), a, 0.035, z, 0.45, 0.006, 0.05)
}
function gable(g, m, x, y, z, w, d, h, over = 0.22) {
  const s = new T.Shape(); s.moveTo(-d / 2, 0); s.lineTo(d / 2, 0); s.lineTo(0, h); s.closePath()
  const end = new T.Mesh(new T.ExtrudeGeometry(s, { depth: w - 0.02, bevelEnabled: false }), M.white()); end.rotation.y = Math.PI / 2; add(g, end, x - w / 2 + 0.01, y, z)
  const len = Math.hypot(d / 2, h) + over
  for (const side of [-1, 1]) {
    const p = new T.Group(); box(p, m, 0, 0, 0, w + over * 2, 0.07, len, 0.02)
    for (let a = -w / 2 - over + 0.08; a < w / 2 + over; a += 0.17) { const r = add(p, new T.Mesh(new T.CylinderGeometry(0.05, 0.05, len, 8), m), a, 0.075, 0); r.rotation.x = Math.PI / 2 }
    p.rotation.x = side * Math.atan2(h, d / 2); p.position.set(x, y + h / 2 - over * 0.18, z + side * (d / 4 + over * 0.32)); g.add(p)
  }
  box(g, m, x, y + h - 0.0, z, w + over * 2, 0.12, 0.16, 0.05)
}
const parapet = (g, m, x, y, z, w, d, h = 0.2) => { const t = 0.09; box(g, m, x, y, z + d / 2 - t / 2, w, h, t, 0.02); box(g, m, x, y, z - d / 2 + t / 2, w, h, t, 0.02); box(g, m, x + w / 2 - t / 2, y, z, t, h, d, 0.02); box(g, m, x - w / 2 + t / 2, y, z, t, h, d, 0.02) }
const tank = (g, x, y, z) => { cyl(g, mat('#23272b', { roughness: 0.5 }), x, y, z, 0.24, 0.42, 0.24, 24); cyl(g, mat('#23272b', { roughness: 0.5 }), x, y + 0.42, z, 0.2, 0.07, 0.1, 24) }
const warm = (g, x, y, z, power = 3, far = 5) => { if (!night) return; const p = new T.PointLight('#ffac54', power, far, 1.8); p.position.set(x, y, z); g.add(p) }
const wall = (g, w, d, gateAt, gate = 1.5, front = d / 2) => {
  const m = M.white(); const h = 0.42
  box(g, m, 0, 0, -front, w, h, 0.1); box(g, m, -w / 2, 0, 0, 0.1, h, d); box(g, m, w / 2, 0, 0, 0.1, h, d)
  const l = gateAt - gate / 2 + w / 2; const r = w / 2 - gateAt - gate / 2
  box(g, m, -w / 2 + l / 2, 0, front, l, h, 0.1); box(g, m, w / 2 - r / 2, 0, front, r, h, 0.1)
  for (const x of [gateAt - gate / 2, gateAt + gate / 2]) { box(g, M.clay(), x, 0, front, 0.2, 0.72, 0.2); if (night) add(g, new T.Mesh(new T.SphereGeometry(0.07, 12, 8), new T.MeshStandardMaterial({ color: '#ffd98a', emissive: '#ffc766', emissiveIntensity: 6 })), x, 0.8, front) }
}

function villaBody(g, x = 0, z = 0) {
  const v = new T.Group(); v.position.set(x, 0, z); g.add(v)
  box(v, M.stone(), 0, 0, 0, 4.9, 0.14, 3.7, 0.03)
  box(v, M.white(), -0.5, 0.14, -0.2, 3.5, 1.35, 3); box(v, M.wood(), 1.75, 0.14, -0.55, 1, 1.35, 2.3)
  for (let i = 0; i < 11; i++) box(v, mat('#855230'), 2.262, 0.16, -1.62 + i * 0.21, 0.02, 1.3, 0.03, 0)
  box(v, M.white(), 0.3, 1.49, -0.15, 5, 0.13, 3.6, 0.03)
  box(v, M.white(), -1.05, 1.62, -0.35, 2.4, 1.25, 2.7); box(v, M.cream(), 1.05, 1.62, -0.75, 1.8, 1.25, 1.9)
  box(v, M.white(), -0.35, 2.87, -0.35, 4.5, 0.13, 3.2, 0.03); parapet(v, M.white(), -0.35, 3, -0.35, 4.2, 2.9, 0.16)
  rails(v, 1.15, 1.62, 0.55, 3.0, 2.0, true)
  // Openings in front and at the side
  win(v, 'z', -1.35, 0.32, 1.3, 1.35, 1.02, true, M.dark()); box(v, M.wood(), 0.1, 0.14, 1.31, 0.62, 1.12, 0.06, 0.01); win(v, 'z', 0.78, 0.32, 1.3, 0.5, 0.95, true, M.dark())
  win(v, 'z', -1.05, 1.8, 1.0, 1.7, 0.9, true, M.dark()); win(v, 'z', 0.95, 1.66, 0.2, 1.3, 1.05, true, M.dark())
  win(v, 'x', 1.95, 1.8, -0.75, 1.1, 0.85, true, M.dark()); win(v, 'x', 2.25, 0.4, -0.6, 1.2, 0.8, true, M.dark())
  box(v, M.dark(), 2.45, 1.32, 0.75, 1.5, 0.06, 1.2, 0.01); for (const a of [2.0, 3.1]) cyl(v, M.dark(), a, 0, 1.25, 0.035, 1.32)
  for (const a of [-1.6, -0.7, 0.2]) { const s = box(v, M.solar(), a, 3.14, -0.6, 0.78, 0.04, 1.3, 0); s.rotation.x = 0.28 }
  tank(v, 1.3, 3, -1.2)
  warm(v, 0.5, 1.2, 2.2, 5, 5); warm(v, 1.6, 2.4, 1.1, 2.5, 4)
}
/** The land of a home: a road in front and a garden round it. */
function garden(g, W = 10, D = 9.4) { island(g, W, D); road(g, D / 2 - 0.95, 1.4, W - 0.1) }

const windows = (g, side, at, y, z, span, n, w, h) => { for (let i = 0; i < n; i++) win(g, side, side === 'z' ? at - span / 2 + (span / n) * (i + 0.5) : at, y, side === 'z' ? z : z + span / 2 - (span / n) * (i + 0.5), w, h) }
function tower(g, x, z, floors, m = M.white(), s = 1) {
  const t = new T.Group(); t.position.set(x, 0, z); t.scale.setScalar(s); g.add(t)
  const f = 0.72; const H = floors * f
  box(t, M.stone(), 0, 0, 0, 3.1, 0.5, 2.7); box(t, M.glass(true), 0.2, 0.05, 1.36, 1.6, 0.38, 0.03, 0)
  box(t, m, 0, 0.5, 0, 2.6, H, 2.2); box(t, M.clay(), -0.95, 0.5, 0.1, 0.72, H + 0.35, 2.24)
  for (let i = 0; i < floors; i++) {
    const y = 0.5 + i * f
    box(t, M.white(), 0.45, y, 1.25, 1.5, 0.06, 0.55, 0); rails(t, 0.45, y + 0.05, 1.25, 1.5, 0.5, true)
    win(t, 'z', 0.45, y + 0.08, 1.1, 1.15, 0.5, undefined, M.dark()); win(t, 'z', -0.95, y + 0.2, 1.22, 0.36, 0.34, undefined, M.white())
    windows(t, 'x', 1.3, y + 0.2, -0.05, 1.9, 3, 0.36, 0.34)
  }
  box(t, m, 0.2, 0.5 + H, 0, 2.8, 0.08, 2.4, 0); parapet(t, M.white(), 0.2, 0.55 + H, 0, 2.7, 2.3, 0.22); box(t, M.cream(), 0.3, 0.55 + H, -0.3, 0.9, 0.55, 0.9); tank(t, 1.0, 0.55 + H, -0.6)
}
function cottage(g, x, z, turn, roof, s = 0.42) {
  const c = new T.Group(); c.position.set(x, 0, z); c.rotation.y = turn; c.scale.setScalar(s); g.add(c)
  box(c, M.white(), 0, 0, 0, 2.6, 1.3, 2.1); gable(c, roof, 0, 1.3, 0, 2.6, 2.1, 0.75)
  win(c, 'z', -0.65, 0.4, 1.05, 0.6, 0.55); box(c, M.wood(), 0.35, 0, 1.06, 0.45, 0.95, 0.05, 0); win(c, 'x', 1.3, 0.4, 0, 0.9, 0.55)
}
/** Land for sale: its fence, corner stones and the road in front. `front` and `depth` in the model's own measure. */
function plot(g, front, depth) {
  const [W, D] = [10, 10]; island(g, W, D); const zr = D / 2 - 1.15; road(g, zr, 1.7, W - 0.1)
  const z1 = zr - 0.95; const z0 = z1 - depth
  box(g, mat('#a3b373', { roughness: 1 }), 0, 0, (z0 + z1) / 2, front, 0.03, depth, 0)
  for (let i = 1; i < 7; i++) box(g, mat('#b2c184', { roughness: 1 }), -front / 2 + (front / 7) * i, 0.02, (z0 + z1) / 2, front / 15, 0.016, depth - 0.1, 0)
  const post = (x, z, big) => { box(g, big ? M.clay() : M.white(), x, 0, z, big ? 0.24 : 0.09, big ? 0.85 : 0.62, big ? 0.24 : 0.09, 0.02); if (big) box(g, M.white(), x, 0.85, z, 0.3, 0.07, 0.3, 0.02) }
  const line = (x0, za, x1, zb) => { const n = Math.max(2, Math.round(Math.hypot(x1 - x0, zb - za) / 0.62)); for (let i = 1; i < n; i++) post(x0 + ((x1 - x0) * i) / n, za + ((zb - za) * i) / n); for (const y of [0.22, 0.46]) box(g, M.white(), (x0 + x1) / 2, y, (za + zb) / 2, Math.abs(x1 - x0) || 0.035, 0.05, Math.abs(zb - za) || 0.035, 0) }
  const f = front / 2; const gate = 0.62
  line(-f, z0, f, z0); line(-f, z0, -f, z1); line(f, z0, f, z1); line(-f, z1, -gate, z1); line(gate, z1, f, z1)
  for (const [x, z] of [[-f, z0], [f, z0], [-f, z1], [f, z1], [-gate, z1], [gate, z1]]) post(x, z, true)
  box(g, M.path(), 0, 0, z1 + 0.05, 1, 0.04, 0.5, 0)
  for (const [x, z, s] of [[-4.2, -3.6, 1], [4.1, -3.9, 1.1], [-4.3, 1.2, 0.75], [4.35, 0.2, 0.8], [-3.9, -1.2, 0.6]]) if (Math.abs(x) > f + 0.45 || z < z0 - 0.6) tree(g, x, z, s)
  lamp(g, -4.4, z1 - 0.05); lamp(g, 4.4, z1 - 0.05); car(g, -2.6, zr + 0.4, '#c8452c')
  const a = (x, z) => [x, 0.05, z]
  return { front: a(0, z1 + 0.42), depth: a(f + 0.5, (z0 + z1) / 2), road: a(2.7, zr), corners: [a(-f, z0), a(f, z0), a(f, z1), a(-f, z1)] }
}

export const SCENES = {
  'plot-wide': (g) => plot(g, 6.4, 4.6), 'plot-square': (g) => plot(g, 5.2, 5.4), 'plot-deep': (g) => plot(g, 3.7, 6),
  villa: (g) => { garden(g); wall(g, 9.1, 6.6, 2.6, 1.6, 3.05); villaBody(g, -0.6, -1.1); box(g, M.path(), 2.4, 0, 1.6, 1.5, 0.04, 2.8, 0); car(g, 2.35, 0.9, '#f2f2ef', Math.PI / 2); box(g, M.kerb(), -2.6, 0, 1.95, 2.6, 0.07, 1.25); box(g, M.water(), -2.6, 0.03, 1.95, 2.3, 0.06, 0.95, 0); tree(g, -3.9, 0.4, 0.8); tree(g, 3.8, -2.6, 1.2); palm(g, -3.9, 2.4, 0.8); palm(g, 3.9, 1.9, 0.9); bush(g, -0.3, 2.5); bush(g, 0.4, 2.6, 0.24); lamp(g, 4.5, 3.05); car(g, -2.2, 4.05, '#2f6f9f'); warm(g, -2.6, 0.5, 1.9, 1.6, 3) },
  house: (g) => { garden(g); wall(g, 8.6, 6.4, 2.3, 1.4, 3); const x = -0.7; const z = -1; box(g, M.stone(), x, 0, z, 4.6, 0.14, 3.6); box(g, M.cream(), x, 0.14, z, 4.2, 1.4, 3.2); box(g, M.white(), x, 1.54, z, 4.6, 0.1, 3.6); box(g, M.cream(), x - 0.7, 1.64, z - 0.2, 2.8, 1.25, 2.6); gable(g, M.clay(), x - 0.7, 2.89, z - 0.2, 2.8, 2.6, 0.95); rails(g, x + 0.2, 1.64, z + 0.4, 4.1, 2.7, false); win(g, 'z', x - 1.2, 0.5, z + 1.6, 1.1, 0.8, true); box(g, M.wood(), x + 0.35, 0.14, z + 1.62, 0.65, 1.1, 0.05, 0); win(g, 'z', x + 1.35, 0.5, z + 1.6, 0.8, 0.8, true); win(g, 'z', x - 1.3, 2, z + 1.1, 0.8, 0.7, true); win(g, 'z', x - 0.1, 2, z + 1.1, 0.8, 0.7); win(g, 'x', x + 2.1, 0.5, z, 1.3, 0.8, true); win(g, 'x', x + 0.7, 2, z - 0.2, 1, 0.7, true); box(g, M.path(), 2.3, 0, 1.3, 1.3, 0.04, 3.4, 0); car(g, 2.3, 0.9, '#c8452c', Math.PI / 2); tree(g, 3.6, -2.4, 1.25); tree(g, -3.8, 2, 0.8); palm(g, 3.7, 2.1, 0.8); bush(g, -2, 2.2); bush(g, -1.3, 2.4, 0.25); tank(g, 1, 1.64, -2.1); lamp(g, 4.5, 3); car(g, -2.4, 4.05, '#e5e5e0'); warm(g, x + 0.4, 1.2, 2, 4) },
  farmhouse: (g) => { island(g, 10.4, 9.8); const x = -1.6; const z = -1.9; box(g, M.stone(), x, 0, z + 0.3, 5, 0.16, 4, 0.03); box(g, M.white(), x, 0.16, z, 4.4, 1.5, 2.7); gable(g, M.clay(), x, 1.66, z, 4.4, 2.7, 1.15, 0.3); const p = box(g, M.clay(), x, 1.38, z + 1.85, 4.7, 0.09, 1.15, 0.02); p.rotation.x = 0.2; for (const a of [-2.1, -0.7, 0.7, 2.1]) cyl(g, M.wood(), x + a, 0.16, z + 2.25, 0.07, 1.15); win(g, 'z', x - 1.3, 0.5, z + 1.35, 1, 0.75, true); box(g, M.wood(), x, 0.16, z + 1.36, 0.7, 1.1, 0.05, 0); win(g, 'z', x + 1.3, 0.5, z + 1.35, 1, 0.75, true); win(g, 'x', x + 2.2, 0.6, z, 1.1, 0.75, true)
    for (let i = 0; i < 8; i++) { box(g, M.soil(), 3.35, 0, -4.1 + i * 0.62, 2.9, 0.1, 0.34, 0.05); for (let k = 0; k < 9; k++) bush(g, 2.1 + k * 0.31, -4.1 + i * 0.62, 0.13) } ; box(g, M.path(), x, 0, 2.6, 1, 0.03, 4.2, 0); for (let i = 0; i < 9; i++) { cyl(g, M.wood(), -4.8 + i * 1.2, 0, 4.5, 0.05, 0.55); } for (const y of [0.22, 0.42]) box(g, M.wood(), 0, y, 4.5, 9.7, 0.05, 0.05, 0)
    tree(g, -4.4, 1.6, 1.3); tree(g, -4.4, -3.9, 1.1); tree(g, 1.1, 2.9, 1.2); tree(g, 3.4, 2.7, 1); tree(g, -3.4, 3.3, 0.7); cyl(g, M.stone(), 2.4, 0, 1.4, 0.45, 0.4, 0.45, 24); cyl(g, M.water(), 2.4, 0.38, 1.4, 0.36, 0.03, 0.36, 24); lamp(g, -0.5, 3.6, 1.2); warm(g, x, 1, 0.8, 5) },
  apartment: (g) => { island(g, 10, 9.4); road(g, 3.75, 1.4, 9.9); tower(g, -1.5, -1.4, 9); tower(g, 2.2, -2.2, 6, M.cream()); box(g, M.path(), 0.4, 0, 1.5, 7.4, 0.04, 1.4, 0); box(g, M.kerb(), 3, 0, 1.2, 1.9, 0.07, 1.4); box(g, M.water(), 3, 0.03, 1.2, 1.6, 0.06, 1.1, 0); tree(g, -4.1, 0.6, 1.1); tree(g, 4.3, -0.4, 0.8); tree(g, -4.2, -3.4, 1); tree(g, -2.6, 2.3, 0.7); palm(g, 1.4, 2.4, 0.8); palm(g, 4.4, 2.4, 0.8); hedge(g, -0.8, 2.6, 2.6, 0.3); lamp(g, -4.4, 2.8); lamp(g, 0.2, 2.8); car(g, -2.6, 4.1, '#c8452c'); car(g, 1.8, 3.4, '#f0f0ec', Math.PI); warm(g, -1.2, 0.8, 1, 5) },
  shop: (g) => { island(g, 10, 9.4); road(g, 3.75, 1.4, 9.9); box(g, M.path(), 0, 0, 1.6, 9.7, 0.09, 2.4, 0.02); const z = -1.4; box(g, M.cream(), 0, 0, z, 7.6, 1.6, 3.6); box(g, M.white(), 0, 1.6, z, 7.9, 0.14, 3.9); box(g, M.white(), -0.9, 1.74, z - 0.2, 5.6, 1.35, 3.1); parapet(g, M.white(), -0.9, 3.09, z - 0.2, 5.7, 3.2, 0.25); windows(g, 'z', -0.9, 2, z + 1.35, 5.2, 5, 0.62, 0.72); windows(g, 'x', 1.9, 2, z - 0.2, 2.7, 2, 0.7, 0.72); const colors = ['#c8452c', '#2f7d6b', '#d99a2b']; [-2.5, 0, 2.5].forEach((x, i) => { box(g, M.glass(true), x, 0.1, z + 1.81, 2.05, 1.0, 0.05, 0); box(g, M.dark(), x + 0.3, 0.1, z + 1.84, 0.04, 1, 0.05, 0); box(g, mat(colors[i]), x, 1.22, z + 1.87, 2.25, 0.32, 0.08, 0.02); for (let k = 0; k < 8; k++) { const s = box(g, k % 2 ? M.white() : mat(colors[i]), x - 0.98 + k * 0.28, 1.05, z + 2.2, 0.28, 0.05, 0.75, 0); s.rotation.x = 0.35 } warm(g, x, 0.8, z + 2.7, 3.5, 3.5) }); for (const x of [-3.9, 1.3, 4.1]) { cyl(g, M.clay(), x, 0.09, 1.4, 0.16, 0.26, 0.22); bush(g, x, 1.4, 0.24) } tree(g, 4.3, -3.4, 1); tree(g, -4.4, -3.3, 1); lamp(g, -4.5, 2.6); lamp(g, 4.5, 2.6); tank(g, 1, 3.09, -2.5); car(g, -2.8, 3.4, '#2f6f9f'); car(g, 2.2, 4.1, '#e5e5e0', Math.PI) },
  office: (g) => { island(g, 10, 9.4); road(g, 3.75, 1.4, 9.9); box(g, M.path(), 0, 0, 0.2, 8.6, 0.06, 5.2, 0.02); const z = -1.4; box(g, M.stone(), -0.4, 0, z, 5.2, 0.9, 3.8); for (let i = 0; i < 6; i++) { const y = 0.9 + i * 0.78; box(g, M.white(), -0.4, y, z, 5, 0.14, 3.6, 0.02); for (let k = 0; k < 8; k++) box(g, M.glass(rnd() > 0.35), -2.55 + k * 0.6, y + 0.14, z + 1.7, 0.56, 0.62, 0.05, 0); for (let k = 0; k < 6; k++) box(g, M.glass(rnd() > 0.35), 2.0, y + 0.14, z - 1.4 + k * 0.56, 0.05, 0.62, 0.52, 0); box(g, M.dark(), -0.45, y + 0.14, z, 4.7, 0.64, 3.3, 0) } box(g, M.white(), -0.4, 5.58, z, 5.1, 0.16, 3.7); box(g, M.cream(), -1, 5.74, z - 0.5, 1.6, 0.6, 1.3); for (const a of [0.7, 1.5]) box(g, M.steel(), a, 5.74, z, 0.55, 0.36, 0.8); box(g, M.clay(), 2.55, 0, z - 0.7, 0.7, 6.1, 1.6); box(g, M.glass(true), -0.4, 0.06, z + 1.92, 2.4, 0.76, 0.04, 0); box(g, M.white(), -0.4, 0.9, z + 2.3, 2.9, 0.08, 1); tree(g, 4.2, -2.6, 1); tree(g, 4.1, 1.4, 0.8); tree(g, -4.2, -2.8, 1.1); tree(g, -3.9, 1.5, 0.8); hedge(g, 2.1, 2.2, 2.4, 0.4); hedge(g, -2.3, 2.2, 1.8, 0.4); lamp(g, -4.4, 2.8); lamp(g, 4.4, 2.8); car(g, 2.6, 4.1, '#2b2f33'); car(g, -2.6, 3.4, '#c8452c', Math.PI); warm(g, -0.4, 0.7, 1.5, 4) },
  warehouse: (g) => { island(g, 10.4, 9.4); road(g, 3.75, 1.4, 10.3); box(g, M.path(), 0, 0, 1.1, 9.6, 0.05, 3.7, 0); const z = -1.9; box(g, mat('#dfe5e8', { roughness: 0.5, metalness: 0.25 }), -0.4, 0, z, 7.6, 2.1, 4); for (let i = 0; i < 46; i++) box(g, mat('#cbd4d9', { roughness: 0.5, metalness: 0.25 }), -4.13 + i * 0.166, 0.1, z + 2.01, 0.05, 2, 0.04, 0); for (let i = 0; i < 24; i++) box(g, mat('#cbd4d9', { roughness: 0.5, metalness: 0.25 }), 3.41, 0.1, z - 1.9 + i * 0.166, 0.04, 2, 0.05, 0); gable(g, mat('#a8432b', { roughness: 0.45, metalness: 0.2 }), -0.4, 2.1, z, 7.6, 4, 0.75, 0.2); for (const x of [-2.9, -0.6, 1.7]) { box(g, M.dark(), x, 0.05, z + 2.04, 1.6, 1.5, 0.06, 0); if (night) box(g, M.glass(true), x, 0.05, z + 2.06, 1.45, 0.75, 0.06, 0); for (let k = night ? 5 : 0; k < 9; k++) box(g, mat('#e9edef'), x, 0.08 + k * 0.155, z + 2.08, 1.45, 0.125, 0.04, 0); warm(g, x, 1.2, z + 2.8, 2.5, 3.5) } for (const [x, c] of [[-2.9, '#2f6f9f'], [1.7, '#c8452c']]) { box(g, mat('#f2f3f1'), x, 0.32, 1.35, 0.95, 1.05, 1.9, 0.04); box(g, mat(c, { roughness: 0.3 }), x, 0.25, 2.62, 0.9, 0.75, 0.6, 0.08); box(g, M.glass(false), x, 0.6, 2.9, 0.76, 0.3, 0.06, 0); for (const a of [-0.42, 0.42]) for (const b of [0.7, 1.7, 2.6]) { const w = cyl(g, M.dark(), x + a, 0, b, 0.17, 0.12); w.rotation.z = Math.PI / 2; w.position.y = 0.2 } } for (let i = 0; i < 5; i++) box(g, mat(i % 2 ? '#b98555' : '#a9764a'), 3.9 + (i % 2) * 0.5, i > 3 ? 0.5 : 0.05, 0.3 + Math.floor(i / 2) * 0.55, 0.45, 0.45, 0.45, 0.02); tree(g, 4.5, -3.6, 1); tree(g, -4.7, 1.9, 0.7); lamp(g, 4.7, 2.7); lamp(g, -4.7, 2.8) },
  field: (g) => { island(g, 10.6, 9.8); for (let i = 0; i < 13; i++) { const wet = i % 2; box(g, wet ? mat('#8fbf4f', { roughness: 1 }) : M.soil(), -1.4, 0, -4.2 + i * 0.5, 6.9, wet ? 0.17 : 0.07, 0.36, 0.05); if (wet) for (let k = 0; k < 30; k++) { const t = add(g, new T.Mesh(new T.ConeGeometry(0.07, 0.34, 5), mat(['#9ccb52', '#b8d65e', '#7fb443'][k % 3])), -4.7 + k * 0.23, 0.28, -4.2 + i * 0.5 + (rnd() - 0.5) * 0.16); t.rotation.z = (rnd() - 0.5) * 0.3 } } box(g, M.soil(), 3, 0, 0, 1, 0.04, 9.6, 0); box(g, M.water(), -1.4, 0, 2.75, 6.9, 0.05, 0.34, 0); box(g, M.white(), 4.4, 0, -3, 1.2, 0.95, 1.2); gable(g, M.clay(), 4.4, 0.95, -3, 1.2, 1.2, 0.5, 0.15); win(g, 'z', 4.4, 0.35, -2.4, 0.4, 0.35, true); tree(g, 4.5, 0.2, 1.2); tree(g, 4.4, 3.6, 1); tree(g, -4.6, 4, 1.1); tree(g, -2.2, 4.1, 0.8); tree(g, 1.2, 4, 0.9); const r = '#c8452c'; box(g, mat(r), 3, 0.3, 1.6, 0.42, 0.34, 0.95, 0.06); box(g, mat(r), 3, 0.5, 1.25, 0.5, 0.5, 0.4, 0.05); for (const a of [-0.32, 0.32]) { const w = cyl(g, M.dark(), 3 + a, 0, 1.2, 0.3, 0.14); w.rotation.z = Math.PI / 2; w.position.y = 0.3; const v = cyl(g, M.dark(), 3 + a, 0, 1.95, 0.17, 0.1); v.rotation.z = Math.PI / 2; v.position.y = 0.17 } warm(g, 4.3, 0.8, -1.9, 2) },
  project: (g) => { const s = 0.86; const p = new T.Group(); p.scale.setScalar(s); g.add(p); island(p, 13, 12); road(p, 5, 1.3, 12.9); road(p, -0.4, 1, 10, 'z'); const roofs = [M.clay(), mat('#59666e'), mat('#a9683f')]; for (const [i, z] of [-4.8, -2.9, -1, 0.9, 2.8].entries()) { for (const x of [-5.2, -3.1, 1.0, 3.1]) { if (x === 3.1 && z > -2 && z < 2) continue; box(p, mat('#82a058', { roughness: 1 }), x, 0, z, 1.85, 0.05, 1.65, 0.02); cottage(p, x, z - 0.1, x < -0.4 ? Math.PI / 2 : 0, roofs[(i + Math.round(x)) & 1 ? 0 : 1 + (i % 2)], 0.5); tree(p, x + 0.72, z + 0.6, 0.32) } } tower(p, 5, -4.2, 7, M.white(), 0.62); tower(p, 5, -1.7, 5, M.cream(), 0.62); box(p, mat('#88a65c', { roughness: 1 }), 3.9, 0, 1.0, 2.9, 0.06, 2.2, 0.03); cyl(p, M.kerb(), 3.9, 0.05, 1, 0.62, 0.08, 0.62, 32); cyl(p, M.water(), 3.9, 0.08, 1, 0.52, 0.07, 0.52, 32); for (const [x, z] of [[2.8, 0.2], [5, 0.2], [2.8, 1.8], [5.1, 1.8]]) tree(p, x, z, 0.55); for (const x of [-1.3, 0.5]) box(p, M.clay(), x, 0, 4.15, 0.34, 1.15, 0.34); box(p, M.white(), -0.4, 1.1, 4.15, 2.3, 0.24, 0.4); for (const x of [-5.8, -3, 2.4, 5.4]) lamp(p, x, 4.15, 1.2); for (const z of [-3.8, -0.1, 2]) lamp(p, 0.3, z, 0.9); car(p, -3, 5.3, '#c8452c'); car(p, 3, 4.7, '#f0f0ec', Math.PI) },
  room: (g) => { box(g, M.stone(), 0, -0.35, 0, 8.4, 0.35, 8.4, 0.08); for (let i = 0; i < 16; i++) box(g, mat(['#b98a5c', '#c2946a', '#ae8053'][i % 3], { roughness: 0.55 }), 0, 0, -3.94 + i * 0.52, 8.2, 0.04, 0.51, 0); box(g, mat('#efe6d8'), 0, 0, -4.05, 8.2, 4.2, 0.18); box(g, mat('#e7dccb'), -4.05, 0, 0, 0.18, 4.2, 8.2); box(g, M.white(), 0, 0.04, -3.93, 8.1, 0.18, 0.06, 0); box(g, M.white(), -3.93, 0.04, 0, 0.06, 0.18, 8.1, 0)
    box(g, M.glass(false), 1.9, 1.05, -3.93, 2.9, 2.2, 0.05, 0); for (const a of [0.45, 1.9, 3.35]) box(g, M.dark(), a, 1.05, -3.9, 0.07, 2.25, 0.1, 0); for (const b of [1.02, 3.25]) box(g, M.dark(), 1.9, b, -3.9, 3, 0.07, 0.1, 0); for (const x of [0.05, 3.72]) for (let i = 0; i < 5; i++) cyl(g, mat('#dfe5e0'), x - 0.2 + i * 0.1, 0.1, -3.78, 0.07, 3.6, 0.07, 10)
    for (let i = 0; i < 14; i++) box(g, M.wood(), -3.92, 0.1, -3.4 + i * 0.26, 0.07, 3.9, 0.14, 0.01); box(g, M.dark(), -3.84, 1.45, -1.7, 0.06, 1.2, 2.1, 0.02); box(g, M.wood(), -3.6, 0.3, -1.7, 0.6, 0.42, 3)
    const rug = cyl(g, mat('#d8cbb5', { roughness: 1 }), 0.3, 0.04, -0.3, 2.5, 0.03, 2.5, 48); rug.scale.z = 0.8; const c = mat('#3f7468', { roughness: 0.95 }); box(g, c, 0.8, 0.2, -2.6, 3.6, 0.5, 1.15, 0.14); box(g, c, 0.8, 0.5, -3.1, 3.6, 0.85, 0.34, 0.14); for (const x of [-0.95, 2.55]) box(g, c, x, 0.25, -2.6, 0.36, 0.72, 1.2, 0.13); for (const [x, k] of [[-0.35, '#d99a2b'], [1.9, '#e9dcc6'], [1.35, '#c8452c']]) { const q = box(g, mat(k, { roughness: 1 }), x, 0.72, -2.78, 0.56, 0.52, 0.2, 0.1); q.rotation.set(-0.25, 0.1, 0.12) } cyl(g, M.wood(), 0.6, 0.42, -0.4, 0.95, 0.08, 0.95, 40); cyl(g, M.dark(), 0.6, 0.06, -0.4, 0.3, 0.36, 0.14, 24); cyl(g, M.white(), 0.4, 0.5, -0.4, 0.12, 0.26, 0.16, 20); bush(g, 0.4, -0.4, 0.01); const ch = mat('#c66a3d', { roughness: 0.9 }); for (const [x, z, a] of [[3, 0.2, -1.2], [-1.6, 1.2, 2.5]]) { const k = new T.Group(); box(k, ch, 0, 0.3, 0, 1.05, 0.34, 1, 0.14); box(k, ch, 0, 0.5, -0.42, 1.05, 0.75, 0.26, 0.12); for (const i of [-0.4, 0.4]) for (const j of [-0.36, 0.36]) cyl(k, M.wood(), i, 0, j, 0.035, 0.32); k.position.set(x, 0.04, z); k.rotation.y = a; g.add(k) }
    cyl(g, M.white(), -3.2, 0.04, 1.1, 0.3, 0.5, 0.36, 24); for (let i = 0; i < 12; i++) { const l = add(g, new T.Mesh(new T.SphereGeometry(0.34, 10, 8), mat(M.leaf[i % 3])), -3.2 + Math.cos(i * 2.4) * 0.34, 1.0 + (i % 4) * 0.27, 1.1 + Math.sin(i * 2.4) * 0.34); l.scale.set(0.55, 1, 0.16); l.rotation.set(0.4, i * 2.4, 0.5) } cyl(g, M.dark(), 3.35, 0.04, -2.9, 0.24, 0.05); cyl(g, M.dark(), 3.35, 0.04, -2.9, 0.025, 2.3); cyl(g, night ? new T.MeshStandardMaterial({ color: '#ffe0a3', emissive: '#ffc468', emissiveIntensity: 2.4 }) : mat('#f7ecd6'), 3.35, 2.2, -2.9, 0.4, 0.5, 0.26, 28); warm(g, 3, 2.3, -2.3, 14, 8); warm(g, -3, 3, -1.6, 7, 6); for (const [y, z] of [[2.4, 1.6], [1.7, 3]]) box(g, M.wood(), -3.92, y, z, 0.08, 0.95, 0.75, 0.01); for (const [y, z] of [[2.4, 1.6], [1.7, 3]]) box(g, mat(y > 2 ? '#d99a2b' : '#3f7468'), -3.87, y + 0.1, z, 0.03, 0.75, 0.55, 0) },
  'build-4': (g) => SCENES.villa(g),
  // The same piece of land four times, until somebody lives there.
  'build-1': (g) => { garden(g); for (const [x, z] of [[-3.4, -3.2], [2.4, -3.2], [-3.4, 1.4], [2.4, 1.4]]) { box(g, M.wood(), x, 0, z, 0.09, 0.7, 0.09, 0); box(g, M.clay(), x, 0.6, z, 0.13, 0.16, 0.13, 0) } for (const [x, z, w, d] of [[-0.5, -3.2, 5.8, 0.02], [-0.5, 1.4, 5.8, 0.02], [-3.4, -0.9, 0.02, 4.6], [2.4, -0.9, 0.02, 4.6]]) box(g, M.line(), x, 0.5, z, w, 0.02, d, 0); box(g, mat('#a3b373', { roughness: 1 }), -0.5, 0, -0.9, 5.8, 0.02, 4.6, 0); tree(g, 3.8, -2.6, 1.2); tree(g, -4.2, 0.4, 0.8); palm(g, 3.9, 1.9, 0.9); lamp(g, 4.5, 3.05); car(g, -2.2, 4.05, '#2f6f9f') },
  'build-2': (g) => { garden(g); works(g); const x = -0.6; const z = -1.1; box(g, M.soil(), x, 0, z, 6, 0.03, 4.6, 0); box(g, M.kerb(), x, 0, z, 4.9, 0.14, 3.7, 0.02); for (const a of [-2.1, -0.7, 0.7, 2.1]) for (const b of [-1.5, 0, 1.5]) { box(g, M.kerb(), x + a, 0.14, z + b, 0.2, 1.35, 0.2, 0.01); for (const k of [-0.05, 0.05]) cyl(g, M.clay(), x + a + k, 1.49, z + b, 0.012, 0.35) } box(g, M.kerb(), x - 0.7, 1.49, z, 3.4, 0.13, 3.5, 0.02); for (let i = 0; i < 4; i++) box(g, mat('#a8644a'), x - 1.4, 0.14 + i * 0.2, z + 1.5, 1.2, 0.185, 0.12, 0.01) },
  'build-3': (g) => { garden(g); works(g); const x = -0.6; const z = -1.1; const brick = mat('#a8644a', { roughness: 0.95 }); box(g, M.kerb(), x, 0, z, 4.9, 0.14, 3.7, 0.02); box(g, brick, x - 0.5, 0.14, z - 0.2, 3.5, 1.35, 3, 0); box(g, brick, x + 1.75, 0.14, z - 0.55, 1, 1.35, 2.3, 0); box(g, M.kerb(), x + 0.3, 1.49, z - 0.15, 5, 0.13, 3.6, 0.02); box(g, brick, x - 1.05, 1.62, z - 0.35, 2.4, 1.25, 2.7, 0); box(g, brick, x + 1.05, 1.62, z - 0.75, 1.8, 1.25, 1.9, 0); box(g, M.kerb(), x - 0.35, 2.87, z - 0.35, 4.5, 0.13, 3.2, 0.02); const hole = mat('#40302a'); for (const [a, y, b, w, h] of [[-1.35, 0.32, 1.3, 1.35, 1.02], [0.1, 0.14, 1.3, 0.62, 1.12], [0.78, 0.32, 1.3, 0.5, 0.95], [-1.05, 1.8, 1, 1.7, 0.9], [0.95, 1.66, 0.2, 1.3, 1.05]]) box(g, hole, x + a, y, z + b, w, h, 0.03, 0); for (const [a, y, b, w, h] of [[1.95, 1.8, -0.75, 1.1, 0.85], [2.25, 0.4, -0.6, 1.2, 0.8]]) box(g, hole, x + a, y, z + b, 0.03, h, w, 0); for (const a of [-2.5, -1.2, 0.1, 1.4]) { cyl(g, M.steel(), x + a, 0, z + 1.75, 0.03, 3.3); cyl(g, M.steel(), x + a, 0, z + 2.3, 0.03, 3.3) } for (const y of [1.1, 2.3]) box(g, M.wood(), x - 0.55, y, z + 2.02, 4.2, 0.06, 0.6, 0); for (const y of [0.6, 1.7, 2.9]) box(g, M.steel(), x - 0.55, y, z + 2.3, 4.2, 0.03, 0.03, 0) },
}
function works(g) {
  tree(g, 3.8, -3.4, 1); tree(g, -4.3, 0.6, 0.8); lamp(g, 4.5, 3.05)
  const h = add(g, new T.Mesh(new T.ConeGeometry(0.75, 0.7, 24), mat('#d8b989', { roughness: 1 })), -3.6, 0.35, 2.1); h.scale.z = 0.8
  for (let i = 0; i < 12; i++) box(g, mat('#a8644a'), 1.2 + (i % 4) * 0.27, Math.floor(i / 4) * 0.15, 2.3, 0.25, 0.14, 0.34, 0.01)
  for (let i = 0; i < 5; i++) box(g, M.wood(), -1.2, i * 0.07, 2.2 + (i % 2) * 0.06, 1.6, 0.06, 0.3, 0)
  const y = mat('#eaa722', { roughness: 0.4 }); const [x, z] = [3.5, -0.9]
  box(g, M.dark(), x, 0, z, 0.9, 0.22, 0.9); box(g, y, x, 0.22, z, 0.13, 6.2, 0.13, 0); for (let i = 0; i < 15; i++) { const b = box(g, y, x, 0.3 + i * 0.4, z, 0.19, 0.03, 0.19, 0); b.rotation.y = i } box(g, y, x - 1.9, 6.1, z, 6, 0.13, 0.13, 0); box(g, M.kerb(), x + 0.95, 5.7, z, 0.45, 0.5, 0.4); box(g, y, x, 6.4, z, 0.32, 0.55, 0.32); cyl(g, M.dark(), x - 3.4, 4.1, z, 0.012, 2); box(g, M.wood(), x - 3.4, 3.95, z, 0.7, 0.16, 0.4, 0.01)
  car(g, -2, 4.05, '#eaa722')
}

/** Puts one model into a scene and lights it. Returns what `render.mjs` needs to photograph it. */
export function build(name, dark) {
  night = dark; seed = 11; cache.clear()
  const scene = new T.Scene(); const g = new T.Group(); scene.add(g)
  const marks = SCENES[name](g) ?? null
  // The pictures of one story are taken from the same spot.
  let frame = null
  if (name.startsWith('build-')) { seed = 11; frame = new T.Group(); SCENES['build-2'](frame) }
  return { scene, g, marks, frame }
}
