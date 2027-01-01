// Makes the secrets of a new server and prints them as an env file. deploy.sh runs it once, inside the app's image, and keeps the answer in generated.env.
import { createECDH, createHmac, generateKeyPairSync, randomBytes, randomUUID } from 'node:crypto'

const secret = randomBytes(40).toString('hex')
const b64 = (value) => Buffer.from(typeof value === 'string' ? value : JSON.stringify(value)).toString('base64url')
// Two fixed keys: one for anybody, held back by row security, and one for the server that skips it. Ten years.
const now = Math.floor(Date.now() / 1000)
const token = (role) => {
  const body = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ role, iss: 'supabase', iat: now, exp: now + 315_360_000 })}`
  return `${body}.${createHmac('sha256', secret).update(body).digest('base64url')}`
}
// Logins are signed with a key pair, so the app can check one without asking.
const pair = generateKeyPairSync('ec', { namedCurve: 'P-256' })
const common = { kid: randomUUID(), use: 'sig', alg: 'ES256', ext: true }
const open = { ...pair.publicKey.export({ format: 'jwk' }), ...common, key_ops: ['verify'] }
const closed = { ...pair.privateKey.export({ format: 'jwk' }), ...common, key_ops: ['sign', 'verify'] }
const push = createECDH('prime256v1')
push.generateKeys()

const env = {
  DB_PASSWORD: randomBytes(24).toString('hex'),
  VAULT_KEY: randomBytes(32).toString('hex'),
  JWT_SECRET: secret,
  ANON_KEY: token('anon'),
  SERVICE_KEY: token('service_role'),
  AUTH_JWT_KEYS: JSON.stringify([closed]),
  JWT_JWKS: JSON.stringify({ keys: [open, { kty: 'oct', k: b64(secret) }] }),
  GEN_JOB_SECRET: randomBytes(24).toString('base64url'),
  GEN_SMS_HOOK_SECRET: `v1,whsec_${randomBytes(32).toString('base64')}`,
  GEN_PUSH_PUBLIC_KEY: push.getPublicKey('base64url'),
  GEN_PUSH_PRIVATE_KEY: push.getPrivateKey().toString('base64url').padStart(43, 'A'),
}
console.log(Object.entries(env).map(([k, v]) => `${k}='${v}'`).join('\n'))
