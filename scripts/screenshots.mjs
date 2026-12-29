/**
 * Captures screenshots of the running app for submission + visual verification,
 * and checks every key route for horizontal overflow at the breakpoints the
 * redesign targets (1440 / 1280 / 768 / 390 / 360).
 *
 * Requires `npm run dev` on http://localhost:5173 and the seeded live database.
 *
 *   node scripts/screenshots.mjs            # screenshots + overflow report
 *   CHECK_ONLY=1 node scripts/screenshots.mjs   # overflow report only
 */
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import { requireDemoPassword } from './demo-credentials.mjs'

const BASE = process.env.BASE_URL ?? 'http://localhost:5173'
const OUT = 'docs/screenshots'
const PASSWORD = requireDemoPassword()
const CHECK_ONLY = process.env.CHECK_ONLY === '1'

mkdirSync(OUT, { recursive: true })

const browser = await chromium.launch()
const context = await browser.newContext({ viewport: { width: 1440, height: 950 } })
const page = await context.newPage()
const consoleErrors = []
page.on('console', (m) => {
  if (m.type() === 'error') consoleErrors.push(m.text())
})

async function shot(name, waitFor) {
  if (waitFor) await page.waitForSelector(waitFor, { timeout: 15000 }).catch(() => {})
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true })
  console.log(`saved ${OUT}/${name}.png`)
}

async function login(email) {
  await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' })
  await page.fill('input[type="email"]', email)
  await page.fill('input[type="password"]', PASSWORD)
  await page.getByRole('button', { name: /^Sign in/ }).click()
  await page.waitForTimeout(2500)
}

async function logout() {
  await page.evaluate(() => localStorage.clear())
  await context.clearCookies()
}

/* ---------------- overflow audit ---------------- */
const publicRoutes = ['/', '/explore', '/login', '/register', '/forgot-password', '/this-page-does-not-exist']
const studentRoutes = ['/dashboard', '/explore', '/my-registrations', '/my-tickets', '/notifications', '/profile', '/security']
const organizerRoutes = ['/organizer', '/organizer/events', '/organizer/create', '/organizer/announcements', '/organizer/scanner']
const adminRoutes = ['/admin', '/admin/users', '/admin/organizers', '/admin/events', '/admin/audit']
const sizes = [1440, 1280, 768, 390, 360]

const overflows = []

async function audit(label, routes) {
  for (const width of sizes) {
    await page.setViewportSize({ width, height: width < 500 ? 844 : 950 })
    for (const route of routes) {
      await page.goto(`${BASE}${route}`, { waitUntil: 'networkidle' })
      await page.waitForTimeout(700)
      const m = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        offenders: Array.from(document.querySelectorAll('body *'))
          .filter((el) => {
            const r = el.getBoundingClientRect()
            return r.width > 0 && r.right > window.innerWidth + 1 && getComputedStyle(el).position !== 'fixed'
          })
          .slice(0, 3)
          .map((el) => `${el.tagName.toLowerCase()}.${(el.className || '').toString().split(' ').filter(Boolean).slice(0, 3).join('.')}`),
      }))
      const overflow = m.scrollWidth - m.innerWidth
      if (overflow > 1) {
        overflows.push({ label, route, width, overflow, offenders: m.offenders })
        console.log(`  OVERFLOW ${label} ${route} @${width}px → +${overflow}px ${m.offenders.join(', ')}`)
      }
    }
  }
  console.log(`audited ${label}: ${routes.length} routes × ${sizes.length} widths`)
}

