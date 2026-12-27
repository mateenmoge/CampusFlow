/**
 * Verifies realtime notifications end-to-end in a real browser.
 *
 *   node scripts/verify-realtime.mjs
 *
 * Scenario: student2 holds the only seat, student3 is waitlisted. We open
 * student3's notifications page, then cancel student2's registration over the API.
 * The promotion notification must appear in the open page WITHOUT a reload.
 */
import { chromium } from 'playwright'

const URL = process.env.SUPABASE_URL
const KEY = process.env.SUPABASE_KEY
const BASE = process.env.BASE_URL ?? 'http://localhost:5173'
const PASSWORD = process.env.DEMO_PASSWORD ?? 'CampusFlow@2026'

if (!URL || !KEY) {
  console.error('Set SUPABASE_URL and SUPABASE_KEY (publishable key only).')
  process.exit(1)
}

async function signIn(email) {
  const res = await fetch(`${URL}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: PASSWORD }),
  })
  const body = await res.json()
  if (!res.ok) throw new Error(`sign-in failed for ${email}: ${JSON.stringify(body)}`)
  return body.access_token
}

async function rpc(token, fn, args) {
  const res = await fetch(`${URL}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  })
  return { status: res.status, body: await res.json() }
}

async function rest(token, path, init = {}) {
  const res = await fetch(`${URL}/rest/v1/${path}`, {
    ...init,
    headers: { apikey: KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Prefer: 'return=representation', ...(init.headers ?? {}) },
  })
  return { status: res.status, body: await res.json() }
}

const org = await signIn('organizer@demo.test')
const s2 = await signIn('student2@demo.test')
const s3 = await signIn('student3@demo.test')

// throwaway 1-seat event
const stamp = Date.now()
const created = await rest(org, 'events', {
  method: 'POST',
  body: JSON.stringify({
    organizer_id: (await (await fetch(`${URL}/auth/v1/user`, { headers: { apikey: KEY, Authorization: `Bearer ${org}` } })).json()).id,
    title: `Realtime Check ${stamp}`,
    description: 'Throwaway event for the realtime test.',
    category: 'Technical',
    venue: 'Online',
    start_at: new Date(stamp + 864e5).toISOString(),
    end_at: new Date(stamp + 864e5 + 36e5).toISOString(),
    registration_opens_at: new Date(stamp - 864e5).toISOString(),
    registration_closes_at: new Date(stamp + 432e5).toISOString(),
    capacity: 1,
    status: 'published',
  }),
})
const event = created.body[0]
if (!event?.id) throw new Error(`could not create test event: ${JSON.stringify(created.body)}`)

const seat = await rpc(s2, 'register_for_event', { p_event_id: event.id })
const queued = await rpc(s3, 'register_for_event', { p_event_id: event.id })
console.log(`setup: student2=${seat.body.status}, student3=${queued.body.status}`)

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' })
await page.fill('input[type="email"]', 'student3@demo.test')
await page.fill('input[type="password"]', PASSWORD)
await page.getByRole('button', { name: /^Sign in/ }).click()
await page.waitForTimeout(2500)
await page.goto(`${BASE}/notifications`, { waitUntil: 'networkidle' })
await page.waitForTimeout(2000)

const before = await page.locator('text=You were promoted').count()
console.log(`notifications page open, promotion notices visible before: ${before}`)

// Cancel the confirmed seat -> waitlist promotion -> notification row inserted
const cancelled = await rpc(s2, 'cancel_event_registration', { p_registration_id: seat.body.registration_id })
console.log(`cancel: ${cancelled.body.message}`)

let appeared = false
for (let i = 0; i < 15; i++) {
  await page.waitForTimeout(1000)
  if ((await page.locator('text=You were promoted').count()) > before) { appeared = true; break }
}
await page.screenshot({ path: 'docs/screenshots/26-realtime-promotion.png', fullPage: true })
await browser.close()

// cleanup — DELETE returns 204 with an empty body, so it is not parsed as JSON
const cleanup = await fetch(`${URL}/rest/v1/events?id=eq.${event.id}`, {
  method: 'DELETE',
  headers: { apikey: KEY, Authorization: `Bearer ${org}` },
})
console.log(`cleanup: deleted throwaway event (HTTP ${cleanup.status})`)

if (appeared) {
  console.log('PASS  promotion notification appeared live, no reload')
  process.exit(0)
}
console.log('FAIL  notification did not appear without a reload')
process.exit(1)
