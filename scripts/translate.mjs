// Fills a language file from messages/en.json with Sarvam AI, for example: npm run translate -- ta-IN
// Sends only the app's own fixed phrases. Needs SARVAM_API_KEY and credits. Phrases already in the file are kept.
// Afterwards: have a native speaker read it, then list the language in lib/i18n/index.ts and lib/server/lang.ts,
// and add its Anek font to app/globals.css.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'

const target = process.argv[2]
if (!/^[a-z]{2,3}-IN$/.test(target ?? '')) throw new Error('Give a language code, for example ta-IN')
const file = `messages/${target.split('-')[0]}.json`
const en = JSON.parse(readFileSync('messages/en.json', 'utf8'))
const done = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}
const holes = (s) => [...s.matchAll(/\{\w+\}/g)].map((m) => m[0]).sort().join()
const save = () => writeFileSync(file, `${JSON.stringify(Object.fromEntries(Object.keys(en).filter((k) => k in done).map((k) => [k, done[k]])), null, 2)}\n`)

async function translate(input) {
  const response = await fetch('https://api.sarvam.ai/translate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'api-subscription-key': process.env.SARVAM_API_KEY ?? '' },
    body: JSON.stringify({ input, source_language_code: 'en-IN', target_language_code: target, model: 'sarvam-translate:v1' }),
  })
  if (!response.ok) throw new Error(`Sarvam refused (${response.status}): ${(await response.text()).slice(0, 200)}`)
  return (await response.json()).translated_text.split('\n').map((line) => line.trim()).filter(Boolean)
}

// The login message is fixed by the SMS operator, so it is never translated.
Object.assign(done, { 'otp.message': en['otp.message'], 'login.phonePlaceholder': en['login.phonePlaceholder'] })
for (const size of [40, 6, 1]) {
  const left = Object.keys(en).filter((k) => !(k in done))
  for (let i = 0; i < left.length; i += size) {
    const keys = left.slice(i, i + size)
    const lines = await translate(keys.map((k) => en[k]).join('\n'))
    if (lines.length === keys.length) keys.forEach((k, n) => { if (holes(lines[n]) === holes(en[k])) done[k] = lines[n] })
    save()
  }
}
const left = Object.keys(en).filter((k) => !(k in done))
console.log(left.length ? `Write these by hand: ${left.join(', ')}` : `${file} is complete`)
