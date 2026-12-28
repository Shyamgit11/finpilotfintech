import { useState } from 'react'
import { ChartNoAxesCombined, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react'
import { useData } from '../context/DataContext'
import { SampleNotice } from '../components/SampleNotice'
import { HoldingForm } from '../components/forms/HoldingForm'
import { PriceForm } from '../components/forms/PriceForm'
import { Button, EmptyState, Figure, IconButton, PageHeader, Panel, Segmented } from '../components/ui'
import { AllocationDonut, BarList, GainBars } from '../components/charts'
import { groupTotals } from '../lib/finance'
import { ASSET_CLASSES, HOLDING_TYPES, holdingType, SERIES } from '../lib/constants'
import { formatDate } from '../lib/dates'
import { inr, inrExact, inrShort, num, pct, signedInr, signedPct } from '../lib/format'

// Colour belongs to the type or class, so it never changes when the mix does.
const VIEWS = {
  type: { options: HOLDING_TYPES.map((t) => t.id), name: (id) => holdingType(id).plural, key: 'type' },
  class: { options: ASSET_CLASSES, name: (id) => id, key: 'assetClass' },
}
const tone = (v) => (v > 0 ? 'good' : v < 0 ? 'bad' : undefined)

export default function Portfolio() {
  const { data, portfolio, remove } = useData()
  const [view, setView] = useState('type')
  const [show, setShow] = useState('all')
  const [editing, setEditing] = useState(null)
  const [pricing, setPricing] = useState(false)
  const { options, name, key } = VIEWS[view]
  const groups = groupTotals(portfolio.rows, key, 'value').filter((g) => g.value > 0).map((g) => ({ ...g, name: name(g.name), color: SERIES[options.indexOf(g.name)] }))
  const byWeight = [...portfolio.rows].sort((a, b) => b.value - a.value)
  const rows = byWeight.filter((r) => show === 'all' || r.type === show)

  return (
    <>
      <PageHeader title="Portfolio" actions={<>
        <Button variant="secondary" icon={RefreshCw} disabled={!data.holdings.length} onClick={() => setPricing(true)}>Update prices</Button>
        <Button icon={Plus} onClick={() => setEditing({})}>Add holding</Button>
      </>}>
        Stocks, mutual funds and ETFs, valued at the prices you enter. Nothing here is a live quote.
      </PageHeader>
      <SampleNotice />
      {!data.holdings.length ? (
        <Panel><EmptyState icon={ChartNoAxesCombined} title="No holdings yet" action={<Button icon={Plus} onClick={() => setEditing({})}>Add holding</Button>}>Add a stock, mutual fund or ETF with its quantity and average price.</EmptyState></Panel>
      ) : (
        <>
          <Panel className="mb-5 grid grid-cols-2 gap-6 lg:grid-cols-4">
            <Figure label="Current value" value={inr(portfolio.value)} detail={data.holdings.some((h) => h.sample) ? 'Includes sample prices' : 'At prices you entered'} />
            <Figure label="Invested" value={inr(portfolio.invested)} detail="Quantity × average price" />
            <Figure label="Unrealised gain" value={signedInr(portfolio.gain)} detail={`${signedPct(portfolio.gainPct)} on cost`} tone={tone(portfolio.gain)} />
            <Figure label="Holdings" value={portfolio.rows.length} detail={`${portfolio.rows.filter((r) => r.gain < 0).length} below cost`} />
          </Panel>
          <div className="mb-5 grid gap-5 lg:grid-cols-2">
            <Panel title="Allocation" actions={<Segmented label="Group allocation by" value={view} onChange={setView} options={[{ id: 'type', label: 'By type' }, { id: 'class', label: 'By class' }]} />}>
              {groups.length ? (
                <div className="grid items-center gap-6 sm:grid-cols-2">
                  <AllocationDonut data={groups} centre={inrShort(portfolio.value)} label={`Allocation: ${groups.map((g) => `${g.name} ${pct(g.share, 0)}`).join(', ')}`} />
                  <ul className="space-y-3">
                    {groups.map((g) => (
                      <li key={g.name} className="flex items-start gap-2.5">
                        <span className="mt-1.5 size-3 shrink-0 rounded-[3px]" style={{ background: g.color }} />
                        <span className="grow">{g.name}<span className="block text-sm text-dim">{inr(g.value)}</span></span>
                        <span className="text-lg font-semibold">{pct(g.share)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : <EmptyState title="No current value">Update prices to see your allocation.</EmptyState>}
              <h3 className="mt-7 mb-3 font-semibold">Largest holdings</h3>
              <BarList items={byWeight.slice(0, 5).map((r) => ({ name: r.name, value: r.value, share: r.weight, color: SERIES[HOLDING_TYPES.findIndex((t) => t.id === r.type)] }))} />
            </Panel>
            <Panel title="Gain or loss by holding" note="Against your average price, before tax and charges">
              <GainBars items={[...portfolio.rows].sort((a, b) => b.gain - a.gain).map((r) => ({ id: r.id, name: r.name, value: r.gain, note: signedPct(r.gainPct) }))} />
            </Panel>
          </div>
          <Panel title="Holdings" actions={<Segmented label="Show" value={show} onChange={setShow} options={[{ id: 'all', label: 'All' }, ...HOLDING_TYPES.map((t) => ({ id: t.id, label: t.plural }))]} />}>
            {rows.length ? (
              <ul className="divide-y divide-line/60">
                <li aria-hidden="true" className="hidden grid-cols-[minmax(0,2.2fr)_1fr_1fr_1fr_1.1fr_88px] gap-4 pb-2 text-right text-sm text-dim lg:grid"><span className="text-left">Holding</span><span>Quantity</span><span>Average</span><span>Price</span><span>Value</span><span /></li>
                {rows.map((r) => (
                  <li key={r.id} data-testid="holding" className="grid grid-cols-3 items-center gap-x-4 gap-y-2 py-3 tabular-nums lg:grid-cols-[minmax(0,2.2fr)_1fr_1fr_1fr_1.1fr_88px] lg:text-right">
                    <div className="col-span-3 min-w-0 text-left lg:col-span-1">
                      <p className="font-medium break-words">{r.name}</p>
                      <p className="text-sm text-dim">{holdingType(r.type).label}, {r.assetClass.toLowerCase()}. {r.sample ? 'Sample price' : `Price as of ${formatDate(r.priceAsOf)}`}</p>
                    </div>
                    <Cell label="Quantity">{num(r.quantity)}</Cell>
                    <Cell label="Average">{inrExact(r.avgPrice)}</Cell>
                    <Cell label="Price">{inrExact(r.currentPrice)}</Cell>
                    <div className="col-span-2 lg:col-span-1"><p className="font-semibold">{inr(r.value)}</p><p className={`text-sm ${r.gain > 0 ? 'text-good' : r.gain < 0 ? 'text-bad' : 'text-dim'}`}>{signedInr(r.gain)}</p></div>
                    <div className="flex justify-end">
                      <IconButton label={`Edit ${r.name}`} icon={Pencil} onClick={() => setEditing(data.holdings.find((h) => h.id === r.id))} />
                      <IconButton label={`Delete ${r.name}`} icon={Trash2} onClick={() => remove('holdings', data.holdings.find((h) => h.id === r.id), r.name)} />
                    </div>
                  </li>
                ))}
              </ul>
            ) : <EmptyState title={`No ${holdingType(show).plural} yet`}>Add one with the button at the top.</EmptyState>}
          </Panel>
        </>
      )}
      {editing && <HoldingForm holding={editing} onClose={() => setEditing(null)} />}
      {pricing && <PriceForm onClose={() => setPricing(false)} />}
    </>
  )
}
const Cell = ({ label, children }) => <div><p className="text-sm text-dim lg:hidden">{label}</p>{children}</div>
