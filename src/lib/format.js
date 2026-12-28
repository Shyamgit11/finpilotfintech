const whole = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })
const paise = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2, maximumFractionDigits: 2 })
const plain = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 4 })

const minus = (s) => s.replace('-', '−')
const clean = (v) => (Object.is(v, -0) || Math.abs(v) < 0.005 ? 0 : v)

export const inr = (v) => minus(whole.format(clean(Math.round(v))))
/** Shows paise only when there are some. */
export const inrExact = (v) => minus((Number.isInteger(v) ? whole : paise).format(clean(v)))
export const num = (v) => minus(plain.format(v))

/** Indian short scale: ₹85,000 / ₹12.4 L / ₹1.25 Cr. */
export function inrShort(v) {
  const abs = Math.abs(v)
  const sign = v < 0 ? '−' : ''
  // Promote at the rounding edge so 99.96 L reads as 1.00 Cr, never 100.0 L.
  if (abs >= 99.95e5) return `${sign}₹${group(abs / 1e7, 2)} Cr`
  if (abs >= 99999.5) return `${sign}₹${group(abs / 1e5, abs < 1e6 ? 2 : 1)} L`
  return inr(v)
}
const group = (v, digits) =>
  v.toLocaleString('en-IN', { minimumFractionDigits: digits, maximumFractionDigits: digits })

/** Axis ticks: 0, 50K, 2L, 1.5Cr. */
export function inrTick(v) {
  const abs = Math.abs(v)
  const trim = (n) => String(Number(n.toFixed(abs >= 1e7 ? 2 : 1)))
  const sign = v < 0 ? '−' : ''
  if (abs >= 1e7) return `${sign}${trim(abs / 1e7)}Cr`
  if (abs >= 1e5) return `${sign}${trim(abs / 1e5)}L`
  if (abs >= 1e3) return `${sign}${trim(abs / 1e3)}K`
  return `${sign}${Math.round(abs)}`
}

export const pct = (v, digits = 1) => (v == null ? 'n/a' : `${minus(clean(v).toFixed(digits))}%`)
export const signedPct = (v, digits = 1) => (v == null ? 'n/a' : `${v > 0 ? '+' : ''}${pct(v, digits)}`)
export const signedInr = (v) => `${v > 0 ? '+' : ''}${inr(v)}`
