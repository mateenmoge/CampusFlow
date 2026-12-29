/**
 * Verifies the auth flows that cannot be unit-tested:
 *   - password reset request (and that it doesn't leak whether an account exists)
 *   - the "set new password" mechanic (updateUser), which ResetPassword uses
 *   - uniform login failure messages
 *
 *   SUPABASE_URL=... SUPABASE_KEY=... node scripts/verify-auth-flows.mjs
 *
 * Limits: actual email delivery is NOT verified. Demo accounts are @demo.test,
 * which cannot receive mail. What is verified is that the request is accepted and
 * that the password-update path works once a recovery session exists.
 */
import { requireDemoPassword } from './demo-credentials.mjs'

const url = process.env.SUPABASE_URL
const key = process.env.SUPABASE_KEY
const password = requireDemoPassword()
if (!url || !key) {
  console.error('Set SUPABASE_URL and SUPABASE_KEY (publishable key only).')
  process.exit(1)
}

const results = []
function check(name, pass, detail = '') {
  results.push({ name, pass })
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`)
}

const headers = { apikey: key, 'Content-Type': 'application/json' }

async function post(path, body, token) {
  const res = await fetch(`${url}${path}`, {
    method: 'POST',
    headers: token ? { ...headers, Authorization: `Bearer ${token}` } : headers,
    body: JSON.stringify(body),
  })
  return { status: res.status, body: await res.json().catch(() => ({})) }
}

// --- 1. reset request on a valid domain gives a neutral answer even for unknown addresses ---
const unknownValidDomain = await post('/auth/v1/recover', { email: `nobody-${Date.now()}@gmail.com` })
check(
  'reset request returns a neutral 200 for an unknown address (no enumeration)',
  unknownValidDomain.status === 200,
  `HTTP ${unknownValidDomain.status}`,
)

// Known platform limitation: Supabase validates the domain, so the demo accounts
// (@demo.test) cannot receive reset mail at all. Documented in SETUP_FOR_BEGINNERS.md.
const demoAccountReset = await post('/auth/v1/recover', { email: 'student@demo.test' })
console.log(
  `INFO  reset for @demo.test → HTTP ${demoAccountReset.status} ${demoAccountReset.body.error_code ?? ''}` +
    ' (expected: Supabase rejects the reserved .test domain — do not demo reset with demo accounts)',
)

// --- 2. wrong password and unknown email produce the same failure ---
const wrongPass = await post('/auth/v1/token?grant_type=password', { email: 'student@demo.test', password: 'definitely-wrong' })
const unknownUser = await post('/auth/v1/token?grant_type=password', { email: 'ghost@demo.test', password: 'definitely-wrong' })
check(
  'login failures are indistinguishable (no account enumeration)',
  wrongPass.status === unknownUser.status && wrongPass.body.error_code === unknownUser.body.error_code,
  `${wrongPass.body.error_code} vs ${unknownUser.body.error_code}`,
)

// --- 3. the password-update mechanic ResetPassword relies on ---
const signIn = await post('/auth/v1/token?grant_type=password', { email: 'student3@demo.test', password })
if (!signIn.body.access_token) {
  check('could sign in to test the update path', false, JSON.stringify(signIn.body))
} else {
  const token = signIn.body.access_token
  const tempPassword = `Temp-${Date.now()}-Aa1`
  const update = await fetch(`${url}/auth/v1/user`, {
    method: 'PUT',
    headers: { ...headers, Authorization: `Bearer ${token}` },
    body: JSON.stringify({ password: tempPassword }),
  })
  check('updateUser accepts a new password (the ResetPassword mechanic)', update.status === 200, `HTTP ${update.status}`)

  // Restore the account password supplied through the local environment.
  const restore = await post('/auth/v1/token?grant_type=password', { email: 'student3@demo.test', password: tempPassword })
  const restored = await fetch(`${url}/auth/v1/user`, {
    method: 'PUT',
    headers: { ...headers, Authorization: `Bearer ${restore.body.access_token}` },
    body: JSON.stringify({ password }),
  })
  check('account password restored', restored.status === 200, `HTTP ${restored.status}`)

  const reLogin = await post('/auth/v1/token?grant_type=password', { email: 'student3@demo.test', password })
  check('supplied credentials work again', Boolean(reLogin.body.access_token))
}

const failed = results.filter((r) => !r.pass)
console.log(`\n${results.length - failed.length}/${results.length} checks passed.`)
if (failed.length) process.exit(1)
