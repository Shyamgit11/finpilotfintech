import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'

const PAGES = ['dashboard', 'expenses', 'portfolio', 'net-worth', 'analyst', 'sip', 'simulator', 'account']
let problems
test.beforeEach(async ({ page }) => {
  problems = []
  page.on('pageerror', (e) => problems.push(e.message))
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()))
})
test.afterEach(() => expect(problems).toEqual([]))

const open = async (page, name) => { await page.goto(`/#${name}`); await expect(page.locator('h1')).toBeVisible() }
const startEmpty = async (page) => {
  await open(page, 'account')
  await page.getByRole('button', { name: 'Start empty' }).click()
  await page.getByRole('button', { name: 'Clear everything' }).click()
  await expect(page.getByText('All records cleared')).toBeVisible()
}

test('expenses: validate, add, edit, delete, undo, persist', async ({ page }) => {
  await startEmpty(page)
  await open(page, 'expenses')
  await page.getByRole('button', { name: 'Add transaction' }).first().click()
  const dialog = page.getByRole('dialog', { name: 'Add transaction' })
  await dialog.getByRole('button', { name: 'Add transaction' }).click()
  await expect(dialog.getByText('Enter an amount.')).toBeVisible()
  await expect(dialog.getByText('Enter a description.')).toBeVisible()
  await dialog.getByLabel('Amount').fill('1,250.50')
  await dialog.getByLabel('Description').fill('Test groceries')
  await dialog.getByRole('button', { name: 'Add transaction' }).click()
  await expect(dialog).toBeHidden()
  const row = page.getByTestId('transaction')
  await expect(row).toContainText('₹1,250.50')

  await page.getByRole('button', { name: 'Edit Test groceries' }).click()
  await page.getByLabel('Amount').fill('2000')
  await page.getByLabel('Category').last().selectOption('Dining out')
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(row).toContainText('₹2,000')
  await expect(row).toContainText('Dining out')

  await page.reload()
  await expect(row).toContainText('₹2,000')
  await page.getByRole('button', { name: 'Delete Test groceries' }).click()
  await expect(row).toHaveCount(0)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(row).toHaveCount(1)
})

test('expenses: filters, pages and CSV export', async ({ page }) => {
  await open(page, 'expenses')
  await page.getByLabel('Period').selectOption('12m')
  await expect(page.getByText('Page 1 of')).toBeVisible()
  await page.getByRole('button', { name: 'Next page' }).click()
  await expect(page.getByText('Page 2 of')).toBeVisible()
  await page.getByLabel('Search').fill('salary')
  await expect(page.getByTestId('transaction')).toHaveCount(12)
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export CSV' }).click()
  const csv = readFileSync(await (await download).path(), 'utf8')
  expect(csv.trim().split('\r\n')).toHaveLength(13)
  await page.getByLabel('Search').fill('zzz')
  await page.getByRole('button', { name: 'Clear filters' }).click()
  await expect(page.getByTestId('transaction').first()).toBeVisible()
})

test('portfolio: add, edit, reprice, delete, and net worth follows', async ({ page }) => {
  await startEmpty(page)
  await open(page, 'portfolio')
  await page.getByRole('button', { name: 'Add holding' }).first().click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Name').fill('Test Index Fund')
  await dialog.getByLabel('Type').selectOption('mf')
  await dialog.getByLabel('Units').fill('100')
  await dialog.getByLabel('Average NAV').fill('50')
  await dialog.getByLabel('Current NAV').fill('-1')
  await dialog.getByRole('button', { name: 'Add holding' }).click()
  await expect(dialog.getByText('Current price must be at least 0.')).toBeVisible()
  await dialog.getByLabel('Current NAV').fill('60')
  await dialog.getByRole('button', { name: 'Add holding' }).click()
  const row = page.getByTestId('holding')
  await expect(row).toContainText('₹6,000')
  await expect(row).toContainText('+₹1,000')
  await page.getByRole('button', { name: 'Update prices' }).click()
  await page.getByRole('dialog').getByLabel('Test Index Fund').fill('40')
  await page.getByRole('button', { name: 'Save prices' }).click()
  await expect(row).toContainText('−₹1,000')
  await page.getByRole('button', { name: 'By class' }).click()
  await expect(page.getByRole('img', { name: 'Allocation: Equity 100%' })).toBeVisible()
  await open(page, 'net-worth')
  await expect(page.getByTestId('net-worth')).toHaveText('₹4,000')
  await open(page, 'portfolio')
  await page.getByRole('button', { name: 'Delete Test Index Fund' }).click()
  await expect(page.getByText('No holdings yet')).toBeVisible()
})

