import { inr, inrShort } from '../lib/format'

/** Assets as one bar, with what is owed cut out of it. What remains is net worth. */
export function BalanceBar({ position }) {
  const { ownAssets, portfolio, liabilities, net } = position
  const scale = Math.max(position.assets, liabilities, 1)
  const parts = [
    { name: 'Savings and property', value: ownAssets, color: '#338ced' },
    { name: 'Portfolio', value: portfolio, color: '#00a888' },
  ].filter((p) => p.value > 0)
  return (
    <div>
      <div role="img" aria-label={`Assets ${inr(position.assets)}, liabilities ${inr(liabilities)}, net worth ${inr(net)}`} className="space-y-1.5">
        <div className="flex h-4 gap-0.5">{parts.map((p) => <span key={p.name} className="rounded-[3px]" style={{ width: `${(p.value / scale) * 100}%`, background: p.color }} />)}</div>
        <div className="flex h-4 justify-end" style={{ width: `${(Math.max(position.assets, liabilities) / scale) * 100}%` }}>
          <span className="rounded-[3px] bg-[#e76624]" style={{ width: `${(liabilities / scale) * 100}%` }} />
        </div>
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-[15px] text-soft">
        {[...parts, { name: 'Owed', value: liabilities, color: '#e76624' }].map((p) => (
          <li key={p.name} className="flex items-center gap-2"><span className="size-2.5 rounded-[3px]" style={{ background: p.color }} />{p.name}<span className="text-ink">{inrShort(p.value)}</span></li>
        ))}
      </ul>
    </div>
  )
}
