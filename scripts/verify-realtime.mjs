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
import { requireDemoPassword } from './demo-credentials.mjs'

const URL = process.env.SUPABASE_URL
const KEY = process.env.SUPABASE_KEY
const BASE = process.env.BASE_URL ?? 'http://localhost:5173'
const PASSWORD = requireDemoPassword()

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
  const body = res.status === 204 ? null : await res.json()
  return { status: res.status, body }
}

async function main() {
  let browser
  let organizerToken
  let student3Token
  let student3UserId
  let eventId
  let testError

  try {
    organizerToken = await signIn('organizer@demo.test')
    const student2 = await signIn('student2@demo.test')
    student3Token = await signIn('student3@demo.test')

    async function currentUser(token) {
      const response = await fetch(`${URL}/auth/v1/user`, {
        headers: { apikey: KEY, Authorization: `Bearer ${token}` },
      })
      const user = await response.json()
      if (!response.ok || !user.id) throw new Error('Could not identify a demo account.')
      return user
    }
    const [organizer, student3User] = await Promise.all([
      currentUser(organizerToken),
      currentUser(student3Token),
    ])
    student3UserId = student3User.id

    const stamp = Date.now()
    const created = await rest(organizerToken, 'events', {
      method: 'POST',
      body: JSON.stringify({
        organizer_id: organizer.id,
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
    const event = created.body?.[0]
    if ((created.status !== 201 && created.status !== 200) || !event?.id) {
      throw new Error(`Could not create test event (HTTP ${created.status}).`)
    }
    eventId = event.id

    const seat = await rpc(student2, 'register_for_event', { p_event_id: eventId })
    const queued = await rpc(student3Token, 'register_for_event', { p_event_id: eventId })
    if (seat.status !== 200 || seat.body.status !== 'confirmed'
      || queued.status !== 200 || queued.body.status !== 'waitlisted') {
      throw new Error(`Unexpected test setup: student2=${seat.body.status}, student3=${queued.body.status}.`)
    }
    console.log(`setup: student2=${seat.body.status}, student3=${queued.body.status}`)

    browser = await chromium.launch()
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
    const consoleErrors = []
    page.on('console', (message) => {
      if (message.type() === 'error') consoleErrors.push(message.text())
    })
    page.on('pageerror', (error) => consoleErrors.push(error.message))

    await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' })
    await page.fill('input[type="email"]', 'student3@demo.test')
    await page.fill('input[type="password"]', PASSWORD)
    await page.getByRole('button', { name: /^Sign in/ }).click()
    await page.waitForURL('**/dashboard')
    await page.goto(`${BASE}/notifications`, { waitUntil: 'networkidle' })
    await page.getByRole('heading', { name: 'Notifications' }).waitFor()
    await page.locator('[data-realtime-status="subscribed"][data-notifications-loaded="true"]')
      .waitFor({ timeout: 20000 })
    console.log('notifications page loaded, Realtime status: SUBSCRIBED')

    const cancelled = await rpc(student2, 'cancel_event_registration', {
      p_registration_id: seat.body.registration_id,
    })
    if (cancelled.status !== 200 || !cancelled.body.success
      || cancelled.body.promoted_user_id !== student3User.id) {
      throw new Error(`Waitlist promotion failed: ${cancelled.body.message}`)
    }
    console.log(`cancel: ${cancelled.body.message}`)

    const notificationResult = await rest(
      student3Token,
      `notifications?select=id,title,event_id,user_id&user_id=eq.${cancelled.body.promoted_user_id}&event_id=eq.${eventId}&order=created_at.desc&limit=1`,
    )
    const notification = notificationResult.body?.[0]
    if (notificationResult.status !== 200 || !notification?.id
      || notification.user_id !== student3User.id) {
      throw new Error('Could not read the promoted student’s notification under their own session.')
    }

    const notificationRow = page.locator(`[data-notification-id="${notification.id}"]`)
    await notificationRow.waitFor({ state: 'visible', timeout: 20000 })
    await notificationRow.getByText('🎉 You were promoted!', { exact: true }).waitFor()
    if (await notificationRow.count() !== 1) {
      throw new Error('The same notification was rendered more than once.')
    }
    await page.screenshot({ path: 'docs/screenshots/26-realtime-promotion.png', fullPage: true })
    console.log('PASS  promotion notification appeared live, no reload')
    console.log(`browser console errors: ${consoleErrors.length}`)
    for (const message of consoleErrors) console.log(`  ${message}`)
  } catch (error) {
    testError = error
  }

  let cleanupError
  try {
    if (browser) await browser.close()
  } catch (error) {
    cleanupError = error
  }
  if (eventId && organizerToken) {
    try {
      if (student3Token && student3UserId) {
        const notificationCleanup = await fetch(
          `${URL}/rest/v1/notifications?user_id=eq.${student3UserId}&event_id=eq.${eventId}`,
          {
            method: 'DELETE',
            headers: { apikey: KEY, Authorization: `Bearer ${student3Token}` },
          },
        )
        if (!notificationCleanup.ok) {
          throw new Error(`Could not clean up test notification (HTTP ${notificationCleanup.status}).`)
        }
      }
    } catch (error) {
      cleanupError = error
    }
    try {
      const eventCleanup = await fetch(`${URL}/rest/v1/events?id=eq.${eventId}`, {
        method: 'DELETE',
        headers: { apikey: KEY, Authorization: `Bearer ${organizerToken}` },
      })
      if (!eventCleanup.ok) {
        throw new Error(`Could not clean up test event (HTTP ${eventCleanup.status}).`)
      }
      console.log(`cleanup: deleted test notification and event (HTTP ${eventCleanup.status}).`)
    } catch (error) {
      cleanupError = error
    }
  }
  if (cleanupError) console.error('Test cleanup failed:', cleanupError)
  if (testError) throw testError
  if (cleanupError) throw cleanupError
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
