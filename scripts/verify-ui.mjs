/**
 * Browser-level verification of the redesigned frontend.
 *
 * Drives the real UI in Chromium against the live Supabase project and asserts the
 * user-visible results of the flows the redesign touched: registration, QR ticket,
 * attendance check-in (success + reuse rejection), cancellation with confirmation,
 * admin role-dialog rules and route guards.
 *
 * Test data is created and removed by the script itself: two temporary events are
 * inserted through the API as the organizer and deleted again at the end (which
 * cascades their registrations). Audit-log rows from the run are kept — that is the
 * point of an audit log.
 *
 * Usage:
 *   npm run dev                     # in another terminal
 *   npm run verify:ui
 */
import { chromium } from 'playwright'
import { requireDemoPassword } from './demo-credentials.mjs'

const BASE = process.env.BASE_URL ?? 'http://localhost:5173'
const URL = process.env.SUPABASE_URL
const KEY = process.env.SUPABASE_KEY
const PASSWORD = requireDemoPassword()

if (!URL || !KEY) {
  console.error('Set SUPABASE_URL and SUPABASE_KEY (publishable key only), e.g. via --env-file=.env with SUPABASE_* names.')
  process.exit(1)
}

const stamp = Date.now().toString(36).toUpperCase()
const TITLE_CHECKIN = `UI check-in test ${stamp}`
const TITLE_CANCEL = `UI cancel test ${stamp}`

