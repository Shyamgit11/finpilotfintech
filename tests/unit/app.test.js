import { describe, expect, it } from 'vitest'
import { inr, inrShort, inrTick, signedInr } from '../../src/lib/format'
import { addMonths, isValidDate, periodMonths } from '../../src/lib/dates'
import { checkNumber, parseNumber, validateHolding, validateNetWorthItem, validateTransaction } from '../../src/lib/validation'
import { toCsv } from '../../src/lib/csv'
import { createSampleData, emptyData } from '../../src/data/sampleData'
import { amountIn, answerQuestion, buildFacts, factsForModel, generateInsights, SUGGESTED_QUESTIONS } from '../../src/lib/analyst'
import { createLocalRepository, createSupabaseRepository, fromRow, toRow } from '../../src/services/repositories'
import { makeBackup, readBackup } from '../../src/lib/backup'

const NOW = '2026-12-28'

describe('format', () => {
  it('uses Indian grouping', () => expect(inr(1234567)).toBe('₹12,34,567'))
  it('uses lakh and crore, promoting at the edge', () => {
    expect([99999, 250000, 1240000, 9999999, 12500000, -250000].map(inrShort)).toEqual(['₹99,999', '₹2.50 L', '₹12.4 L', '₹1.00 Cr', '₹1.25 Cr', '−₹2.50 L'])
  })
  it('never shows minus zero', () => { expect(inr(-0.2)).toBe('₹0'); expect(signedInr(500)).toBe('+₹500') })
  it('shortens ticks', () => expect([0, 50000, 200000, 15000000].map(inrTick)).toEqual(['0', '50K', '2L', '1.5Cr']))
})

describe('dates', () => {
  it('crosses year ends', () => { expect(addMonths('2026-01', -1)).toBe('2025-12'); expect(periodMonths('3m', '2026-01-15')).toEqual(['2025-11', '2025-12', '2026-01']) })
  it('rejects impossible dates', () => { expect(isValidDate('2026-02-30')).toBe(false); expect(isValidDate('2028-02-29')).toBe(true) })
})

describe('validation', () => {
  it('reads Indian number formats and rejects the rest', () => {
    expect(parseNumber('₹ 1,25,000.50')).toBe(125000.5)
    for (const bad of ['', 'abc', '1e5', '12abc', '--1']) expect(parseNumber(bad)).toBeNaN()
  })
  const good = { type: 'expense', amount: '100', description: 'Tea', category: 'Dining out', date: NOW }
  it('accepts a good transaction', () => expect(validateTransaction(good, NOW)).toEqual({}))
  it('names each problem', () => {
    expect(Object.keys(validateTransaction({ ...good, amount: '0', description: ' ', category: 'Salary', date: '2026-12-29' }, NOW)).sort()).toEqual(['amount', 'category', 'date', 'description'])
    expect(checkNumber('1.234', { decimals: 2 })).toMatch(/2 decimal/)
  })
  it('checks holdings and net worth items', () => {
    expect(validateHolding({ name: 'X', type: 'mf', assetClass: 'Debt', quantity: 1.2345, avgPrice: 10, currentPrice: 0, priceAsOf: NOW }, NOW)).toEqual({})
    expect(validateNetWorthItem({ kind: 'liability', name: 'Card', category: 'Credit card dues', value: 1, interestRate: '140' })).toHaveProperty('interestRate')
  })
})

describe('CSV', () => {
  it('escapes quotes and spreadsheet formulas but not negative numbers', () => {
    expect(toCsv([{ a: '=1+1', b: 'x,"y"', c: -5 }], [{ key: 'a', label: 'A' }, { key: 'b', label: 'B' }, { key: 'c', label: 'C' }])).toBe(`A,B,C\r\n'=1+1,"x,""y""",-5`)
  })
})

describe('sample data', () => {
  it('is valid on any day, with nothing in the future', () => {
    for (const now of [NOW, '2027-01-01', '2028-02-29']) {
      const d = createSampleData(now)
      for (const t of d.transactions) expect(validateTransaction(t, now)).toEqual({})
      for (const h of d.holdings) { expect(validateHolding(h, now)).toEqual({}); expect(h.sample).toBe(true) }
      for (const i of d.netWorthItems) expect(validateNetWorthItem(i)).toEqual({})
      expect(d.snapshots.at(-1).month).toBe(addMonths(now.slice(0, 7), -1))
    }
  })
})

