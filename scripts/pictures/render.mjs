// Photographs the models in scenes.js into components/art/pictures. Run: node scripts/pictures/render.mjs [names] [--draft]
import { createServer } from 'node:http'
import { readFile, writeFile } from 'node:fs/promises'
import { join, normalize } from 'node:path'
import { createRequire } from 'node:module'
import sharp from 'sharp'
const { chromium } = createRequire(import.meta.url)('@playwright/test')
const root = process.cwd(); const args = process.argv.slice(2); const draft = args.includes('--draft'); const out = args.find((a) => a.startsWith('--to='))?.slice(5) ?? 'components/art/pictures'
const only = args.filter((a) => !a.startsWith('--'))
const page0 = `<!doctype html><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script><script type="module" src="/scripts/pictures/photo.js"></script>`
const server = createServer(async (q, s) => { if (q.url === '/') return s.setHeader('content-type', 'text/html').end(page0); try { s.setHeader('content-type', 'text/javascript').end(await readFile(join(root, normalize(q.url)))) } catch { s.writeHead(404).end() } }).listen(0, '127.0.0.1')
await new Promise((done) => server.once('listening', done))
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {})
const page = await browser.newPage(); page.on('pageerror', (e) => console.error(String(e))); await page.goto(`http://127.0.0.1:${server.address().port}/`); await page.waitForFunction('window.ready')
const jobs = only.length ? only : ['plot-wide', 'plot-square', 'plot-deep', 'villa', 'house', 'farmhouse', 'apartment', 'shop', 'office', 'warehouse', 'field', 'project', 'room', 'build-1', 'build-2', 'build-3', 'build-4'].flatMap((n) => [n, `${n}@night`])
const [w, h] = draft ? [600, 450] : [1040, 780]
for (const job of jobs) {
  const [name, dark] = job.split('@'); const t = Date.now()
  const { png, spots } = await page.evaluate((o) => window.photo(o), { name, dark: Boolean(dark), w, h, passes: draft ? 16 : 72 })
  const file = join(root, out, `${name}${dark ? '-night' : ''}.webp`)
  await writeFile(file, await sharp(Buffer.from(png.split(',')[1], 'base64')).webp({ quality: 80, alphaQuality: 85, effort: 6 }).toBuffer())
  console.log(job, `${((Date.now() - t) / 1000).toFixed(0)}s`, spots ? JSON.stringify(spots) : '')
}
await browser.close(); server.close()
