// Fails if a place from the seed files is named anywhere in the source. The list of names comes from the seeds, so it stays current.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

const root = new URL('..', import.meta.url)
const names = new Set()
for (const seed of ['reference', 'sample']) {
  const sql = readFileSync(new URL(`supabase/seeds/${seed}.sql`, import.meta.url.replace('scripts/check-locations.mjs', '')), 'utf8')
  for (const [, en, hi, slug] of sql.matchAll(/'(?:state|district|city|area)', '[0-9a-f-]{36}', '([^']+)', '([^']+)', '([^']+)'/g)) [en, hi, slug].forEach((n) => names.add(n.toLowerCase()))
}
if (names.size < 5) { console.error('Could not read place names from the seeds'); process.exit(1) }

const allowed = /^(supabase\/(seeds|tests)\/|tests\/|docs\/)/
const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { cwd: root, encoding: 'utf8' }).split('\n')
  .filter((f) => f && !allowed.test(f) && !/\.(png|jpg|webp|ico|woff2)$|package-lock\.json$/.test(f))
const pattern = new RegExp(`(?<![\\p{L}\\p{M}])(${[...names].join('|')})(?![\\p{L}\\p{M}])`, 'iu')
let found = 0
for (const file of files) {
  let text
  try { text = readFileSync(new URL(encodeURI(file), root), 'utf8') } catch (error) { if (error.code === 'ENOENT') continue; throw error }
  ;[file, ...text.split('\n')].forEach((line, i) => {
    const hit = pattern.exec(line)
    if (hit) { found++; console.error(`${file}:${i} names "${hit[1]}"`) }
  })
}
if (found) process.exit(1)
console.log(`Checked ${files.length} files for ${names.size} place names: none found.`)
