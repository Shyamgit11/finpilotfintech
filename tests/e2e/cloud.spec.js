// Signed-in mode against an in-memory stand-in for Supabase's HTTP API.
import { expect, test } from '@playwright/test'

const USER = { id: '00000000-0000-4000-8000-00000000000a', aud: 'authenticated', role: 'authenticated', email: 'test@example.com' }
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
const exp = Math.floor(Date.now() / 1000) + 3600
const SESSION = { access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: USER.id, exp, role: 'authenticated' })}.c2ln`, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: 'r', user: USER }

async function fakeSupabase(page) {
  const db = { transactions: [], holdings: [], net_worth_items: [], net_worth_snapshots: [], scenarios: [] }
  const state = { db, failWrites: false, modelDown: false, sent: null }
  await page.route('http://supabase.test/**', async (route) => {
    const req = route.request()
    const url = new URL(req.url())
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }
    const json = (status, body) => route.fulfill({ status, headers: { ...cors, 'content-type': 'application/json' }, body: body == null ? '' : JSON.stringify(body) })
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 200, headers: cors })
    if (url.pathname === '/auth/v1/token') {
      return req.postDataJSON().password === 'correct-password' ? json(200, SESSION) : json(400, { code: 'invalid_credentials', msg: 'Invalid login credentials' })
    }
    if (url.pathname === '/auth/v1/user') return json(200, USER)
    if (url.pathname === '/auth/v1/logout') return json(204)
    if (url.pathname === '/functions/v1/analyst') {
      state.sent = req.postDataJSON()
      return state.modelDown ? json(502, { error: 'down' }) : json(200, { answer: 'Answer from the model.' })
    }
    if (url.pathname === '/rest/v1/rpc/replace_my_data') { Object.assign(db, req.postDataJSON().payload); return json(204) }
    const table = url.pathname.replace('/rest/v1/', '')
    if (req.method() === 'GET') {
      const from = Number(url.searchParams.get('offset') ?? 0)
      return json(200, db[table].slice(from, from + Number(url.searchParams.get('limit') ?? 1000)))
    }
    if (state.failWrites) return json(403, { code: '42501', message: 'new row violates row-level security policy' })
    if (req.method() === 'POST') {
      const row = req.postDataJSON()
      db[table] = [...db[table].filter((r) => r.id !== row.id), row]
      return json(201)
    }
    if (req.method() === 'DELETE') { db[table] = db[table].filter((r) => `eq.${r.id}` !== url.searchParams.get('id')); return json(204) }
  })
  return state
}
const signIn = async (page, password = 'correct-password') => {
  await page.goto('/')
  await page.getByLabel('Email').fill('test@example.com')
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()
}

test('signs in, stores rows in Supabase, reads them back and signs out', async ({ page }) => {
  const api = await fakeSupabase(page)
  await signIn(page, 'wrong')
  await expect(page.getByRole('alert')).toHaveText(/do not match an account/)
  await signIn(page)
  await expect(page.getByText('test@example.com').first()).toBeVisible()
  await page.goto('/#net-worth')
  await page.getByRole('button', { name: 'Add asset' }).click()
  await page.getByRole('dialog').getByLabel('Name').fill('Bank')
  await page.getByRole('dialog').getByLabel('Current value').fill('5000')
  await page.getByRole('dialog').getByRole('button', { name: 'Add asset' }).click()
  await expect(page.getByTestId('net-worth')).toHaveText('₹5,000')
  expect(api.db.net_worth_items).toMatchObject([{ kind: 'asset', name: 'Bank', value: 5000, interest_rate: null }])
  await page.reload()
  await expect(page.getByTestId('net-worth')).toHaveText('₹5,000')

  api.failWrites = true
  await page.getByRole('button', { name: 'Delete Bank' }).click()
  await expect(page.getByRole('alert')).toContainText('do not have permission')
  await expect(page.getByTestId('net-worth')).toHaveText('₹5,000')

  await page.goto('/#account')
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible()
})

test('reads more than one page of rows', async ({ page }) => {
  const api = await fakeSupabase(page)
  api.db.transactions = Array.from({ length: 2300 }, (_, i) => ({ id: `t${i}`, user_id: USER.id, date: '2026-01-01', type: 'expense', category: 'Other', description: `Row ${i}`, amount: 1, method: 'UPI' }))
  await signIn(page)
  await expect(page.getByText('test@example.com').first()).toBeVisible()
  await page.goto('/#expenses')
  await page.getByLabel('Period').selectOption('all')
  await expect(page.getByRole('heading', { name: '2300 transactions' })).toBeVisible()
})

test('asks the model with totals only, and falls back to the rules', async ({ page }) => {
  const api = await fakeSupabase(page)
  await signIn(page)
  await expect(page.getByText('test@example.com').first()).toBeVisible()
  await page.goto('/#account')
  await page.getByRole('button', { name: 'Load sample data' }).click()
  await page.getByRole('button', { name: 'Replace my data' }).click()
  await expect(page.getByText('Sample data loaded')).toBeVisible()
  await page.goto('/#analyst')
  await page.getByRole('button', { name: 'Which debt costs the most?' }).click()
  await expect(page.getByTestId('answer').first()).toContainText('Answer from the model.')
  expect(JSON.stringify(api.sent)).not.toMatch(/Reliance|Birthday|test@example/)
  api.modelDown = true
  await page.getByRole('button', { name: 'Which debt costs the most?' }).click()
  await expect(page.getByTestId('answer').first()).toContainText('Credit card balance')
  await expect(page.getByTestId('answer').first()).toContainText('could not be reached')
})

test('the demo is available without an account', async ({ page }) => {
  await fakeSupabase(page)
  await page.goto('/')
  await page.getByRole('button', { name: 'Explore the demo' }).click()
  await expect(page.getByText('₹20,40,100')).toBeVisible()
})
