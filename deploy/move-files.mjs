// Copies every file from the hosted project's storage to this server's. Run by move-from-supabase.sh inside the app's image.
import { readFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'

const open = (url, key) => createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }).storage
const [from, to] = [open(process.env.SOURCE_URL, process.env.SOURCE_SECRET_KEY), open('http://brick9-gateway:8000', process.env.TARGET_KEY)]
const files = JSON.parse(readFileSync('/tmp/files.json', 'utf8'))

async function copy(f) {
  const got = await from.from(f.bucket).download(f.path)
  if (got.error) throw got.error
  const body = Buffer.from(await got.data.arrayBuffer())
  if (f.size !== null && body.length !== f.size) throw new Error(`${body.length} bytes came instead of ${f.size}`)
  const put = await to.from(f.bucket).upload(f.path, body, { contentType: f.type ?? 'application/octet-stream', cacheControl: /\d+/.exec(f.cache ?? '')?.[0] ?? '3600', upsert: true })
  if (put.error) throw put.error
  const back = await to.from(f.bucket).download(f.path)
  if (back.error || !Buffer.from(await back.data.arrayBuffer()).equals(body)) throw new Error('the copy is not the same')
}

const lost = []
const queue = [...files]
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let f; (f = queue.pop());) try { await copy(f) } catch (error) { lost.push(`${f.bucket}/${f.path}: ${error.message}`) }
}))
console.log(`  ${lost.length ? '⚠ ' : '✅'} ${files.length - lost.length} of ${files.length} files copied and compared`)
if (lost.length) { console.error(lost.join('\n')); process.exit(1) }