describe('analyst', () => {
  const facts = buildFacts(createSampleData(NOW), NOW)
  it('analyses the last complete month, not the current part month', () => { expect(facts.month).toBe('2026-11'); expect(facts.comparisonMonths).toBe(3) })
  it('covers all three areas and spots the planted rise', () => {
    const list = generateInsights(facts)
    expect(new Set(list.map((i) => i.area))).toEqual(new Set(['spending', 'portfolio', 'savings']))
    expect(list.some((i) => /Dining out rose/.test(i.title))).toBe(true)
    expect(list.some((i) => /costs 40%/.test(i.title))).toBe(true)
    expect(JSON.stringify(list)).not.toMatch(/NaN|undefined|Infinity/)
  })
  it('answers every suggested question from the data', () => {
    for (const q of SUGGESTED_QUESTIONS) expect(answerQuestion(q, facts)).toMatch(/₹|%/)
  })
  it('reads amounts, declines tips, and admits what it cannot do', () => {
    expect(amountIn('can i afford 1.5 lakh')).toBe(150000)
    expect(amountIn('a 2 crore flat')).toBe(2e7)
    expect(amountIn('₹50,000?')).toBe(50000)
    expect(answerQuestion('Which stock should I buy?', facts)).toMatch(/can’t recommend/)
    expect(answerQuestion('What is the weather?', facts)).toMatch(/can’t answer/)
  })
  it('survives no data', () => {
    const empty = buildFacts(emptyData(), NOW)
    expect(generateInsights(empty)).toEqual([])
    for (const q of SUGGESTED_QUESTIONS) expect(answerQuestion(q, empty)).not.toMatch(/NaN|undefined|Infinity/)
  })
  it('sends no names or descriptions to the model', () => {
    const text = JSON.stringify(factsForModel(facts))
    expect(text).not.toMatch(/Reliance|Salary account|Birthday|Car loan/)
  })
})

describe('demo storage', () => {
  const memory = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) } }
  it('persists adds, edits and deletes', async () => {
    const storage = memory()
    const repo = createLocalRepository(storage)
    await repo.load()
    await repo.replaceAll(emptyData())
    await repo.save('transactions', { id: '1', amount: 5 })
    await repo.save('transactions', { id: '1', amount: 9 })
    expect((await createLocalRepository(storage).load()).transactions).toEqual([{ id: '1', amount: 9 }])
    await repo.remove('transactions', '1')
    expect((await createLocalRepository(storage).load()).transactions).toEqual([])
  })
  it('replaces unreadable data with the sample, and reports a full disk', async () => {
    const storage = memory()
    storage.setItem('finpilot:v1', '{broken')
    const repo = createLocalRepository(storage)
    expect((await repo.load()).holdings.length).toBe(10)
    storage.setItem = () => { throw new Error('quota') }
    await expect(repo.remove('holdings', 'x')).rejects.toThrow(/not saved/)
  })
})

describe('Supabase mapping', () => {
  it('converts names both ways and hides ownership columns', () => {
    const h = createSampleData(NOW).holdings[0]
    expect(toRow(h)).toHaveProperty('price_as_of')
    expect(fromRow({ ...toRow(h), user_id: 'u', created_at: 't' })).toEqual(h)
  })
  it('explains missing tables', async () => {
    const query = { select: () => query, order: () => query, range: async () => ({ error: { code: 'PGRST205' } }) }
    await expect(createSupabaseRepository({ from: () => query }).load()).rejects.toThrow(/schema.sql/)
  })
})

describe('backup', () => {
  it('round-trips and rejects damaged files', () => {
    const d = createSampleData('2026-12-01')
    const back = readBackup(makeBackup(d))
    expect(back.holdings.map((h) => h.name)).toEqual(d.holdings.map((h) => h.name))
    expect(() => readBackup('nope')).toThrow(/JSON/)
    expect(() => readBackup('{"app":"other"}')).toThrow(/not a FinPilot/)
    d.transactions[0].amount = '5'
    expect(() => readBackup(makeBackup(d))).toThrow(/Row 1 of “transactions”/)
  })
})
