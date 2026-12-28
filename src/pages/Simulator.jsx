import { useEffect, useMemo, useState } from 'react'
import { Copy, FlaskConical, Plus, Save, Trash2 } from 'lucide-react'
import { useData } from '../context/DataContext'
import { useToast } from '../context/ToastContext'
import { useNumberForm } from '../hooks/useNumberForm'
import { ChartPanel, ProjectionChart } from '../components/charts'
import { Button, DataTable, EmptyState, PageHeader, Panel, ProjectionNote, SelectField, SliderField, TextField } from '../components/ui'
import { project, realValue } from '../lib/finance'
import { newId } from '../lib/id'
import { CONVENTIONS, pick } from '../lib/projectionFields'
import { inr, inrShort, pct } from '../lib/format'

const MAX = 4
const COLORS = ['#9887ef', '#d28e05', '#00a888', '#e24d8b']
const RULES = pick('lumpSum', 'monthly', 'annualPct', 'years', 'stepUpPct', 'inflationPct', 'fallPct', 'fallYear')
const NEW = { name: 'New scenario', lumpSum: 100000, monthly: 10000, annualPct: 10, years: 10, stepUpPct: 0, inflationPct: 6, fallPct: 0, fallYear: 0, convention: 'nominal' }
const same = (a, b) => a && b && ['name', 'convention', ...Object.keys(RULES)].every((k) => a[k] === b[k])

