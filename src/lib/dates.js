/** Dates are plain 'YYYY-MM-DD' strings in the user's own time zone. */
const pad = (n) => String(n).padStart(2, '0')

export const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const today = () => toISO(new Date())
export const monthOf = (iso) => iso.slice(0, 7)

export function addMonths(month, delta) {
  const [y, m] = month.split('-').map(Number)
  const d = new Date(y, m - 1 + delta, 1)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
}

/** The `count` months ending with `last`, oldest first. */
export const monthRange = (last, count) =>
  Array.from({ length: count }, (_, i) => addMonths(last, i - count + 1))

export function isValidDate(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso ?? '')) return false
  const [y, m, d] = iso.split('-').map(Number)
  return toISO(new Date(y, m - 1, d)) === iso
}

const local = (iso) => {
  const [y, m, d = 1] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}
export const formatDate = (iso) =>
  local(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
export const formatMonth = (month, style = 'short') =>
  local(month).toLocaleDateString('en-IN', style === 'long' ? { month: 'long', year: 'numeric' } : { month: 'short', year: '2-digit' })

export const PERIODS = [
  { id: 'this', label: 'This month' },
  { id: 'last', label: 'Last month' },
  { id: '3m', label: 'Last 3 months' },
  { id: '6m', label: 'Last 6 months' },
  { id: '12m', label: 'Last 12 months' },
]

export function periodMonths(id, now = today()) {
  const current = monthOf(now)
  if (id === 'last') return [addMonths(current, -1)]
  return monthRange(current, { this: 1, '3m': 3, '6m': 6, '12m': 12 }[id] ?? 1)
}

export const inMonths = (rows, months) => {
  const set = new Set(months)
  return rows.filter((r) => set.has(monthOf(r.date)))
}
