import { describe, expect, it } from 'vitest'
import { cashflow, groupTotals, monthlyRate, netWorth, portfolioSummary, project, realValue, sipForTarget, sipFutureValue, sum } from '../../src/lib/finance'

describe('money', () => {
  it('adds in whole paise', () => expect(sum([0.1, 0.2])).toBe(0.3))
  it('handles an empty list', () => expect(sum([])).toBe(0))
})

describe('SIP', () => {
  it('matches the published figure for ₹10,000 a month, 12%, 10 years', () => {
    expect(Math.round(sipFutureValue(10000, 12, 10))).toBe(2323391)
  })
  it('matches a hand calculation for two months', () => {
    // 1000 grows twice at 1%, the second 1000 once: 1020.10 + 1010
    expect(sipFutureValue(1000, 12, 2 / 12)).toBeCloseTo(2030.1, 6)
  })
  it('returns contributions only at 0%', () => expect(sipFutureValue(5000, 0, 3)).toBe(180000))
  it('handles negative returns', () => expect(sipFutureValue(5000, -6, 3)).toBeLessThan(180000))
  it('the closed form and month-by-month projection agree', () => {
    for (const convention of ['nominal', 'effective'])
      for (const [p, r, y] of [[500, 1, 1], [25000, 14.5, 30], [7777, -5, 12]])
        expect(project({ monthly: p, annualPct: r, years: y, convention }).at(-1).value).toBeCloseTo(sipFutureValue(p, r, y, convention), 2)
  })
  it('target SIP is the inverse', () => {
    const monthly = sipForTarget(1e7, 12, 15)
    expect(sipFutureValue(monthly, 12, 15)).toBeCloseTo(1e7, 3)
  })
  it('effective convention compounds twelve months to the annual rate', () => {
    expect(Math.pow(1 + monthlyRate(12, 'effective'), 12)).toBeCloseTo(1.12, 12)
  })
})

describe('projection', () => {
  it('grows a lump sum by exact CAGR in the effective convention', () => {
    expect(project({ lumpSum: 100000, annualPct: 12, years: 10, convention: 'effective' }).at(-1).value).toBeCloseTo(310584.82, 1)
  })
  it('steps up contributions once a year, from year two', () => {
    const p = project({ monthly: 1000, annualPct: 0, years: 3, stepUpPct: 10 })
    expect(p.map((x) => Math.round(x.invested))).toEqual([0, 12000, 25200, 39720])
  })
  it('applies a market fall at the end of its year', () => {
    const p = project({ lumpSum: 1000, annualPct: 0, years: 3, fallPct: 40, fallYear: 2 })
    expect(p.map((x) => x.value)).toEqual([1000, 1000, 600, 600])
    expect(p.at(-1).gain).toBe(-400)
  })
  it('deflates to today’s money', () => expect(realValue(106, 6, 1)).toBeCloseTo(100, 10))
})

describe('portfolio and net worth', () => {
  const holdings = [
    { id: 'a', quantity: 10, avgPrice: 100, currentPrice: 150 },
    { id: 'b', quantity: 5, avgPrice: 200, currentPrice: 100 },
  ]
  it('totals value, gain and weights', () => {
    const p = portfolioSummary(holdings)
    expect(p).toMatchObject({ invested: 2000, value: 2000, gain: 0, gainPct: 0 })
    expect(p.rows.map((r) => r.weight)).toEqual([75, 25])
  })
  it('does not divide by zero', () => {
    expect(portfolioSummary([])).toMatchObject({ value: 0, gainPct: null })
    expect(portfolioSummary([{ quantity: 1, avgPrice: 1, currentPrice: 0 }]).rows[0].weight).toBe(0)
  })
  it('adds the portfolio to assets and subtracts liabilities', () => {
    const items = [{ kind: 'asset', value: 1000 }, { kind: 'liability', value: 4000 }]
    expect(netWorth(items, 2000)).toMatchObject({ assets: 3000, liabilities: 4000, net: -1000 })
  })
})

describe('cash flow', () => {
  it('works out the savings rate', () => {
    expect(cashflow([{ type: 'income', amount: 1000 }, { type: 'expense', amount: 750 }])).toMatchObject({ savings: 250, savingsRate: 25 })
  })
  it('has no savings rate without income', () => expect(cashflow([{ type: 'expense', amount: 5 }]).savingsRate).toBeNull())
  it('groups by category, largest first', () => {
    const g = groupTotals([{ category: 'A', amount: 1 }, { category: 'B', amount: 3 }], 'category')
    expect(g).toEqual([{ name: 'B', value: 3, share: 75 }, { name: 'A', value: 1, share: 25 }])
  })
})
