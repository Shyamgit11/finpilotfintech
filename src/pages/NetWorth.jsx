import { useState } from 'react'
import { CalendarCheck, Pencil, Plus, Trash2 } from 'lucide-react'
import { useData } from '../context/DataContext'
import { useToast } from '../context/ToastContext'
import { BalanceBar } from '../components/BalanceBar'
import { SampleNotice } from '../components/SampleNotice'
import { NetWorthItemForm } from '../components/forms/NetWorthItemForm'
import { Button, EmptyState, IconButton, PageHeader, Panel } from '../components/ui'
import { ChartPanel, NetWorthChart } from '../components/charts'
import { formatMonth, monthOf, today } from '../lib/dates'
import { inr, pct } from '../lib/format'
import { netWorthHistory } from '../lib/history'

function ItemList({ kind, items, total, extra, onAdd, onEdit, onDelete }) {
  const owed = kind === 'liability'
  return (
    <Panel title={owed ? 'What you owe' : 'What you own'} actions={<Button variant="secondary" icon={Plus} onClick={onAdd}>{owed ? 'Add liability' : 'Add asset'}</Button>}>
      {items.length || extra ? (
        <ul className="divide-y divide-line/60">
          {extra}
          {[...items].sort((a, b) => b.value - a.value).map((i) => (
            <li key={i.id} data-testid={kind} className="flex items-center gap-3 py-2">
              <div className="min-w-0 grow"><p className="font-medium break-words">{i.name}</p><p className="text-sm text-dim">{i.category}{i.interestRate != null && `, ${pct(i.interestRate)} a year`}</p></div>
              <span className="font-medium whitespace-nowrap tabular-nums">{inr(i.value)}</span>
              <div className="-mr-2 flex">
                <IconButton label={`Edit ${i.name}`} icon={Pencil} onClick={() => onEdit(i)} />
                <IconButton label={`Delete ${i.name}`} icon={Trash2} onClick={() => onDelete(i)} />
              </div>
            </li>
          ))}
        </ul>
      ) : <EmptyState title={owed ? 'Nothing owed' : 'No assets yet'}>{owed ? 'Add loans and card balances you carry, so net worth is accurate.' : 'Add bank accounts, deposits, EPF, PPF, property or gold.'}</EmptyState>}
      <p className="mt-3 flex justify-between border-t border-line pt-4 text-lg font-semibold"><span>Total</span><span className="tabular-nums">{inr(total)}</span></p>
    </Panel>
  )
}

export default function NetWorth() {
  const { data, portfolio, position, save, remove } = useData()
  const toast = useToast()
  const [editing, setEditing] = useState(null)
  const history = netWorthHistory(data.snapshots, position)
  const month = monthOf(today())
  const existing = data.snapshots.find((s) => s.month === month)
  const record = async () => {
    const ok = await save('snapshots', { id: existing?.id, month, assets: position.assets, liabilities: position.liabilities })
    if (ok) toast.show(`${formatMonth(month, 'long')} snapshot ${existing ? 'updated' : 'saved'}`)
  }
  const list = (kind) => ({
    kind,
    items: data.netWorthItems.filter((i) => i.kind === kind),
    onAdd: () => setEditing({ kind }),
    onEdit: setEditing,
    onDelete: (i) => remove('netWorthItems', i, i.name),
  })
  return (
    <>
      <PageHeader title="Net worth" actions={<Button icon={CalendarCheck} onClick={record}>{existing ? 'Update this month’s snapshot' : 'Save this month’s snapshot'}</Button>}>
        Everything you own minus everything you owe. Save a snapshot each month to build a history.
      </PageHeader>
      <SampleNotice />
      <Panel className="mb-5">
        <div className="grid items-end gap-x-10 gap-y-6 lg:grid-cols-[auto_minmax(0,1fr)]">
          <div>
            <p className="text-soft">Net worth today</p>
            <p data-testid="net-worth" className={`text-[clamp(38px,8vw,50px)] leading-tight font-semibold tracking-[-0.02em] ${position.net < 0 ? 'text-bad' : ''}`}>{inr(position.net)}</p>
            <p className="text-soft tabular-nums">{inr(position.assets)} owned − {inr(position.liabilities)} owed</p>
          </div>
          <BalanceBar position={position} />
        </div>
      </Panel>
      <div className="mb-5 grid items-start gap-5 lg:grid-cols-2">
        <ItemList {...list('asset')} total={position.assets} extra={portfolio.value > 0 && (
          <li className="flex items-center gap-3 py-2">
            <div className="min-w-0 grow"><p className="font-medium">Investment portfolio</p><p className="text-sm text-dim">Added from Portfolio</p></div>
            <span className="font-medium whitespace-nowrap tabular-nums">{inr(portfolio.value)}</span>
            <a href="#portfolio" className="-mr-2 grid min-h-11 w-[88px] place-items-center text-[15px] font-medium text-actual-soft hover:underline">Open</a>
          </li>
        )} />
        <ItemList {...list('liability')} total={position.liabilities} />
      </div>
      <ChartPanel title="History" note="Saved snapshots, then today’s figure"
        table={{ columns: [{ key: 'label', label: 'Month' }, { key: 'assets', label: 'Assets', right: true, format: inr }, { key: 'liabilities', label: 'Liabilities', right: true, format: inr }, { key: 'net', label: 'Net worth', right: true, format: inr }], rows: [...history].reverse() }}>
        {history.length > 1 ? <NetWorthChart data={history} height={280} label={`Net worth history, now ${inr(position.net)}`} /> : <EmptyState title="No earlier snapshots">Save one now and another next month to see a trend.</EmptyState>}
      </ChartPanel>
      {editing && <NetWorthItemForm item={editing} onClose={() => setEditing(null)} />}
    </>
  )
}
