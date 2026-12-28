import { TABLES } from '../services/repositories'
import { ASSET_CLASSES } from './constants'
import { newId } from './id'
import { validateHolding, validateNetWorthItem, validateTransaction } from './validation'

export const makeBackup = (data) => JSON.stringify({ app: 'finpilot', version: 1, exportedAt: new Date().toISOString(), data }, null, 2)

const isNum = (v, min = 0, max = 1e12) => typeof v === 'number' && v >= min && v <= max
const isText = (v, max) => typeof v === 'string' && v.trim().length > 0 && v.length <= max
const numbers = (r, keys) => keys.every((k) => typeof r[k] === 'number')

const CHECKS = {
  transactions: {
    fields: ['date', 'type', 'category', 'description', 'amount', 'method'],
    ok: (r) => numbers(r, ['amount']) && !Object.keys(validateTransaction(r)).length,
  },
  holdings: {
    fields: ['name', 'symbol', 'type', 'assetClass', 'quantity', 'avgPrice', 'currentPrice', 'priceAsOf', 'sample'],
    ok: (r) => numbers(r, ['quantity', 'avgPrice', 'currentPrice']) && ASSET_CLASSES.includes(r.assetClass) && !Object.keys(validateHolding(r)).length,
  },
  netWorthItems: {
    fields: ['kind', 'category', 'name', 'value', 'interestRate'],
    ok: (r) =>
      ['asset', 'liability'].includes(r.kind) && numbers(r, ['value']) &&
      (r.interestRate == null || isNum(r.interestRate, 0, 100)) && !Object.keys(validateNetWorthItem(r)).length,
  },
  snapshots: {
    fields: ['month', 'assets', 'liabilities'],
    ok: (r) => /^\d{4}-(0[1-9]|1[0-2])$/.test(r.month ?? '') && isNum(r.assets) && isNum(r.liabilities),
  },
  scenarios: {
    fields: ['name', 'lumpSum', 'monthly', 'annualPct', 'years', 'stepUpPct', 'inflationPct', 'fallPct', 'fallYear', 'convention'],
    ok: (r) =>
      isText(r.name, 40) && isNum(r.lumpSum, 0, 1e9) && isNum(r.monthly, 0, 1e7) && isNum(r.annualPct, -20, 30) &&
      Number.isInteger(r.years) && isNum(r.years, 1, 40) && isNum(r.stepUpPct, 0, 50) && isNum(r.inflationPct, 0, 15) &&
      isNum(r.fallPct, 0, 90) && Number.isInteger(r.fallYear) && isNum(r.fallYear, 0, 40) && ['nominal', 'effective'].includes(r.convention),
  },
}

/** Checks every row before anything is replaced. Throws with the first problem found. */
export function readBackup(text) {
  let parsed
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new Error('This file is not valid JSON.')
  }
  if (parsed?.app !== 'finpilot' || !parsed.data) throw new Error('This is not a FinPilot backup.')
  const out = {}
  for (const name of Object.keys(TABLES)) {
    const rows = parsed.data[name]
    if (!Array.isArray(rows)) throw new Error(`The backup has no “${name}” list.`)
    out[name] = rows.map((row, i) => {
      const picked = Object.fromEntries(CHECKS[name].fields.map((f) => [f, row?.[f] ?? DEFAULTS[f] ?? null]))
      if (!CHECKS[name].ok(picked)) throw new Error(`Row ${i + 1} of “${name}” is not valid, so nothing was restored.`)
      return { ...picked, id: newId() }
    })
  }
  if (new Set(out.snapshots.map((s) => s.month)).size !== out.snapshots.length) throw new Error('The backup has two snapshots for one month.')
  return out
}
const DEFAULTS = { method: 'UPI', symbol: '', sample: false }
