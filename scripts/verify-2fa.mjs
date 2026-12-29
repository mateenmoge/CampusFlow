/**
 * Verifies TOTP two-factor end-to-end with a real generated code.
 *
 *   SUPABASE_URL=... SUPABASE_KEY=... node scripts/verify-2fa.mjs
 *
 * Enrols an authenticator factor for student3, generates a valid 6-digit code
 * from the returned secret (RFC 6238 TOTP via node:crypto), verifies it, confirms
 * that a wrong code is rejected, then confirms the session reached aal2 — and
 * finally removes the factor so the documented demo credentials stay usable
 * without an authenticator app.
 */
import { createHmac } from 'node:crypto'
import { requireDemoPassword } from './demo-credentials.mjs'

const url = process.env.SUPABASE_URL
const key = process.env.SUPABASE_KEY
const PASSWORD = requireDemoPassword()
if (!url || !key) {
  console.error('Set SUPABASE_URL and SUPABASE_KEY (publishable key only).')
  process.exit(1)
}

const results = []
const check = (name, pass, detail = '') => {
  results.push({ name, pass })
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`)
}

function base32Decode(input) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
  const clean = input.replace(/=+$/, '').toUpperCase().replace(/\s/g, '')
  let bits = 0, value = 0
  const out = []
  for (const char of clean) {
    const idx = alphabet.indexOf(char)
    if (idx === -1) throw new Error(`bad base32 char ${char}`)
    value = (value << 5) | idx
    bits += 5
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff)
      bits -= 8
    }
  }
  return Buffer.from(out)
}

function totp(secret, forTime = Date.now(), step = 30, digits = 6) {
  const counter = Math.floor(forTime / 1000 / step)
  const buf = Buffer.alloc(8)
  buf.writeUInt32BE(Math.floor(counter / 2 ** 32), 0)
  buf.writeUInt32BE(counter % 2 ** 32, 4)
  const digest = createHmac('sha1', base32Decode(secret)).update(buf).digest()
  const offset = digest[digest.length - 1] & 0x0f
  const binary = ((digest[offset] & 0x7f) << 24) | (digest[offset + 1] << 16) | (digest[offset + 2] << 8) | digest[offset + 3]
  return String(binary % 10 ** digits).padStart(digits, '0')
}

async function auth(path, { token, body, method = 'POST' } = {}) {
  const res = await fetch(`${url}${path}`, {
    method,
    headers: {
      apikey: key,
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  return { status: res.status, body: await res.json().catch(() => ({})) }
}

// --- sign in (aal1) ---
const signIn = await auth('/auth/v1/token?grant_type=password', {
  body: { email: 'student3@demo.test', password: PASSWORD },
})
if (!signIn.body.access_token) throw new Error(`sign-in failed: ${JSON.stringify(signIn.body)}`)
const token = signIn.body.access_token

// --- clean slate: remove any factor left from an earlier run ---
const existing = await auth('/auth/v1/factors', { token, method: 'GET' }).catch(() => ({ body: {} }))
for (const f of existing.body?.all ?? []) {
  if (f.factor_type === 'totp' && f.status === 'unverified') {
    await auth(`/auth/v1/factors/${f.id}`, { token, method: 'DELETE' })
  }
}

// --- enrol ---
const enrol = await auth('/auth/v1/factors', { token, body: { factor_type: 'totp', friendly_name: 'CampusFlow QA' } })
const factorId = enrol.body.id
const secret = enrol.body.totp?.secret
check('TOTP factor can be enrolled', enrol.status === 200 && Boolean(secret), `factor ${factorId ?? 'missing'}`)
if (!factorId || !secret) process.exit(1)

// --- a wrong code must be rejected ---
const badChallenge = await auth(`/auth/v1/factors/${factorId}/challenge`, { token, body: {} })
const badVerify = await auth(`/auth/v1/factors/${factorId}/verify`, {
  token,
  body: { challenge_id: badChallenge.body.id, code: '000000' },
})
check('a wrong 6-digit code is rejected', badVerify.status >= 400, `HTTP ${badVerify.status}`)

// --- a real code must be accepted ---
const code = totp(secret)
const challenge = await auth(`/auth/v1/factors/${factorId}/challenge`, { token, body: {} })
const verify = await auth(`/auth/v1/factors/${factorId}/verify`, {
  token,
  body: { challenge_id: challenge.body.id, code },
})
check('a valid TOTP code is accepted', verify.status === 200 && Boolean(verify.body.access_token))
// Decode the JWT payload: the `aal` claim is the authoritative level.
const aalOf = (jwt) => JSON.parse(Buffer.from(jwt.split('.')[1], 'base64url').toString()).aal
check('verified session is aal2', verify.body.access_token ? aalOf(verify.body.access_token) === 'aal2' : false,
  verify.body.access_token ? `aal=${aalOf(verify.body.access_token)}` : 'no token')

// --- the second factor now blocks a bare password login ---
const freshLogin = await auth('/auth/v1/token?grant_type=password', {
  body: { email: 'student3@demo.test', password: PASSWORD },
})
check(
  'password alone now yields only aal1 (2FA is enforced)',
  Boolean(freshLogin.body.access_token) && aalOf(freshLogin.body.access_token) === 'aal1',
  freshLogin.body.access_token ? `aal=${aalOf(freshLogin.body.access_token)}` : 'no token',
)

// --- clean up: remove the factor so demo logins stay password-only ---
const del = await auth(`/auth/v1/factors/${factorId}`, { token: verify.body.access_token ?? token, method: 'DELETE' })
check('factor removed again (demo accounts stay password-only)', del.status === 200, `HTTP ${del.status}`)

const failed = results.filter((r) => !r.pass)
console.log(`\n${results.length - failed.length}/${results.length} checks passed.`)
if (failed.length) process.exit(1)
