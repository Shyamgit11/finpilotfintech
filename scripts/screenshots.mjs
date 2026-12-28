// Regenerates docs/screenshots. Run `npm run build && npm run preview` first.
import { chromium } from '@playwright/test'

const base = process.env.BASE_URL ?? 'http://localhost:4173'
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {})
const shoot = async (name, route, viewport, prepare) => {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1.5, timezoneId: 'Asia/Kolkata' })
  await page.goto(`${base}/#${route}`)
  await page.locator('h1').waitFor()
  await prepare?.(page)
  await page.waitForTimeout(400)
  await page.screenshot({ path: `docs/screenshots/${name}.png` })
  await page.close()
}
const desktop = { width: 1440, height: 1000 }
const phone = { width: 390, height: 844 }
await shoot('dashboard', 'dashboard', desktop)
await shoot('expenses', 'expenses', desktop)
await shoot('portfolio', 'portfolio', desktop)
await shoot('net-worth', 'net-worth', desktop)
await shoot('analyst', 'analyst', desktop, async (p) => {
  await p.getByRole('button', { name: 'Which debt costs the most?' }).click()
  await p.getByRole('button', { name: 'Can I afford ₹50,000?' }).click()
})
await shoot('sip-calculator', 'sip', desktop)
await shoot('simulator', 'simulator', desktop)
await shoot('mobile-dashboard', 'dashboard', phone)
await shoot('mobile-portfolio', 'portfolio', phone)
await shoot('mobile-add-transaction', 'expenses', phone, (p) => p.getByRole('button', { name: 'Add transaction' }).first().click())
await browser.close()
