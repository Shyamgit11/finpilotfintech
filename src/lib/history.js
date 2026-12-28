import { formatMonth, monthOf, today } from './dates'
import { sum } from './finance'

/** Recorded month-end snapshots, followed by today's live figure. */
export function netWorthHistory(snapshots, position, now = today()) {
  const current = monthOf(now)
  const past = snapshots
    .filter((s) => s.month < current)
    .sort((a, b) => a.month.localeCompare(b.month))
    .map((s) => ({ label: formatMonth(s.month), net: sum([s.assets, -s.liabilities]), assets: s.assets, liabilities: s.liabilities }))
  return [...past, { label: 'Today', net: position.net, assets: position.assets, liabilities: position.liabilities }]
}