if (!CHECK_ONLY) {
  /* ---------------- screenshots at 1440 ---------------- */
  await page.setViewportSize({ width: 1440, height: 950 })

  // 1. public landing page with real events
  await page.goto(BASE, { waitUntil: 'networkidle' })
  await page.waitForTimeout(1500)
  await shot('01-landing')

  // 2. explore
  await page.goto(`${BASE}/explore`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(1500)
  await shot('02-explore')

  // 3. event detail as a student
  await login('student@demo.test')
  await page.goto(`${BASE}/explore`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(1200)
  const firstEvent = await page.locator('a[href^="/events/"]').first().getAttribute('href').catch(() => null)
  if (firstEvent) {
    await page.goto(`${BASE}${firstEvent}`, { waitUntil: 'networkidle' })
    await page.waitForTimeout(1200)
    await shot('03-event-detail')
  }

  // 4. student surfaces
  await page.goto(`${BASE}/dashboard`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(1500)
  await shot('04-student-dashboard')

  await page.goto(`${BASE}/my-tickets`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(1800)
  await shot('05-my-tickets-qr')

  await page.goto(`${BASE}/my-registrations`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(1500)
  await shot('06-my-registrations')

  await page.goto(`${BASE}/notifications`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(1200)
  await shot('07-notifications')

  await page.goto(`${BASE}/profile`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(1200)
  await shot('08-profile')

  await page.goto(`${BASE}/security`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(1200)
  await shot('16-security-2fa')

  await page.goto(`${BASE}/forgot-password`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(1000)
  await shot('17-forgot-password')

  // 5. organizer views
  await logout()
  await login('organizer@demo.test')
  await page.goto(`${BASE}/organizer`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(1500)
  await shot('09-organizer-dashboard')

  await page.goto(`${BASE}/organizer/events`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(1500)
  const manageLink = await page.locator('a[href*="/participants"]').first().getAttribute('href').catch(() => null)
  if (manageLink) {
    await page.goto(`${BASE}${manageLink}`, { waitUntil: 'networkidle' })
    await page.waitForTimeout(1500)
    await shot('10-participants')
  }

  await page.goto(`${BASE}/organizer/create`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(1200)
  await shot('11-create-event')

  await page.goto(`${BASE}/organizer/announcements`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(1400)
  await shot('12-announcements')

  await page.goto(`${BASE}/organizer/scanner`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(1500)
  await shot('13-scanner')

  // 6. admin
  await logout()
  await login('admin@demo.test')
  await page.goto(`${BASE}/admin`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(1500)
  await shot('14-admin-overview')

  await page.goto(`${BASE}/admin/users`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(1500)
  await shot('15-admin-users')

  await page.goto(`${BASE}/admin/organizers`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(1200)
  await shot('18-admin-organizers')

  await page.goto(`${BASE}/admin/events`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(1200)
  await shot('19-admin-events')

  await page.goto(`${BASE}/admin/audit`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(1500)
  await shot('20-admin-audit')

  // 7. 404 catch-all
  await page.goto(`${BASE}/this-page-does-not-exist`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(800)
  await shot('21-not-found')

  // 8. mobile / tablet viewports
  await logout()
  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  await mobile.goto(BASE, { waitUntil: 'networkidle' })
  await mobile.waitForTimeout(1500)
  await mobile.screenshot({ path: `${OUT}/22-mobile-landing.png`, fullPage: true })
  console.log(`saved ${OUT}/22-mobile-landing.png`)

  await mobile.goto(`${BASE}/explore`, { waitUntil: 'networkidle' })
  await mobile.waitForTimeout(1500)
  await mobile.screenshot({ path: `${OUT}/23-mobile-explore.png`, fullPage: true })
  console.log(`saved ${OUT}/23-mobile-explore.png`)

  await mobile.setViewportSize({ width: 360, height: 800 })
  await mobile.goto(`${BASE}/login`, { waitUntil: 'networkidle' })
  await mobile.waitForTimeout(1000)
  await mobile.screenshot({ path: `${OUT}/24-mobile-login-360.png`, fullPage: true })
  console.log(`saved ${OUT}/24-mobile-login-360.png`)

  await mobile.close()

  const tablet = await browser.newPage({ viewport: { width: 768, height: 1024 } })
  await tablet.goto(BASE, { waitUntil: 'networkidle' })
  await tablet.waitForTimeout(1500)
  await tablet.screenshot({ path: `${OUT}/25-tablet-landing-768.png`, fullPage: true })
  console.log(`saved ${OUT}/25-tablet-landing-768.png`)
  await tablet.close()
}

/* ---------------- overflow audit per role ---------------- */
await page.goto(BASE, { waitUntil: 'networkidle' })
await logout()
await audit('public', publicRoutes)

await login('student@demo.test')
await audit('student', studentRoutes)

await logout()
await login('organizer@demo.test')
await audit('organizer', organizerRoutes)

await logout()
await login('admin@demo.test')
await audit('admin', adminRoutes)

console.log('')
if (overflows.length === 0) {
  console.log(`OVERFLOW CHECK: PASS — no horizontal overflow on ${publicRoutes.length + studentRoutes.length + organizerRoutes.length + adminRoutes.length} routes × ${sizes.length} widths`)
} else {
  console.log(`OVERFLOW CHECK: FAIL — ${overflows.length} route/width combinations overflow`)
}
if (consoleErrors.length > 0) {
  console.log('console errors:')
  for (const e of new Set(consoleErrors)) console.log('  ', e)
} else {
  console.log('console errors: none')
}

await browser.close()
console.log('done')
