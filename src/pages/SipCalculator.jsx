import { useMemo, useState } from 'react'
import { useNumberForm } from '../hooks/useNumberForm'
import { ChartPanel, ProjectionChart } from '../components/charts'
import { DataTable, Figure, PageHeader, Panel, ProjectionNote, Segmented, SelectField, SliderField } from '../components/ui'
import { project, realValue, sipForTarget } from '../lib/finance'
import { CONVENTIONS, pick } from '../lib/projectionFields'
import { parseNumber } from '../lib/validation'
import { inr, inrShort, pct } from '../lib/format'

const SIP = { ...pick('monthly', 'target', 'annualPct', 'years', 'inflationPct') }
SIP.monthly = { ...SIP.monthly, min: 100, slider: [500, 200000] }

const COLUMNS = [
  { key: 'year', label: 'Year' },
  { key: 'invested', label: 'Invested', right: true, format: inr },
  { key: 'gain', label: 'Projected growth', right: true, format: inr },
  { key: 'value', label: 'Projected value', right: true, format: inr },
]

export default function SipCalculator() {
  const [mode, setMode] = useState('value')
  const [convention, setConvention] = useState('nominal')
  const form = useNumberForm(SIP, { monthly: 15000, target: 10000000, annualPct: 10, years: 15, inflationPct: 6 })
  // A hidden field must not block the visible calculation.
  const hidden = mode === 'value' ? 'target' : 'monthly'
  const blocked = Object.keys(form.errors).some((k) => k !== hidden)

  const result = useMemo(() => {
    if (blocked) return null
    const n = Object.fromEntries(Object.entries(form.raw).map(([k, v]) => [k, parseNumber(v)]))
    // Round a goal SIP up to a whole rupee, so the figures below reach the target.
    const monthly = mode === 'value' ? n.monthly : Math.ceil(sipForTarget(n.target, n.annualPct, n.years, convention))
    const points = project({ monthly, annualPct: n.annualPct, years: n.years, convention })
    return { ...n, monthly, points, end: points.at(-1), real: realValue(points.at(-1).value, n.inflationPct, n.years) }
  }, [blocked, form.raw, mode, convention])

  return (
    <>
      <PageHeader title="SIP calculator">See what a fixed monthly investment could grow to at a return you assume.</PageHeader>
      <div className="grid items-start gap-5 lg:grid-cols-[340px_minmax(0,1fr)]">
        <Panel>
          <Segmented label="What to calculate" value={mode} onChange={setMode} options={[{ id: 'value', label: 'Future value' }, { id: 'target', label: 'SIP for a goal' }]} />
          <div className="mt-5 space-y-4">
            {mode === 'value' ? <SliderField {...form.bind('monthly')} prefix="₹" /> : <SliderField {...form.bind('target')} prefix="₹" />}
            <SliderField {...form.bind('annualPct')} suffix="%" />
            <SliderField {...form.bind('years')} suffix="years" />
            <SliderField {...form.bind('inflationPct')} suffix="%" />
            <SelectField label="How the return compounds" value={convention} onChange={setConvention} options={CONVENTIONS} />
          </div>
        </Panel>
        {result ? (
          <div className="min-w-0 space-y-5">
            <section className="projected p-5 sm:p-7" aria-live="polite">
              <h2 className="text-soft">{mode === 'value' ? 'Projected value' : 'Monthly SIP needed'}{mode === 'value' && ` after ${result.years} year${result.years === 1 ? '' : 's'}`}</h2>
              <p data-testid="sip-result" className="mt-1 text-[clamp(36px,8vw,54px)] leading-tight font-semibold tracking-[-0.02em] text-projected-soft">{inr(mode === 'value' ? result.end.value : result.monthly)}</p>
              <div className="my-6 grid gap-5 sm:grid-cols-3">
                <Figure label="You invest" value={inrShort(result.end.invested)} detail={`${inr(result.monthly)} × ${result.years * 12} months`} />
                <Figure label="Projected growth" value={inrShort(result.end.gain)} detail={`${pct((result.end.gain / result.end.invested) * 100, 0)} of what you invest`} />
                <Figure label="In today’s money" value={inrShort(result.real)} detail={`If inflation averages ${pct(result.inflationPct)}`} />
              </div>
              <ProjectionNote>A projection from your assumptions, not a forecast. Real returns change from year to year and can be negative. Tax, fees and exit loads are not included.</ProjectionNote>
            </section>
            <ChartPanel projected title="Projected growth" note={`At a constant ${pct(result.annualPct)} a year`} table={{ columns: COLUMNS, rows: result.points }}
              legend={[{ name: 'Projected value', color: '#9887ef', line: true, dashed: true }, { name: 'Amount invested', color: '#a9b5ca', line: true, dashed: true }]}>
              <ProjectionChart data={result.points} label={`Projected value reaching ${inr(result.end.value)} from ${inr(result.end.invested)} invested`} series={[{ key: 'value', name: 'Projected value', color: '#9887ef' }, { key: 'invested', name: 'Amount invested', color: '#a9b5ca', strong: false }]} />
            </ChartPanel>
            <Panel title="Year by year" projected><DataTable caption="Projected SIP by year" columns={COLUMNS} rows={result.points.slice(1)} className="max-h-96 overflow-y-auto" /></Panel>
            <Panel title="How this is worked out">
              <p className="text-soft">FV = P × ((1 + i)<sup>n</sup> − 1) ÷ i × (1 + i), where P is the monthly amount, n the number of months and i the monthly return. Each instalment is invested at the start of the month.</p>
            </Panel>
          </div>
        ) : <Panel><p role="status" className="py-10 text-center text-soft">Fix the highlighted field to see your result.</p></Panel>}
      </div>
    </>
  )
}
