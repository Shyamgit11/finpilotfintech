import { useMemo, useState } from 'react'
import { ArrowDownLeft, ArrowUpRight, ReceiptIndianRupee } from 'lucide-react'
import { useData } from '../context/DataContext'
import { BalanceBar } from '../components/BalanceBar'
import { SampleNotice } from '../components/SampleNotice'
import { InsightRow } from '../components/InsightRow'
import { EmptyState, Figure, PageHeader, Panel, SelectField } from '../components/ui'
import { BarList, CashflowChart, ChartPanel, NetWorthChart } from '../components/charts'
import { cashflow, groupTotals } from '../lib/finance'
import { formatDate, formatMonth, inMonths, monthOf, monthRange, PERIODS, periodMonths, today } from '../lib/dates'
import { inr, inrExact, inrShort, pct, signedInr, signedPct } from '../lib/format'
import { buildFacts, generateInsights } from '../lib/analyst'
import { netWorthHistory } from '../lib/history'

const TOP = 6
const viewAll = 'inline-flex min-h-10 items-center text-[15px] font-medium text-actual-soft underline-offset-3 hover:underline'

export default function Dashboard() {
  const { data, portfolio, position } = useData()
  const [period, setPeriod] = useState('this')
  const rows = useMemo(() => inMonths(data.transactions, periodMonths(period)), [data.transactions, period])
  const cash = cashflow(rows)
  const history = netWorthHistory(data.snapshots, position)
  const first = history[0]
  const change = position.net - first.net
  const label = PERIODS.find((p) => p.id === period).label

  const monthly = useMemo(
    () => monthRange(monthOf(today()), 6).map((m) => ({ label: formatMonth(m), ...cashflow(inMonths(data.transactions, [m])) })),
    [data.transactions],
  )
  const all = groupTotals(rows.filter((t) => t.type === 'expense'), 'category')
  const top = all.slice(0, TOP)
  const rest = all.slice(TOP)
  if (rest.length) top.push({ name: `${rest.length} other categories`, value: rest.reduce((s, r) => s + r.value, 0), share: rest.reduce((s, r) => s + r.share, 0), color: '#6b7890' })
  const recent = [...data.transactions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6)
  const insights = useMemo(() => generateInsights(buildFacts(data)).filter((i) => i.tone !== 'info').slice(0, 3), [data])

  return (
    <>
      <PageHeader title="Dashboard" />
      <SampleNotice />

      <section className="panel mb-5 grid gap-8 p-5 sm:p-7 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="flex flex-col justify-between gap-7">
          <div>
            <h2 className="text-soft">Net worth</h2>
            <p className="mt-1 text-[clamp(40px,9vw,58px)] leading-none font-semibold tracking-[-0.025em]">{inr(position.net)}</p>
            {history.length > 1 && (
              <p className="mt-3 flex items-center gap-1.5 text-soft">
                {change >= 0 ? <ArrowUpRight size={18} className="text-good" /> : <ArrowDownLeft size={18} className="text-bad" />}
                {signedInr(change)} since {first.label}
              </p>
            )}
          </div>
          <BalanceBar position={position} />
        </div>
        {history.length > 1
          ? <div><p className="mb-2 text-sm text-dim">Saved monthly snapshots, then today</p><NetWorthChart data={history} height={230} label={`Net worth from ${first.label} to today, now ${inr(position.net)}`} /></div>
          : <EmptyState title="No history yet">Record a snapshot each month in Net worth to see the trend here.</EmptyState>}
      </section>

      <Panel className="mb-5">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Money in and out</h2>
          <SelectField label={<span className="sr-only">Period</span>} className="w-48 [&_label]:mb-0" value={period} onChange={setPeriod} options={PERIODS} />
        </div>
        <div className="grid grid-cols-2 gap-x-6 gap-y-6 lg:grid-cols-4">
          <Figure label="Income" value={inr(cash.income)} detail={label} mark="#338ced" />
          <Figure label="Expenses" value={inr(cash.expenses)} detail={label} mark="#e76624" />
          <Figure label="Savings rate" value={pct(cash.savingsRate)} detail={cash.savingsRate == null ? 'No income in this period' : cash.savings >= 0 ? `${inr(cash.savings)} kept` : `${inr(-cash.savings)} overspent`} tone={cash.savings < 0 ? 'bad' : undefined} />
          <Figure label="Portfolio value" value={inrShort(portfolio.value)} detail={portfolio.gainPct == null ? 'No holdings yet' : `${signedPct(portfolio.gainPct)} on cost, today`} tone={portfolio.gain > 0 ? 'good' : portfolio.gain < 0 ? 'bad' : undefined} mark="#00a888" />
        </div>
      </Panel>

      <div className="mb-5 grid gap-5 lg:grid-cols-2">
        <ChartPanel title="Income and expenses" note="Last 6 months. This month is still in progress."
          legend={[{ name: 'Income', color: '#338ced' }, { name: 'Expenses', color: '#e76624' }]}
          table={{ columns: [{ key: 'label', label: 'Month' }, ...['income', 'expenses', 'savings'].map((k) => ({ key: k, label: k[0].toUpperCase() + k.slice(1), right: true, format: inr }))], rows: monthly }}>
          <CashflowChart data={monthly} label="Monthly income and expenses for the last six months" />
        </ChartPanel>
        <Panel title="Where it went" note={label}>
          {top.length ? <BarList items={top.map((t) => ({ color: '#e76624', ...t }))} /> : <EmptyState title="No expenses in this period">Choose a longer period, or add an expense.</EmptyState>}
        </Panel>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Recent transactions" actions={<a href="#expenses" className={viewAll}>View all</a>}>
          {recent.length ? (
            <ul className="divide-y divide-line/60">
              {recent.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-4 py-2.5">
                  <div className="min-w-0"><p className="truncate font-medium">{t.description}</p><p className="text-sm text-dim">{t.category}, {formatDate(t.date)}</p></div>
                  <span className="whitespace-nowrap tabular-nums">{t.type === 'income' ? '+' : '−'}{inrExact(t.amount)}</span>
                </li>
              ))}
            </ul>
          ) : <EmptyState icon={ReceiptIndianRupee} title="No transactions yet">Add your first one in Expenses.</EmptyState>}
        </Panel>
        <Panel title="Worth a look" note="From your last full month" actions={<a href="#analyst" className={viewAll}>Open analyst</a>}>
          {insights.length ? <ul className="divide-y divide-line/60">{insights.map((i) => <InsightRow key={i.id} insight={i} />)}</ul> : <EmptyState title="Nothing to flag">Insights appear once you add transactions and holdings.</EmptyState>}
        </Panel>
      </div>
    </>
  )
}
