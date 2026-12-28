/** Limits and slider ranges shared by the SIP calculator and the simulator. */
export const FIELDS = {
  monthly: { label: 'Monthly investment', max: 1e7, slider: [0, 200000], step: 500 },
  target: { label: 'Target amount', min: 1000, max: 1e10, slider: [100000, 50000000], step: 100000 },
  lumpSum: { label: 'Starting amount', max: 1e9, slider: [0, 5000000], step: 10000 },
  annualPct: { label: 'Assumed annual return', min: -20, max: 30, slider: [-10, 25], step: 0.5 },
  years: { label: 'Duration', min: 1, max: 40, integer: true, slider: [1, 40], step: 1 },
  inflationPct: { label: 'Assumed inflation', max: 15, slider: [0, 12], step: 0.5 },
  stepUpPct: { label: 'Yearly increase in monthly amount', max: 50, slider: [0, 25], step: 1 },
  fallPct: { label: 'One-time market fall', max: 90, slider: [0, 60], step: 5 },
  fallYear: { label: 'Fall happens at the end of year', max: 40, integer: true, slider: [0, 40], step: 1 },
}
export const pick = (...keys) => Object.fromEntries(keys.map((k) => [k, FIELDS[k]]))

export const CONVENTIONS = [
  { id: 'nominal', label: 'Annual rate ÷ 12 (most common)' },
  { id: 'effective', label: 'Effective annual rate (CAGR)' },
]
