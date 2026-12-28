import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Copy, Download, Pencil, Plus, ReceiptIndianRupee, Trash2 } from 'lucide-react'
import { useData } from '../context/DataContext'
import { useToast } from '../context/ToastContext'
import { TransactionForm } from '../components/forms/TransactionForm'
import { Button, EmptyState, Figure, IconButton, PageHeader, Panel, SelectField, TextField } from '../components/ui'
import { BarList } from '../components/charts'
import { cashflow, groupTotals } from '../lib/finance'
import { formatDate, inMonths, PERIODS, periodMonths, today } from '../lib/dates'
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../lib/constants'
import { inr, inrExact, pct } from '../lib/format'
import { download, toCsv } from '../lib/csv'

const PAGE = 20
const CSV = ['date', 'type', 'category', 'description', 'amount', 'method'].map((key) => ({ key, label: key }))

export default function Expenses() {
  const { data, remove } = useData()
  const toast = useToast()
  const [filters, setFilters] = useState({ search: '', type: 'all', category: 'all', period: '3m' })
  const [page, setPage] = useState(0)
  const [editing, setEditing] = useState(null)
  const filter = (key) => (value) => { setFilters((f) => ({ ...f, [key]: value, ...(key === 'type' ? { category: 'all' } : {}) })); setPage(0) }

  const inPeriod = useMemo(
    () => (filters.period === 'all' ? data.transactions : inMonths(data.transactions, periodMonths(filters.period))),
    [data.transactions, filters.period],
  )
  const rows = useMemo(() => {
    const q = filters.search.trim().toLowerCase()
    return inPeriod
      .filter((t) => (filters.type === 'all' || t.type === filters.type) && (filters.category === 'all' || t.category === filters.category) && (!q || `${t.description} ${t.category} ${t.method}`.toLowerCase().includes(q)))
      .sort((a, b) => b.date.localeCompare(a.date))
  }, [inPeriod, filters])
  const cash = cashflow(rows)
  const byCategory = groupTotals(rows.filter((t) => t.type === 'expense'), 'category')
  const pages = Math.max(1, Math.ceil(rows.length / PAGE))
  const at = Math.min(page, pages - 1)
  const categories = filters.type === 'income' ? INCOME_CATEGORIES : filters.type === 'expense' ? EXPENSE_CATEGORIES : [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES]

  const exportCsv = async () => {
    const text = toCsv(rows, CSV)
    if (!__EMBEDDED__) return download(`finpilot-transactions-${today()}.csv`, `\ufeff${text}`, 'text/csv;charset=utf-8')
    try {
      await navigator.clipboard.writeText(text)
      toast.show(`Copied ${rows.length} rows as CSV`)
    } catch {
      toast.error('Your browser blocked copying.')
    }
  }

  return (
    <>
      <PageHeader title="Expenses" actions={<>
        <Button variant="secondary" icon={__EMBEDDED__ ? Copy : Download} disabled={!rows.length} onClick={exportCsv}>{__EMBEDDED__ ? 'Copy CSV' : 'Export CSV'}</Button>
        <Button icon={Plus} onClick={() => setEditing({})}>Add transaction</Button>
      </>}>
        Record what comes in and goes out. Leave SIPs and other investments out: they are savings, not spending.
      </PageHeader>

      <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <TextField label="Search" type="search" placeholder="Swiggy, rent, UPI" value={filters.search} onChange={filter('search')} />
        <SelectField label="Period" value={filters.period} onChange={filter('period')} options={[...PERIODS, { id: 'all', label: 'All time' }]} />
        <SelectField label="Type" value={filters.type} onChange={filter('type')} options={[{ id: 'all', label: 'Income and expenses' }, { id: 'expense', label: 'Expenses' }, { id: 'income', label: 'Income' }]} />
        <SelectField label="Category" value={filters.category} onChange={filter('category')} options={[{ id: 'all', label: 'All categories' }, ...categories]} />
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Panel title={`${rows.length} transaction${rows.length === 1 ? '' : 's'}`} className="order-2 xl:order-1">
          {rows.length ? (
            <>
              <ul className="divide-y divide-line/60">
                {rows.slice(at * PAGE, (at + 1) * PAGE).map((t) => (
                  <li key={t.id} data-testid="transaction" className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 py-2 sm:grid-cols-[minmax(0,1fr)_120px_auto]">
                    <div className="min-w-0">
                      <p className="font-medium break-words">{t.description}</p>
                      <p className="text-sm text-dim">{formatDate(t.date)}, {t.category}, {t.method}</p>
                    </div>
                    <p className="text-right font-medium whitespace-nowrap tabular-nums">{t.type === 'income' ? '+' : '−'}{inrExact(t.amount)}</p>
                    <div className="col-span-2 flex justify-end sm:col-span-1">
                      <IconButton label={`Edit ${t.description}`} icon={Pencil} onClick={() => setEditing(t)} />
                      <IconButton label={`Delete ${t.description}`} icon={Trash2} onClick={() => remove('transactions', t, t.description)} />
                    </div>
                  </li>
                ))}
              </ul>
              {pages > 1 && (
                <div className="mt-3 flex items-center justify-between border-t border-line pt-3 text-soft">
                  <IconButton label="Previous page" icon={ChevronLeft} disabled={at === 0} onClick={() => setPage(at - 1)} className="disabled:opacity-30" />
                  <span>Page {at + 1} of {pages}</span>
                  <IconButton label="Next page" icon={ChevronRight} disabled={at === pages - 1} onClick={() => setPage(at + 1)} className="disabled:opacity-30" />
                </div>
              )}
            </>
          ) : data.transactions.length
            ? <EmptyState icon={ReceiptIndianRupee} title="Nothing matches these filters" action={<Button variant="secondary" onClick={() => setFilters({ search: '', type: 'all', category: 'all', period: 'all' })}>Clear filters</Button>}>Try a longer period or a different search.</EmptyState>
            : <EmptyState icon={ReceiptIndianRupee} title="No transactions yet" action={<Button icon={Plus} onClick={() => setEditing({})}>Add transaction</Button>}>Start with your salary and rent. The dashboard fills in from there.</EmptyState>}
        </Panel>
        <div className="order-1 space-y-5 xl:order-2">
          <Panel className="grid grid-cols-2 gap-5">
            <Figure label="Income" value={inr(cash.income)} mark="#338ced" />
            <Figure label="Expenses" value={inr(cash.expenses)} mark="#e76624" />
            <Figure label="Left over" value={inr(cash.savings)} tone={cash.savings < 0 ? 'bad' : undefined} />
            <Figure label="Savings rate" value={pct(cash.savingsRate)} />
          </Panel>
          {byCategory.length > 0 && <Panel title="By category" className="hidden xl:block"><BarList items={byCategory.map((c) => ({ ...c, color: '#e76624' }))} /></Panel>}
        </div>
      </div>
      {editing && <TransactionForm transaction={editing} onClose={() => setEditing(null)} />}
    </>
  )
}