function Editor({ scenario, onDraft }) {
  const form = useNumberForm(RULES, scenario)
  const [name, setName] = useState(scenario.name)
  const [convention, setConvention] = useState(scenario.convention)
  const v = form.values
  const nameError = name.trim() ? null : 'Enter a name.'
  const fallError = v && v.fallPct > 0 && (v.fallYear < 1 || v.fallYear > v.years) ? `Choose a year from 1 to ${v.years}.` : null
  const nothing = v && v.lumpSum === 0 && v.monthly === 0 ? 'Enter a starting or monthly amount.' : null
  const valid = v && !nameError && !fallError && !nothing
  useEffect(() => {
    onDraft(scenario.id, valid ? { ...scenario, ...v, name: name.trim(), convention } : null)
    // The draft depends on what was typed. `scenario` only seeds it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v, name, convention, valid])
  return (
    <div className="space-y-4">
      <TextField label="Scenario name" maxLength={40} value={name} error={nameError} onChange={setName} />
      <SliderField {...form.bind('lumpSum')} error={form.errors.lumpSum ?? nothing} prefix="₹" />
      <SliderField {...form.bind('monthly')} prefix="₹" />
      <SliderField {...form.bind('annualPct')} suffix="%" />
      <SliderField {...form.bind('years')} suffix="years" />
      <SliderField {...form.bind('stepUpPct')} suffix="%" />
      <details className="rounded-md border border-line px-4 py-2" open={scenario.fallPct > 0 || undefined}>
        <summary className="min-h-10 cursor-pointer content-center font-medium text-soft">Market fall, inflation and compounding</summary>
        <div className="space-y-4 pt-3 pb-2">
          <SliderField {...form.bind('fallPct')} suffix="%" />
          <SliderField {...form.bind('fallYear')} error={form.errors.fallYear ?? fallError} suffix="year" />
          <SliderField {...form.bind('inflationPct')} suffix="%" />
          <SelectField label="How the return compounds" value={convention} onChange={setConvention} options={CONVENTIONS} />
        </div>
      </details>
    </div>
  )
}

/** Final value for other returns and durations around the selected scenario. */
function Sensitivity({ scenario }) {
  const rates = [-4, -2, 0, 2, 4].map((d) => scenario.annualPct + d)
  const years = [...new Set([-10, -5, 0, 5, 10].map((d) => scenario.years + d))].filter((y) => y >= 1 && y <= 40)
  const cells = rates.map((r) => years.map((y) => project({ ...scenario, annualPct: r, years: y, fallYear: Math.min(scenario.fallYear, y) }).at(-1).value))
  const max = Math.max(...cells.flat())
  return (
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Projected value by return and duration">
      <table className="w-full min-w-[460px] border-separate border-spacing-0.5 text-[15px]">
        <thead><tr className="text-sm text-dim"><th scope="col" className="py-2 text-left font-medium">Return</th>{years.map((y) => <th key={y} scope="col" className="py-2 font-medium">{y} years</th>)}</tr></thead>
        <tbody>
          {rates.map((r, i) => (
            <tr key={r}>
              <th scope="row" className="pr-3 text-left font-medium whitespace-nowrap text-soft">{pct(r)}</th>
              {years.map((y, j) => {
                const chosen = r === scenario.annualPct && y === scenario.years
                return <td key={y} className={`rounded px-2 py-2.5 text-center whitespace-nowrap ${chosen ? 'font-semibold outline-2 -outline-offset-2 outline-projected-soft' : ''}`} style={{ background: `rgb(152 135 239 / ${(0.05 + 0.35 * (cells[i][j] / max)).toFixed(3)})` }}>{inrShort(cells[i][j])}</td>
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function Simulator() {
  const { data, save, remove } = useData()
  const toast = useToast()
  const [added, setAdded] = useState([]) // created here, not saved yet
  const [drafts, setDrafts] = useState({})
  const [selected, setSelected] = useState(null)
  const [version, setVersion] = useState(0)

  const scenarios = [...data.scenarios, ...added.filter((a) => !data.scenarios.some((s) => s.id === a.id))]
  const current = scenarios.find((s) => s.id === selected) ?? scenarios[0]
  const draft = current ? drafts[current.id] : null
  const invalid = Boolean(current) && draft === null
  const saved = data.scenarios.find((s) => s.id === current?.id)
  const dirty = current && !invalid && !same(draft ?? current, saved)

  const shown = scenarios.map((s, i) => ({ ...(drafts[s.id] ?? s), color: COLORS[i % COLORS.length] }))
  const results = useMemo(() => shown.map((s) => {
    const points = project(s)
    const end = points.at(-1)
    return { ...s, points, ...end, id: s.id, years: s.years, real: realValue(end.value, s.inflationPct, s.years) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [data.scenarios, added, drafts])
  const longest = Math.max(...results.map((r) => r.years), 1)
  const chart = Array.from({ length: longest + 1 }, (_, year) => ({ year, ...Object.fromEntries(results.map((r) => [r.id, r.points[year]?.value])) }))
  const active = results.find((r) => r.id === current?.id)

  const onDraft = useMemo(() => (id, value) => setDrafts((d) => ({ ...d, [id]: value })), [])
  const create = (base) => {
    const s = { ...base, id: newId() }
    setAdded((a) => [...a, s])
    setSelected(s.id)
  }
  const duplicate = () => {
    const { id, ...rest } = draft ?? current
    create({ ...rest, name: `${rest.name} copy`.slice(0, 40) })
  }
  const discardLocal = (id) => {
    setAdded((a) => a.filter((s) => s.id !== id))
    setDrafts(({ [id]: _, ...rest }) => rest)
  }
  const saveCurrent = async () => {
    if (await save('scenarios', draft ?? current)) toast.show('Scenario saved')
  }
  const removeCurrent = async () => {
    const { id } = current
    if (saved && !(await remove('scenarios', saved, saved.name))) return
    discardLocal(id)
    setSelected(null)
    setVersion((n) => n + 1)
  }

  return (
    <>
      <PageHeader title="Investment simulator" actions={<Button icon={Plus} disabled={scenarios.length >= MAX} title={scenarios.length >= MAX ? `You can compare up to ${MAX}` : undefined} onClick={() => create(NEW)}>Add scenario</Button>}>
        Compare up to {MAX} plans. Change an amount, a duration or a return and watch the lines move.
      </PageHeader>
      {!current ? (
        <Panel><EmptyState icon={FlaskConical} title="No scenarios yet" action={<Button icon={Plus} onClick={() => create(NEW)}>Add scenario</Button>}>Create one to see how a plan could play out.</EmptyState></Panel>
      ) : (
        <>
          <div role="group" aria-label="Scenarios" className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {results.map((r) => (
              <button key={r.id} type="button" aria-pressed={r.id === current.id} onClick={() => setSelected(r.id)} data-testid="scenario" className={`projected min-w-0 p-4 text-left ${r.id === current.id ? 'outline-2 outline-projected' : 'opacity-80 hover:opacity-100'}`}>
                <span className="flex items-center gap-2"><svg width="22" height="8" className="shrink-0" aria-hidden="true"><line x2="22" y1="4" y2="4" stroke={r.color} strokeWidth="2.5" strokeDasharray="5 4" /></svg><span className="truncate font-medium">{r.name}</span></span>
                <span className="mt-1 block text-2xl font-semibold">{inrShort(r.value)}</span>
                <span className="block text-sm text-soft">Projected, {r.years} year{r.years === 1 ? '' : 's'} at {pct(r.annualPct)}</span>
              </button>
            ))}
          </div>
          <div className="grid items-start gap-5 lg:grid-cols-[340px_minmax(0,1fr)]">
            <Panel title="Edit scenario">
              <Editor key={`${current.id}-${version}`} scenario={draft ?? current} onDraft={onDraft} />
              <div className="mt-5 flex flex-wrap gap-2">
                <Button icon={Save} disabled={!dirty} onClick={saveCurrent} className="grow">{invalid ? 'Fix errors to save' : dirty ? 'Save scenario' : 'Saved'}</Button>
                <Button variant="secondary" icon={Copy} disabled={scenarios.length >= MAX || invalid} onClick={duplicate}>Duplicate</Button>
                <Button variant="quiet" icon={Trash2} onClick={removeCurrent}>Delete</Button>
              </div>
            </Panel>
            <div className="min-w-0 space-y-5">
              <ChartPanel projected title="Scenarios compared" note="Projected value, before tax and fees"
                legend={results.map((r) => ({ name: r.name, color: r.color, line: true, dashed: true }))}
                table={{ columns: [{ key: 'year', label: 'Year' }, ...results.map((r) => ({ key: r.id, label: r.name, right: true, format: (v) => (v == null ? '' : inr(v)) }))], rows: chart }}>
                <ProjectionChart data={chart} height={320} label="Projected value of each scenario by year" series={results.map((r) => ({ key: r.id, name: r.name, color: r.color, strong: r.id === current.id }))} />
                <div className="mt-4"><ProjectionNote>Hypothetical results from the returns you typed. Markets do not grow in a straight line, and none of this reflects actual performance.</ProjectionNote></div>
              </ChartPanel>
              <Panel projected title="Side by side">
                <DataTable caption="Scenario comparison" rows={results} columns={[
                  { key: 'name', label: 'Scenario' },
                  { key: 'invested', label: 'Invested', right: true, format: inrShort },
                  { key: 'gain', label: 'Projected growth', right: true, format: inrShort },
                  { key: 'value', label: 'Projected value', right: true, format: inrShort },
                  { key: 'real', label: 'In today’s money', right: true, format: inrShort },
                ]} />
              </Panel>
              {active && (
                <Panel projected title={`If the return or duration differs: ${active.name}`} note="Your inputs are outlined. Other cells keep the same amounts.">
                  <Sensitivity scenario={active} />
                </Panel>
              )}
            </div>
          </div>
        </>
      )}
    </>
  )
}
