import { isValidDate, today } from './dates'
import { categoriesFor, ASSET_CATEGORIES, LIABILITY_CATEGORIES, HOLDING_TYPES, ASSET_CLASSES } from './constants'

export const MAX_AMOUNT = 1e11

/** Accepts '1,25,000', '₹ 500.50' and numbers. Anything else is NaN. */
export function parseNumber(input) {
  if (typeof input === 'number') return input
  const text = String(input ?? '').replace(/[₹,\s]/g, '')
  return /^-?(\d+\.?\d*|\.\d+)$/.test(text) ? Number(text) : NaN
}

/** Returns an error message, or null when the value is fine. */
export function checkNumber(input, { label = 'Amount', min = 0, max = MAX_AMOUNT, exclusiveMin = false, integer = false, decimals } = {}) {
  if (String(input ?? '').trim() === '') return `Enter ${article(label)}.`
  const v = parseNumber(input)
  if (!Number.isFinite(v)) return `${label} must be a number.`
  if (integer && !Number.isInteger(v)) return `${label} must be a whole number.`
  if (exclusiveMin ? v <= min : v < min) return `${label} must be ${exclusiveMin ? 'more than' : 'at least'} ${min.toLocaleString('en-IN')}.`
  if (v > max) return `${label} must be at most ${max.toLocaleString('en-IN')}.`
  if (decimals != null && Math.abs(v * 10 ** decimals - Math.round(v * 10 ** decimals)) > 1e-4)
    return `${label} can have at most ${decimals} decimal places.`
  return null
}
const article = (label) => `${/^[aeiou]/i.test(label) ? 'an' : 'a'} ${label.charAt(0).toLowerCase()}${label.slice(1)}`

const checkText = (v, label, max = 80) =>
  !String(v ?? '').trim() ? `Enter ${article(label)}.` : String(v).trim().length > max ? `${label} must be ${max} characters or fewer.` : null
const checkDate = (v, now) => (!isValidDate(v) ? 'Enter a valid date.' : v > now ? 'The date cannot be in the future.' : v < '1970-01-01' ? 'Enter a date after 1970.' : null)
const compact = (errors) => Object.fromEntries(Object.entries(errors).filter(([, e]) => e))

export const validateTransaction = (t, now = today()) =>
  compact({
    type: ['income', 'expense'].includes(t.type) ? null : 'Choose income or expense.',
    amount: checkNumber(t.amount, { exclusiveMin: true, decimals: 2 }),
    description: checkText(t.description, 'Description'),
    category: categoriesFor(t.type).includes(t.category) ? null : 'Choose a category.',
    date: checkDate(t.date, now),
  })

export const validateHolding = (h, now = today()) =>
  compact({
    name: checkText(h.name, 'Name'),
    type: HOLDING_TYPES.some((t) => t.id === h.type) ? null : 'Choose a type.',
    assetClass: ASSET_CLASSES.includes(h.assetClass) ? null : 'Choose an asset class.',
    quantity: checkNumber(h.quantity, { label: 'Quantity', exclusiveMin: true, max: 1e9, decimals: 4 }),
    avgPrice: checkNumber(h.avgPrice, { label: 'Average price', exclusiveMin: true, max: 1e8, decimals: 4 }),
    currentPrice: checkNumber(h.currentPrice, { label: 'Current price', max: 1e8, decimals: 4 }),
    priceAsOf: checkDate(h.priceAsOf, now),
  })

export const validateNetWorthItem = (i) =>
  compact({
    name: checkText(i.name, 'Name'),
    category: (i.kind === 'liability' ? LIABILITY_CATEGORIES : ASSET_CATEGORIES).includes(i.category) ? null : 'Choose a category.',
    value: checkNumber(i.value, { label: i.kind === 'liability' ? 'Outstanding amount' : 'Value', decimals: 2 }),
    interestRate:
      i.kind === 'liability' && String(i.interestRate ?? '').trim() !== ''
        ? checkNumber(i.interestRate, { label: 'Interest rate', max: 100 })
        : null,
  })

export const validateCredentials = ({ email, password }, signingUp = false) =>
  compact({
    email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email?.trim() ?? '') ? null : 'Enter a valid email address.',
    password: !password ? 'Enter a password.' : signingUp && password.length < 8 ? 'Use at least 8 characters.' : null,
  })
