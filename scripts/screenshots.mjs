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

await browser.close()
console.log('done')