const results = []
function check(name, pass, detail = '') {
  results.push({ name, pass })
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`)
}

/* ---------------- test data via the REST API (publishable key + user session) ---------------- */
const tokenRes = await fetch(`${URL}/auth/v1/token?grant_type=password`, {
  method: 'POST',
  headers: { apikey: KEY, 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: 'organizer@demo.test', password: PASSWORD }),
})
const session = await tokenRes.json()
if (!tokenRes.ok) throw new Error(`organizer sign-in failed: ${JSON.stringify(session)}`)
const authHeaders = { apikey: KEY, Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' }

const now = Date.now()
const iso = (ms) => new Date(ms).toISOString()
function eventPayload(title, capacity) {
  return {
    organizer_id: session.user.id,
    title,
    description: 'Temporary event created by scripts/verify-ui.mjs and deleted at the end of the run.',
    category: 'Technical',
    venue: 'UI Verification Lab',
    start_at: iso(now + 7 * 864e5),
    end_at: iso(now + 7 * 864e5 + 36e5),
    registration_opens_at: iso(now - 864e5),
    registration_closes_at: iso(now + 6 * 864e5),
    capacity,
    status: 'published',
  }
}

async function insertEvent(title) {
  const res = await fetch(`${URL}/rest/v1/events`, {
    method: 'POST',
    headers: { ...authHeaders, Prefer: 'return=representation' },
    body: JSON.stringify(eventPayload(title, 5)),
  })
  const body = await res.json()
  if (!res.ok) throw new Error(`could not create test event: ${JSON.stringify(body)}`)
  return body[0]
}

const checkinEvent = await insertEvent(TITLE_CHECKIN)
const cancelEvent = await insertEvent(TITLE_CANCEL)
console.log(`created test events ${checkinEvent.id} / ${cancelEvent.id}`)

/* ---------------- browser ---------------- */
const browser = await chromium.launch()
const context = await browser.newContext({ viewport: { width: 1440, height: 950 } })
const page = await context.newPage()

async function login(email) {
  await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' })
  await page.fill('input[type="email"]', email)
  await page.fill('input[type="password"]', PASSWORD)
  await page.getByRole('button', { name: /^Sign in/ }).click()
  await page.waitForURL('**/dashboard', { timeout: 15000 })
  await page.waitForLoadState('networkidle')
}

/** Polls the rendered page text until the pattern appears (or 15 s pass). */
async function waitForText(pattern) {
  for (let i = 0; i < 30; i++) {
    const text = await page.locator('body').innerText()
    if (pattern.test(text)) return text
    await page.waitForTimeout(500)
  }
  return page.locator('body').innerText()
}

async function logout() {
  await page.evaluate(() => localStorage.clear())
  await context.clearCookies()
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' })
}

try {
  /* 1. public surfaces */
  await page.goto(BASE, { waitUntil: 'networkidle' })
  check('landing hero renders', await page.getByRole('heading', { name: /Your campus\. Every event\./i }).isVisible())
  // The register is a ruled list of links to real events, built from the published rows.
  const registerRows = await page.locator('a[href^="/events/"]').count()
  check('the register lists published events', registerRows > 0, `${registerRows} rows`)

  await page.goto(`${BASE}/explore`, { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: 'Technical', exact: true }).click()
  await page.waitForTimeout(400)
  check('category filter updates the result count', /events? in Technical/.test(await page.locator('p[aria-live="polite"]').first().innerText()),
    await page.locator('p[aria-live="polite"]').first().innerText())

  /* 2. student registers for the temporary check-in event */
  await login('student@demo.test')
  check('signed-in shell shows the sidebar', await page.getByRole('navigation', { name: 'Main navigation' }).isVisible())

  await page.goto(`${BASE}/events/${checkinEvent.id}`, { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: /^Register$|Join the waitlist/ }).click()
  // The page re-fetches after registering, so poll the rendered text instead of the
  // first [role="status"] node (the loading skeleton is one too).
  // The temporary event has 5 free seats, so this must be a confirmed registration.
  const registerBanner = await waitForText(/Registration confirmed|You are on the waitlist|already have an active/i)
  const registerLine = (registerBanner.match(/Registration confirmed[^\n]*|You are on the waitlist[^\n]*|You already have an active[^\n]*/i) ?? ['<no banner text>'])[0]
  check('registration returns a real result', /Registration confirmed/i.test(registerLine), registerLine)

  await page.goto(`${BASE}/my-tickets`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(1200)
  const ticketText = await page.locator('body').innerText()
  const code = (ticketText.match(/CF-[A-Z0-9]{6,}/) ?? [])[0] ?? ''
  check('QR ticket renders with a database-issued code', Boolean(code), code)
  check('ticket shows the temporary event', ticketText.includes(TITLE_CHECKIN))

  /* 3. organizer scans the ticket twice */
  await logout()
  await login('organizer@demo.test')
  await page.goto(`${BASE}/organizer/scanner`, { waitUntil: 'networkidle' })
  await page.selectOption('#ev', checkinEvent.id)
  await page.fill('#code', code)
  await page.getByRole('button', { name: 'Verify' }).click()
  let scanState = await waitForText(/Attendance recorded|Check-in failed/)
  check('valid ticket is checked in', /Attendance recorded/i.test(scanState),
    (scanState.match(/Attendance recorded[^\n]*/) ?? [scanState.slice(0, 60)])[0])

  await page.fill('#code', code)
  await page.getByRole('button', { name: 'Verify' }).click()
  scanState = await waitForText(/Ticket already used/)
  check('reused ticket is rejected', /Check-in refused/i.test(scanState) && /already/i.test(scanState),
    (scanState.match(/Check-in refused[^\n]*|Ticket already used[^\n]*/g) ?? []).join(' / ').slice(0, 90))

  /* 4. organizer participants list reflects the check-in */
  await page.goto(`${BASE}/organizer/events/${checkinEvent.id}/participants`, { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: /Attended/ }).click()
  await page.waitForTimeout(600)
  check('attendance appears in the participant list', (await page.locator('body').innerText()).includes('student@demo.test'))

  /* 5. student cancels a registration through the confirmation dialog */
  await logout()
  await login('student@demo.test')
  await page.goto(`${BASE}/events/${cancelEvent.id}`, { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: /^Register$|Join the waitlist/ }).click()
  await page.waitForTimeout(1800)
  await page.goto(`${BASE}/my-registrations`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(1200)
  const cancelRow = page.locator('li', { hasText: TITLE_CANCEL }).first()
  await cancelRow.getByRole('button', { name: 'Cancel' }).click()
  const dialogVisible = await page.getByRole('dialog').isVisible()
  check('cancellation asks for confirmation first', dialogVisible)
  await page.getByRole('button', { name: /Cancel registration/ }).click()
  // Wait for the dialog to close first, otherwise its "cannot be undone" copy matches the poll.
  await page.getByRole('dialog').waitFor({ state: 'hidden', timeout: 15000 })
  const toastText = await waitForText(/Registration cancelled|Cannot|not found/i)
  const toastLine = (toastText.match(/Registration cancelled[^\n]*|Cannot[^\n]*|Registration not found[^\n]*/i) ?? ['<no toast text>'])[0]
  check('cancellation reports the backend message', /Registration cancelled/i.test(toastLine), toastLine)
  check('row now shows the cancelled state', (await cancelRow.innerText()).toLowerCase().includes('cancel'))

  /* 6. admin rules */
  await logout()
  await login('admin@demo.test')
  await page.goto(`${BASE}/admin/users`, { waitUntil: 'networkidle' })
  const selfRow = page.locator('tr', { hasText: 'admin@demo.test' }).first()
  check('admin cannot edit their own role', (await selfRow.innerText()).includes('Cannot edit your own role'))
  await page.locator('tr', { hasText: 'student2@demo.test' }).first().getByRole('button', { name: 'Make organizer' }).click()
  check('role change is confirmed in a dialog', await page.getByRole('dialog').isVisible())
  await page.getByRole('button', { name: 'Cancel' }).click()

  /* 7. guards */
  await logout()
  await page.goto(`${BASE}/admin/users`, { waitUntil: 'networkidle' })
  check('signed-out visitor is redirected from /admin', page.url().includes('/login'), page.url())
  await page.goto(`${BASE}/dashboard`, { waitUntil: 'networkidle' })
  check('signed-out visitor is redirected from /dashboard', page.url().includes('/login'), page.url())
} finally {
  await browser.close()

  /* ---------------- cleanup: deleting the events cascades their registrations ---------------- */
  for (const id of [checkinEvent.id, cancelEvent.id]) {
    const res = await fetch(`${URL}/rest/v1/events?id=eq.${id}`, { method: 'DELETE', headers: authHeaders })
    if (!res.ok) console.log(`could not delete test event ${id}: ${await res.text()}`)
  }
  console.log('deleted both test events (registrations cascaded)')
}

const failed = results.filter((r) => !r.pass)
console.log('')
console.log(`UI VERIFICATION: ${results.length - failed.length}/${results.length} checks passed`)
if (failed.length > 0) {
  console.log('failed checks:')
  for (const f of failed) console.log(`  - ${f.name}`)
  process.exit(1)
}