test('net worth: assets minus liabilities, and snapshots', async ({ page }) => {
  await startEmpty(page)
  await open(page, 'net-worth')
  for (const [button, name, amount] of [['Add asset', 'Bank', '1,00,000'], ['Add liability', 'Loan', '150000']]) {
    await page.getByRole('button', { name: button }).click()
    const d = page.getByRole('dialog')
    await d.getByLabel('Name').fill(name)
    await d.getByLabel(/amount|value/i).fill(amount)
    await d.getByRole('button', { name: button }).click()
    await expect(d).toBeHidden()
  }
  await expect(page.getByTestId('net-worth')).toHaveText('−₹50,000')
  await page.getByRole('button', { name: /Save this month/ }).click()
  await expect(page.getByRole('button', { name: /Update this month/ })).toBeVisible()
  await page.getByRole('button', { name: 'Edit Loan' }).click()
  await page.getByLabel('Outstanding amount').fill('25000')
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByTestId('net-worth')).toHaveText('₹75,000')
})

test('SIP calculator matches the known result and refuses bad input', async ({ page }) => {
  await open(page, 'sip')
  const field = (name) => page.getByRole('textbox', { name })
  await field('Monthly investment').fill('10000')
  await field('Assumed annual return').fill('12')
  await field('Duration').fill('10')
  await expect(page.getByTestId('sip-result')).toHaveText('₹23,23,391')
  await field('Duration').fill('2.5')
  await expect(page.getByText('Duration must be a whole number.')).toBeVisible()
  await expect(page.getByTestId('sip-result')).toHaveCount(0)
  await field('Duration').fill('10')
  await page.getByRole('button', { name: 'SIP for a goal' }).click()
  await field('Target amount').fill('2323390')
  await expect(page.getByTestId('sip-result')).toHaveText('₹10,000')
  await page.getByRole('slider', { name: 'Duration slider' }).fill('20')
  await expect(field('Duration')).toHaveValue('20')
})

test('simulator: edit, save, reload, duplicate, delete', async ({ page }) => {
  await open(page, 'simulator')
  const cards = page.getByTestId('scenario')
  const field = (name) => page.getByRole('textbox', { name })
  await field('Scenario name').fill('My plan')
  await field('Starting amount').fill('0')
  await field('Monthly investment').fill('0')
  await expect(page.getByText('Enter a starting or monthly amount.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Fix errors to save' })).toBeDisabled()
  await field('Monthly investment').fill('10000')
  await field('Assumed annual return').fill('12')
  await field('Duration').fill('10')
  await expect(cards.first()).toContainText('₹23.2 L')
  await page.getByRole('button', { name: 'Save scenario' }).click()
  await page.reload()
  await expect(cards.first()).toContainText('My plan')
  await page.getByRole('button', { name: 'Duplicate' }).click()
  await expect(cards).toHaveCount(4)
  await expect(page.getByRole('button', { name: 'Add scenario' })).toBeDisabled()
  await page.getByRole('button', { name: 'Delete' }).click()
  await expect(cards).toHaveCount(3)
})

test('analyst answers from the data and declines tips', async ({ page }) => {
  await open(page, 'analyst')
  await expect(page.getByText(/Dining out rose by/)).toBeVisible()
  await page.getByRole('button', { name: 'Can I afford ₹50,000?' }).click()
  await expect(page.getByTestId('answer').first()).toContainText('₹4,90,000')
  await page.getByLabel('Your question').fill('Which stock should I buy?')
  await page.getByRole('button', { name: 'Ask', exact: true }).click()
  await expect(page.getByTestId('answer').first()).toContainText('can’t recommend')
})

test('backup restores, and a damaged file changes nothing', async ({ page }) => {
  await open(page, 'account')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download backup' }).click()
  const good = readFileSync(await (await download).path())
  await startEmpty(page)
  const file = (buffer) => page.getByLabel('Backup file').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer })
  await file(Buffer.from('{"app":"finpilot","data":{}}'))
  await expect(page.getByText(/no “transactions” list/)).toBeVisible()
  await file(good)
  await page.getByRole('button', { name: 'Replace my data' }).click()
  await expect(page.getByText('Backup restored')).toBeVisible()
  await open(page, 'net-worth')
  await expect(page.getByTestId('net-worth')).toHaveText('₹20,40,100')
})

test('empty state: every page works with no data', async ({ page }) => {
  await startEmpty(page)
  for (const name of PAGES) {
    await open(page, name)
    await expect(page.locator('main')).not.toContainText(/NaN|undefined|Infinity/)
  }
})

test('works when the browser blocks storage', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked') } }))
  await open(page, 'dashboard')
  await expect(page.getByText('₹20,40,100')).toBeVisible()
  await open(page, 'account')
  await expect(page.getByText(/only until you close the page/)).toBeVisible()
})

for (const width of [360, 768, 1024, 1440])
  test(`no page scrolls sideways at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    for (const name of PAGES) {
      await open(page, name)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), name).toBeLessThanOrEqual(0)
    }
    if (width < 1024) {
      await page.getByRole('button', { name: 'Open menu' }).click()
      await page.getByRole('dialog', { name: 'Menu' }).getByRole('link', { name: 'Portfolio' }).click()
      await expect(page.getByRole('heading', { level: 1, name: 'Portfolio' })).toBeVisible()
      await expect(page.getByRole('dialog', { name: 'Menu' })).toBeHidden()
    }
  })
