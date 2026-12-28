import { addMonths, monthOf, monthRange, today } from '../lib/dates'
import { netWorth, portfolioSummary } from '../lib/finance'
import { newId } from '../lib/id'

/**
 * Demonstration data for a fictional salaried household in Bengaluru.
 * Holding prices are round, made-up numbers. They are not market quotes, and
 * every sample holding carries `sample: true` so the UI can say so.
 */
const HOLDINGS = [
  // name, symbol, type, asset class, quantity, average price, current price
  ['Reliance Industries', 'RELIANCE', 'stock', 'Equity', 30, 1240, 1400],
  ['HDFC Bank', 'HDFCBANK', 'stock', 'Equity', 60, 820, 950],
  ['Infosys', 'INFY', 'stock', 'Equity', 25, 1550, 1480],
  ['ITC', 'ITC', 'stock', 'Equity', 80, 410, 430],
  ['Parag Parikh Flexi Cap Fund', '', 'mf', 'Equity', 1850, 62, 84],
  ['UTI Nifty 50 Index Fund', '', 'mf', 'Equity', 900, 138, 168],
  ['HDFC Mid Cap Fund', '', 'mf', 'Equity', 620, 142, 190],
  ['ICICI Prudential Corporate Bond Fund', '', 'mf', 'Debt', 2800, 26, 29.5],
  ['Nippon India ETF Nifty 50 BeES', 'NIFTYBEES', 'etf', 'Equity', 240, 232, 280],
  ['Nippon India ETF Gold BeES', 'GOLDBEES', 'etf', 'Gold', 500, 58, 85],
]

const NET_WORTH_ITEMS = [
  ['asset', 'Savings account', 'Salary account', 240000],
  ['asset', 'Fixed deposit', 'Bank fixed deposit', 300000],
  ['asset', 'EPF', 'Employees’ Provident Fund', 485000],
  ['asset', 'PPF', 'Public Provident Fund', 210000],
  ['asset', 'Vehicle', 'Hatchback (resale value)', 420000],
  ['liability', 'Vehicle loan', 'Car loan', 360000, 9.2],
  ['liability', 'Credit card dues', 'Credit card balance carried over', 42000, 40],
]

/** Net worth in each of the last 11 months, as a fraction of today's. Includes a dip. */
const HISTORY = [0.74, 0.765, 0.79, 0.8, 0.785, 0.82, 0.85, 0.88, 0.905, 0.93, 0.965]

/** Repeatable variation, so the demo looks the same on every load of a given month. */
const vary = (base, spread, seed) => {
  const x = Math.sin(seed * 12.9898) * 43758.5453
  return Math.round((base + (x - Math.floor(x) - 0.5) * 2 * spread) / 10) * 10
}

function transactionsFor(month, index, isLastComplete) {
  const s = index * 31
  const e = (day, category, description, amount, method = 'UPI') => ({ day, type: 'expense', category, description, amount, method })
  const i = (day, category, description, amount) => ({ day, type: 'income', category, description, amount, method: 'Net banking' })
  const rows = [
    i(1, 'Salary', 'Monthly salary credit', 145000),
    e(2, 'Housing', 'Flat rent, Indiranagar', 34000, 'Net banking'),
    e(3, 'Groceries', 'BigBasket monthly order', vary(5200, 700, s + 1)),
    e(5, 'Loan EMI', 'Car loan EMI', 11800, 'Net banking'),
    e(6, 'Utilities', 'BESCOM electricity bill', vary(1900, 450, s + 2)),
    e(7, 'Utilities', 'Airtel broadband and mobile', 1650),
    e(8, 'Transport', 'Petrol', vary(2600, 300, s + 3), 'Credit card'),
    e(10, 'Dining out', 'Weekend dinner', vary(2100, 500, s + 4), 'Credit card'),
    e(11, 'Entertainment', 'Streaming subscriptions', 947, 'Credit card'),
    e(13, 'Groceries', 'Vegetables and dairy', vary(3400, 500, s + 5)),
    e(15, 'Family', 'Transfer to parents', 12000),
    e(17, 'Transport', 'Namma Metro and cabs', vary(1500, 350, s + 6)),
    e(19, 'Shopping', 'Clothes and household items', vary(4200, 1500, s + 7), 'Credit card'),
    e(21, 'Dining out', 'Swiggy and Zomato orders', vary(3200, 600, s + 8)),
    e(23, 'Health', 'Pharmacy and check-up', vary(1300, 500, s + 9)),
    e(26, 'Groceries', 'Kirana store', vary(2300, 400, s + 10)),
  ]
  if (index % 3 === 1) rows.push(i(18, 'Freelance', 'Design consulting invoice', vary(24000, 6000, s + 11)))
  if (index % 3 === 0) rows.push(i(28, 'Dividends', 'Share dividends', vary(1800, 400, s + 12)))
  if (index === 3) rows.push(e(12, 'Insurance', 'Term and health insurance premium', 28500, 'Net banking'))
  if (index === 6) rows.push(e(20, 'Travel', 'Train and hotel, Hampi', 19600, 'Credit card'))
  if (index === 8) rows.push(e(9, 'Education', 'Online certification course', 8999, 'Credit card'))
  // One visible story in the most recent full month: eating out jumped.
  if (isLastComplete) rows.push(e(24, 'Dining out', 'Birthday dinner for friends', 6400, 'Credit card'))
  return rows.map(({ day, ...r }) => ({ ...r, id: newId(), date: `${month}-${String(day).padStart(2, '0')}` }))
}

export function createSampleData(now = today()) {
  const current = monthOf(now)
  const months = monthRange(current, 12)
  const transactions = months
    .flatMap((m, idx) => transactionsFor(m, idx, m === addMonths(current, -1)))
    .filter((t) => t.date <= now)

  const holdings = HOLDINGS.map(([name, symbol, type, assetClass, quantity, avgPrice, currentPrice]) => ({
    id: newId(), name, symbol, type, assetClass, quantity, avgPrice, currentPrice, priceAsOf: now, sample: true,
  }))
  const netWorthItems = NET_WORTH_ITEMS.map(([kind, category, name, value, interestRate = null]) => ({
    id: newId(), kind, category, name, value, interestRate,
  }))

  const position = netWorth(netWorthItems, portfolioSummary(holdings).value)
  const snapshots = HISTORY.map((f, k) => {
    const liabilities = position.liabilities + (HISTORY.length - k) * 9500
    const net = Math.round((position.net * f) / 1000) * 1000
    return { id: newId(), month: addMonths(current, k - HISTORY.length), assets: net + liabilities, liabilities }
  })

  const base = { convention: 'nominal', inflationPct: 6, fallPct: 0, fallYear: 0 }
  const scenarios = [
    { ...base, id: newId(), name: 'Steady start', lumpSum: 100000, monthly: 15000, annualPct: 8, years: 15, stepUpPct: 0 },
    { ...base, id: newId(), name: 'Raise it yearly', lumpSum: 100000, monthly: 15000, annualPct: 8, years: 15, stepUpPct: 10 },
    { ...base, id: newId(), name: 'Late market fall', lumpSum: 100000, monthly: 15000, annualPct: 12, years: 15, stepUpPct: 0, fallPct: 35, fallYear: 14 },
  ]
  return { transactions, holdings, netWorthItems, snapshots, scenarios }
}

export const emptyData = () => ({ transactions: [], holdings: [], netWorthItems: [], snapshots: [], scenarios: [] })
