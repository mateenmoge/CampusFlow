/**
 * Captures screenshots of the running app for submission + visual verification.
 * Requires `npm run dev` on http://localhost:5173 and the seeded live database.
 *
 *   node scripts/screenshots.mjs
 */
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'

const BASE = process.env.BASE_URL ?? 'http://localhost:5173'
const OUT = 'docs/screenshots'
const PASSWORD = process.env.DEMO_PASSWORD ?? 'CampusFlow@2026'

mkdirSync(OUT, { recursive: true })

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1440, height: 950 } })
page.on('console', (m) => {
  if (m.type() === 'error') console.log('  [console error]', m.text())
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
  await page.getByRole('button', { name: 'Login' }).click()
  await page.waitForTimeout(2500)
}

async function logout() {
  await page.evaluate(() => localStorage.clear())
  await page.context().clearCookies()
}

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

// 4. dashboard + tickets
await page.goto(`${BASE}/dashboard`, { waitUntil: 'networkidle' })
await page.waitForTimeout(1500)
await shot('04-student-dashboard')

await page.goto(`${BASE}/my-tickets`, { waitUntil: 'networkidle' })
await page.waitForTimeout(1800)
await shot('05-my-tickets-qr')

await page.goto(`${BASE}/security`, { waitUntil: 'networkidle' })
await page.waitForTimeout(1200)
await shot('16-security-2fa')

await page.goto(`${BASE}/forgot-password`, { waitUntil: 'networkidle' })
await page.waitForTimeout(1000)
await shot('17-forgot-password')

await page.goto(`${BASE}/notifications`, { waitUntil: 'networkidle' })
await page.waitForTimeout(1200)
await shot('06-notifications')

// 5. organizer views
await logout()
await login('organizer@demo.test')
await page.goto(`${BASE}/organizer`, { waitUntil: 'networkidle' })
await page.waitForTimeout(1500)
await shot('07-organizer-dashboard')

await page.goto(`${BASE}/organizer/events`, { waitUntil: 'networkidle' })
await page.waitForTimeout(1500)
const manageLink = await page.locator('a[href*="/participants"]').first().getAttribute('href').catch(() => null)
if (manageLink) {
  await page.goto(`${BASE}${manageLink}`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(1500)
  await shot('08-participants')
}

await page.goto(`${BASE}/organizer/scanner`, { waitUntil: 'networkidle' })
await page.waitForTimeout(1500)
await shot('09-scanner')

// 6. admin
await logout()
await login('admin@demo.test')
await page.goto(`${BASE}/admin`, { waitUntil: 'networkidle' })
await page.waitForTimeout(1500)
await shot('10-admin-overview')

await page.goto(`${BASE}/admin/audit`, { waitUntil: 'networkidle' })
await page.waitForTimeout(1500)
await shot('11-audit-logs')

// 7. 404 catch-all
await page.goto(`${BASE}/this-page-does-not-exist`, { waitUntil: 'networkidle' })
await page.waitForTimeout(800)
await shot('12-not-found')

// 8. mobile viewport (sign-out first so the public page is captured)
await logout()
const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true })
await mobile.goto(BASE, { waitUntil: 'networkidle' })
await mobile.waitForTimeout(1500)
await mobile.screenshot({ path: `${OUT}/13-mobile-landing.png`, fullPage: true })
console.log(`saved ${OUT}/13-mobile-landing.png`)

await mobile.goto(`${BASE}/explore`, { waitUntil: 'networkidle' })
await mobile.waitForTimeout(1500)
await mobile.screenshot({ path: `${OUT}/14-mobile-explore.png`, fullPage: true })
console.log(`saved ${OUT}/14-mobile-explore.png`)

await browser.close()
console.log('done')
