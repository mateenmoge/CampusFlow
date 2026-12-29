/**
 * Concurrency load test against the live backend.
 *
 *   SUPABASE_URL=... SUPABASE_KEY=... node scripts/load-test.mjs [rounds] [capacity]
 *
 * Each round creates a fresh event and fires one registration per demo student
 * simultaneously (3 distinct users racing for `capacity` seats). Because only
 * three demo accounts exist, repeating rounds gives many independent real races
 * rather than one big burst.
 *
 * Asserts per round: confirmed === min(capacity, accounts). Reports latency
 * percentiles across every request. This is the measurement behind the claim
 * "the row lock prevents overbooking".
 */
import { requireDemoPassword } from './demo-credentials.mjs'

const url = process.env.SUPABASE_URL
const key = process.env.SUPABASE_KEY
const ROUNDS = Number(process.argv[2] ?? 10)
const CAPACITY = Number(process.argv[3] ?? 2)
const PASSWORD = requireDemoPassword()

if (!url || !key) {
  console.error('Set SUPABASE_URL and SUPABASE_KEY (publishable key only).')
  process.exit(1)
}

async function signIn(email) {
  const res = await fetch(`${url}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: PASSWORD }),
  })
  const body = await res.json()
  if (!body.access_token) throw new Error(`sign-in failed for ${email}`)
  return body.access_token
}

async function rpc(token, fn, args) {
  const started = performance.now()
  const res = await fetch(`${url}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  })
  const body = await res.json()
  return { status: res.status, body, ms: performance.now() - started }
}

const org = await signIn('organizer@demo.test')
const accounts = await Promise.all(['student', 'student2', 'student3'].map(async (u) => ({
  email: u,
  token: await signIn(`${u}@demo.test`),
})))
const orgUser = await (await fetch(`${url}/auth/v1/user`, { headers: { apikey: key, Authorization: `Bearer ${org}` } })).json()

async function createEvent(n) {
  const stamp = Date.now() + n
  const res = await fetch(`${url}/rest/v1/events`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${org}`, 'Content-Type': 'application/json', Prefer: 'return=representation' },
    body: JSON.stringify({
      organizer_id: orgUser.id,
      title: `Load Test ${stamp}`,
      description: 'Throwaway event for the load test.',
      category: 'Technical',
      venue: 'Automation',
      start_at: new Date(stamp + 864e5).toISOString(),
      end_at: new Date(stamp + 864e5 + 36e5).toISOString(),
      registration_opens_at: new Date(stamp - 864e5).toISOString(),
      registration_closes_at: new Date(stamp + 432e5).toISOString(),
      capacity: CAPACITY,
      status: 'published',
    }),
  })
  const body = await res.json()
  if (!body[0]?.id) throw new Error(`could not create event: ${JSON.stringify(body)}`)
  return body[0].id
}

console.log(`${ROUNDS} rounds · ${accounts.length} concurrent users per round · capacity ${CAPACITY}`)

const allLatencies = []
let overbooked = 0
const outcomeTally = {}

for (let round = 1; round <= ROUNDS; round++) {
  const eventId = await createEvent(round)
  const results = await Promise.all(accounts.map((a) => rpc(a.token, 'register_for_event', { p_event_id: eventId })))

  // A duplicate reply carries success:false but still echoes the old status,
  // so classify on success first.
  const statuses = results.map((r) => (r.body.success === true ? r.body.status : 'rejected'))
  statuses.forEach((s) => { outcomeTally[s] = (outcomeTally[s] ?? 0) + 1 })
  results.forEach((r) => allLatencies.push(r.ms))

  const confirmed = statuses.filter((s) => s === 'confirmed').length
  const expected = Math.min(CAPACITY, accounts.length)
  const ok = confirmed === expected
  if (!ok) overbooked++
  process.stdout.write(ok ? '.' : 'X')

  await fetch(`${url}/rest/v1/events?id=eq.${eventId}`, {
    method: 'DELETE',
    headers: { apikey: key, Authorization: `Bearer ${org}` },
  })
}

const sorted = allLatencies.sort((a, b) => a - b)
const pct = (p) => sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))].toFixed(0)

console.log(`\noutcomes: ${JSON.stringify(outcomeTally)}`)
console.log(`latency over ${sorted.length} requests: p50 ${pct(50)}ms · p95 ${pct(95)}ms · max ${sorted.at(-1).toFixed(0)}ms`)
console.log(`rounds with a wrong confirm count: ${overbooked}/${ROUNDS}`)

if (overbooked > 0) {
  console.error('FAIL  capacity was not enforced exactly in every round')
  process.exit(1)
}
console.log(`PASS  every round confirmed exactly ${Math.min(CAPACITY, accounts.length)} seat(s); capacity never exceeded`)
