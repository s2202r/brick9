// One command for a new machine: starts local Supabase and writes .env.local. Existing values are kept.
import { spawnSync } from 'node:child_process'
import { createECDH, randomBytes } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'

const file = new URL('../.env.local', import.meta.url)
const env = new Map()
if (existsSync(file)) {
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    const at = line.indexOf('=')
    if (at > 0 && !line.startsWith('#')) env.set(line.slice(0, at), line.slice(at + 1).replace(/^"|"$/g, ''))
  }
}
const keep = (key, value) => { if (!env.get(key)) env.set(key, value) }
keep('SEND_SMS_HOOK_SECRET', `v1,whsec_${randomBytes(32).toString('base64')}`)
keep('JOB_SECRET', randomBytes(24).toString('base64url'))
if (!env.get('PUSH_PUBLIC_KEY')) {
  const pair = createECDH('prime256v1')
  pair.generateKeys()
  env.set('PUSH_PUBLIC_KEY', pair.getPublicKey('base64url'))
  env.set('PUSH_PRIVATE_KEY', pair.getPrivateKey('base64url').padStart(43, 'A'))
  env.set('PUSH_CONTACT', 'https://localhost')
}
keep('SMS_PROVIDER', 'console')
keep('PLATFORM_HOST', 'localhost')
keep('PLATFORM_NAME', 'Plot Platform')

const cli = (...args) => spawnSync('npx', ['supabase', ...args], {
  cwd: new URL('..', import.meta.url), encoding: 'utf8', env: { ...process.env, SEND_SMS_HOOK_SECRET: env.get('SEND_SMS_HOOK_SECRET') },
})
const started = cli('start', '-x', 'studio,imgproxy,logflare,vector,edge-runtime,realtime,mailpit')
if (started.status !== 0) {
  console.error((started.stderr + started.stdout).split('\n').slice(-15).join('\n'))
  process.exit(1)
}
const status = cli('status', '-o', 'env').stdout
for (const [ours, theirs] of [['SUPABASE_URL', 'API_URL'], ['SUPABASE_PUBLISHABLE_KEY', 'PUBLISHABLE_KEY'], ['SUPABASE_SECRET_KEY', 'SECRET_KEY']]) {
  const value = new RegExp(`^${theirs}="?([^"\\n]+)"?$`, 'm').exec(status)?.[1]
  if (!value) { console.error(`Could not read ${theirs} from supabase status`); process.exit(1) }
  env.set(ours, value)
}
writeFileSync(file, [...env].map(([k, v]) => `${k}="${v}"`).join('\n') + '\n', { mode: 0o600 })
console.log('Local Supabase is running and .env.local is ready. Next: npm run dev')
