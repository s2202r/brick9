// Prints the SQL that adds every place in supabase/seeds/places. Run it as the database owner; running it twice adds nothing.
//   node scripts/places-sql.mjs | psql "$DATABASE_URL"        or, for a service with a size limit, one file per part:
//   node scripts/places-sql.mjs <folder>
import { readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'

const rows = gunzipSync(readFileSync(new URL('../supabase/seeds/places/india.tsv.gz', import.meta.url))).toString().trim().split('\n')
  .map((line) => { const [state, district, city, address, areas] = line.split('\t'); return [state, district, city, address, areas ? areas.split('|') : []] })
const parts = []
let size = Infinity
for (const row of rows) {
  if (size > 400_000) { parts.push([]); size = 0 }
  parts.at(-1).push(row)
  size += JSON.stringify(row).length
}
const sql = parts.map((part) => `select private.load_places('india', $places$${JSON.stringify(part)}$places$);\n`)
if (process.argv[2]) sql.forEach((text, i) => writeFileSync(`${process.argv[2]}/places-${String(i + 1).padStart(2, '0')}.sql`, text))
else process.stdout.write(sql.join(''))
