/**
 * Pure financial calculations. No UI, no storage, no dates read from the clock.
 * Every formula here is covered by tests/unit/finance.test.js.
 */

/** Sum rupee amounts in whole paise so that 0.1 + 0.2 stays 0.3. */
export function sum(values) {
  return values.reduce((total, v) => total + Math.round(Number(v) * 100), 0) / 100
}

export const roundPaise = (v) => Math.round(v * 100) / 100

/**
 * Monthly growth rate for an annual percentage.
 *  - 'nominal':   r / 12. The convention used by most Indian SIP calculators.
 *  - 'effective': (1 + r)^(1/12) - 1. Twelve months compound to exactly r (CAGR).
 */
export function monthlyRate(annualPct, convention = 'nominal') {
  const r = annualPct / 100
  return convention === 'effective' ? Math.pow(1 + r, 1 / 12) - 1 : r / 12
}

/**
 * Closed-form SIP future value, contributions at the start of each month:
 *   FV = P * ((1 + i)^n - 1) / i * (1 + i)
 */
export function sipFutureValue(monthly, annualPct, years, convention = 'nominal') {
  const n = Math.round(years * 12)
  const i = monthlyRate(annualPct, convention)
  if (Math.abs(i) < 1e-12) return monthly * n
  return ((monthly * (Math.pow(1 + i, n) - 1)) / i) * (1 + i)
}

/** Monthly SIP needed to reach a target: the inverse of sipFutureValue. */
export function sipForTarget(target, annualPct, years, convention = 'nominal') {
  const perRupee = sipFutureValue(1, annualPct, years, convention)
  return perRupee > 0 ? target / perRupee : 0
}

/**
 * Month-by-month projection. Supports a starting lump sum, a yearly step-up in
 * the monthly amount, and one market fall at the end of a chosen year.
 * Returns yearly points including year 0.
 */
export function project({
  lumpSum = 0,
  monthly = 0,
  annualPct = 0,
  years,
  stepUpPct = 0,
  fallPct = 0,
  fallYear = 0,
  convention = 'nominal',
}) {
  const i = monthlyRate(annualPct, convention)
  let value = lumpSum
  let invested = lumpSum
  let instalment = monthly
  const points = [{ year: 0, invested, value, gain: 0 }]
  for (let year = 1; year <= years; year++) {
    for (let m = 0; m < 12; m++) {
      value = (value + instalment) * (1 + i)
      invested += instalment
    }
    if (fallPct > 0 && fallYear === year) value *= 1 - fallPct / 100
    points.push({ year, invested, value, gain: value - invested })
    instalment *= 1 + stepUpPct / 100
  }
  return points
}

/** What a future amount buys in today's money. */
export function realValue(future, inflationPct, years) {
  return future / Math.pow(1 + inflationPct / 100, years)
}

export function holdingMetrics(h) {
  const invested = roundPaise(h.quantity * h.avgPrice)
  const value = roundPaise(h.quantity * h.currentPrice)
  const gain = roundPaise(value - invested)
  return { invested, value, gain, gainPct: invested > 0 ? (gain / invested) * 100 : null }
}

export function portfolioSummary(holdings) {
  const rows = holdings.map((h) => ({ ...h, ...holdingMetrics(h) }))
  const invested = sum(rows.map((r) => r.invested))
  const value = sum(rows.map((r) => r.value))
  const gain = roundPaise(value - invested)
  return {
    rows: rows.map((r) => ({ ...r, weight: value > 0 ? (r.value / value) * 100 : 0 })),
    invested,
    value,
    gain,
    gainPct: invested > 0 ? (gain / invested) * 100 : null,
  }
}

/** Group rows by a key and total their value, largest first, with share of the whole. */
export function groupTotals(rows, key, amount = 'amount') {
  const groups = new Map()
  for (const row of rows) groups.set(row[key], [...(groups.get(row[key]) ?? []), row[amount]])
  const out = [...groups].map(([name, values]) => ({ name, value: sum(values) }))
  const total = sum(out.map((g) => g.value))
  return out
    .map((g) => ({ ...g, share: total > 0 ? (g.value / total) * 100 : 0 }))
    .sort((a, b) => b.value - a.value)
}

/** Net worth = recorded assets + live portfolio value - liabilities. */
export function netWorth(items, portfolioValue = 0) {
  const own = sum(items.filter((i) => i.kind === 'asset').map((i) => i.value))
  const liabilities = sum(items.filter((i) => i.kind === 'liability').map((i) => i.value))
  const assets = sum([own, portfolioValue])
  return { assets, ownAssets: own, portfolio: portfolioValue, liabilities, net: sum([assets, -liabilities]) }
}

/** Income, expenses, savings and savings rate. Rate is null when there is no income. */
export function cashflow(transactions) {
  const income = sum(transactions.filter((t) => t.type === 'income').map((t) => t.amount))
  const expenses = sum(transactions.filter((t) => t.type === 'expense').map((t) => t.amount))
  const savings = roundPaise(income - expenses)
  return { income, expenses, savings, savingsRate: income > 0 ? (savings / income) * 100 : null }
}
