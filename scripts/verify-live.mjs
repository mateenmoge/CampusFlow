/**
 * Live end-to-end verification against a real Supabase project.
 *
 * Unlike the PGlite suite (single connection), this fires genuinely parallel HTTP
 * requests, so the `SELECT ... FOR UPDATE` row lock in register_for_event is
 * exercised with real concurrent transactions.
 *
 * Usage:
 *   SUPABASE_URL=https://<ref>.supabase.co \
 *   SUPABASE_KEY=sb_publishable_... \
 *   node scripts/verify-live.mjs
 *
 * Expects the demo accounts created per SETUP_FOR_BEGINNERS.md and an event
 * titled "Robotics Innovation Challenge" with capacity 2.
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

async function signIn(email) {
  const res = await fetch(`${url}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  const body = await res.json()
  if (!res.ok) throw new Error(`sign-in failed for ${email}: ${JSON.stringify(body)}`)
  return body.access_token
}

async function rpc(token, fn, args) {
  const res = await fetch(`${url}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: {
      apikey: key,
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(args),
  })
  const body = await res.json()
  return { status: res.status, body }
}

async function rest(token, path, params = '') {
  const res = await fetch(`${url}/rest/v1/${path}${params}`, {
    headers: { apikey: key, Authorization: `Bearer ${token}` },
  })
  return { status: res.status, body: await res.json() }
}

const tokens = {}
const userIds = {}
for (const who of ['student', 'student2', 'student3', 'organizer', 'admin']) {
  tokens[who] = await signIn(`${who}@demo.test`)
  const me = await fetch(`${url}/auth/v1/user`, {
    headers: { apikey: key, Authorization: `Bearer ${tokens[who]}` },
  })
  const profile = await me.json()
  userIds[who] = profile.id
}
console.log('Signed in 5 demo accounts.\n')

// --- create a throwaway capacity-2 event so the run is repeatable ---
const now = Date.now()
const createRes = await fetch(`${url}/rest/v1/events`, {
  method: 'POST',
  headers: {
    apikey: key,
    Authorization: `Bearer ${tokens.organizer}`,
    'Content-Type': 'application/json',
    Prefer: 'return=representation',
  },
  body: JSON.stringify({
    organizer_id: userIds.organizer,
    title: `Live Verification ${now}`,
    description: 'Throwaway event created by scripts/verify-live.mjs and deleted at the end.',
    category: 'Technical',
    venue: 'Automated Test Venue',
    start_at: new Date(now + 864e5).toISOString(),
    end_at: new Date(now + 864e5 + 36e5).toISOString(),
    registration_opens_at: new Date(now - 864e5).toISOString(),
    registration_closes_at: new Date(now + 432e5).toISOString(),
    capacity: 2,
    status: 'published',
  }),
})
const created = await createRes.json()
if (!createRes.ok) throw new Error(`could not create the test event: ${JSON.stringify(created)}`)
const event = created[0]
console.log(`Temporary event for this run: "${event.title}" (capacity ${event.capacity})\n`)

// --- 1. three students race for two seats, concurrently ---
const starters = ['student', 'student2', 'student3']
const raced = await Promise.all(starters.map((who) => rpc(tokens[who], 'register_for_event', { p_event_id: event.id })))
const outcomes = raced.map((r, i) => ({ who: starters[i], ...r.body }))
outcomes.forEach((o) => console.log(`  ${o.who}: ${o.status} -> ${o.message}`))

const confirmed = outcomes.filter((o) => o.status === 'confirmed')
const waitlisted = outcomes.filter((o) => o.status === 'waitlisted')
check(
  'concurrent registration never overbooks (exactly capacity winners)',
  confirmed.length === event.capacity && waitlisted.length === 3 - event.capacity,
  `${confirmed.length} confirmed / ${waitlisted.length} waitlisted`,
)
check('every concurrent request was handled (no errors)', raced.every((r) => r.status === 200))
check('waitlisted student received no ticket', waitlisted.every((o) => !o.ticket_code))

// --- 2. duplicate registration rejected ---
const dupe = await rpc(tokens[confirmed[0].who], 'register_for_event', { p_event_id: event.id })
check('duplicate registration rejected', dupe.body.success === false, dupe.body.message)

// --- 3. student cannot read another student's registrations (RLS) ---
const othersRegs = await rest(tokens.student, 'event_registrations', `?select=*&event_id=eq.${event.id}`)
const visibleUserIds = new Set(othersRegs.body.map((r) => r.user_id))
check('RLS hides other students\' registrations', visibleUserIds.size === 1, `${othersRegs.body.length} row(s) visible`)

// --- 4. cancellation promotes the waitlisted student atomically ---
const cancelled = await rpc(tokens[confirmed[0].who], 'cancel_event_registration', {
  p_registration_id: confirmed[0].registration_id,
})
check('cancellation succeeds', cancelled.body.success === true, cancelled.body.message)
check('a waitlisted student was promoted', Boolean(cancelled.body.promoted_user_id))

const promotedWho = waitlisted.find((o) => o.registration_id)
const promoted = await rpc(tokens[promotedWho.who], 'register_for_event', { p_event_id: event.id })
check('promoted student now holds a ticket', promoted.body.success === false && promoted.body.ticket_code?.startsWith('CF-'),
  `status ${promoted.body.status}`)

// --- 5. organizer check-in is one-time ---
const participants = await rest(tokens.organizer, 'event_registrations', `?select=id,user_id,ticket_code,status&event_id=eq.${event.id}&status=eq.confirmed`)
const ticket = participants.body[0]?.ticket_code
const firstScan = await rpc(tokens.organizer, 'check_in_registration', { p_event_id: event.id, p_ticket_code: ticket })
check('organizer can check a valid ticket in', firstScan.body.success === true, firstScan.body.message)
const secondScan = await rpc(tokens.organizer, 'check_in_registration', { p_event_id: event.id, p_ticket_code: ticket })
check('second scan of the same ticket is rejected', secondScan.body.success === false, secondScan.body.message)

// --- 6. a student cannot check tickets in ---
const studentScan = await rpc(tokens.student, 'check_in_registration', { p_event_id: event.id, p_ticket_code: ticket })
check('student cannot record attendance', studentScan.body.success === false, studentScan.body.message)

// --- 7. role escalation is blocked, admin grant works ---
const escalation = await rpc(tokens.student, 'admin_set_role', {
  p_user_id: userIds.student,
  p_role: 'admin',
})
check('student cannot promote themselves to admin', escalation.body.success === false, escalation.body.message)
const stillStudent = await rest(tokens.admin, 'profiles', `?select=role&id=eq.${userIds.student}`)
check('escalation attempt left the role unchanged', stillStudent.body[0]?.role === 'student', `role is ${stillStudent.body[0]?.role}`)

const adminGrant = await rpc(tokens.admin, 'admin_set_role', { p_user_id: userIds.student2, p_role: 'student' })
check('admin can change a role', adminGrant.status === 200 && adminGrant.body.success === true, adminGrant.body.message)

// --- 8. announcements fan out notifications ---
const announce = await rpc(tokens.organizer, 'publish_announcement', {
  p_event_id: event.id,
  p_title: 'Live verification',
  p_message: 'Automated check from scripts/verify-live.mjs',
})
check('organizer announcement notifies active registrants', announce.body.success === true, announce.body.message)

// --- clean up the throwaway event (cascades to its registrations) ---
const del = await fetch(`${url}/rest/v1/events?id=eq.${event.id}`, {
  method: 'DELETE',
  headers: { apikey: key, Authorization: `Bearer ${tokens.organizer}` },
})
console.log(`\nCleaned up the temporary event (HTTP ${del.status}).`)

const failed = results.filter((r) => !r.pass)
console.log(`${results.length - failed.length}/${results.length} checks passed.`)
if (failed.length) {
  console.log('FAILED:', failed.map((f) => f.name).join(', '))
  process.exit(1)
}
