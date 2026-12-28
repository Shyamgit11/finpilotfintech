import { useState } from 'react'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ChartLine, Table2 } from 'lucide-react'
import { DataTable, Panel } from '../ui'
import { inr, inrTick, pct } from '../../lib/format'

const axis = { stroke: 'transparent', tick: { fill: '#8391aa', fontSize: 13 }, tickLine: false, axisLine: false }
const grid = <CartesianGrid vertical={false} stroke="#26334b" />
const margin = { top: 8, right: 12, bottom: 0, left: 0 }
const still = { isAnimationActive: false }

function Tip({ active, payload, label, labelFormat = (l) => l, extra }) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-md border border-[#40506e] bg-page px-3 py-2 text-sm shadow-lg">
      <p className="font-semibold">{labelFormat(label)}</p>
      {payload.map((p) => (
        <p key={p.dataKey} className="flex items-center gap-2 text-soft">
          <span className="size-2 rounded-[2px]" style={{ background: p.color ?? p.fill }} />
          {p.name}<span className="ml-auto pl-4 text-ink tabular-nums">{inr(p.value)}</span>
        </p>
      ))}
      {extra?.(payload[0].payload)}
    </div>
  )
}

export function Legend({ items }) {
  return (
    <ul className="mb-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-soft">
      {items.map((s) => (
        <li key={s.name} className="flex items-center gap-2">
          {s.line
            ? <svg width="22" height="8" aria-hidden="true"><line x1="0" x2="22" y1="4" y2="4" stroke={s.color} strokeWidth="2.5" strokeDasharray={s.dashed ? '5 4' : undefined} /></svg>
            : <span className="size-2.5 rounded-[3px]" style={{ background: s.color }} />}
          {s.name}
        </li>
      ))}
    </ul>
  )
}

/** Every chart can be read as a table instead. */
export function ChartPanel({ title, note, table, legend, projected, className, actions, children }) {
  const [asTable, setAsTable] = useState(false)
  const Icon = asTable ? ChartLine : Table2
  return (
    <Panel
      {...{ title, note, projected, className }}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          {actions}
          <button type="button" aria-label={asTable ? 'Show chart' : 'Show table'} onClick={() => setAsTable(!asTable)} className="inline-flex min-h-10 items-center gap-1.5 rounded-md px-2 text-sm text-dim hover:bg-raised hover:text-ink">
            <Icon size={16} aria-hidden="true" />{asTable ? 'Chart' : 'Table'}
          </button>
        </div>
      }
    >
      {asTable ? <DataTable caption={title} {...table} className="max-h-80 overflow-y-auto" /> : <>{legend && <Legend items={legend} />}{children}</>}
    </Panel>
  )
}

const Box = ({ height = 260, label, children }) => (
  <div role="img" aria-label={label} style={{ height }} className="w-full"><ResponsiveContainer width="100%" height="100%" minWidth={0}>{children}</ResponsiveContainer></div>
)

export const NetWorthChart = ({ data, height, label }) => (
  <Box height={height} label={label}>
    <AreaChart data={data} margin={margin} accessibilityLayer={false}>
      <defs><linearGradient id="nw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#338ced" stopOpacity="0.24" /><stop offset="1" stopColor="#338ced" stopOpacity="0" /></linearGradient></defs>
      {grid}
      <XAxis dataKey="label" {...axis} minTickGap={28} />
      <YAxis {...axis} tickFormatter={inrTick} width={52} domain={['auto', 'auto']} />
      <Tooltip content={<Tip />} />
      <Area dataKey="net" name="Net worth" stroke="#338ced" strokeWidth={2.5} fill="url(#nw)" activeDot={{ r: 5, stroke: '#121b2d', strokeWidth: 2 }} {...still} />
    </AreaChart>
  </Box>
)

export const CashflowChart = ({ data, label }) => (
  <Box label={label}>
    <BarChart data={data} margin={margin} barGap={2} accessibilityLayer={false}>
      {grid}
      <XAxis dataKey="label" {...axis} />
      <YAxis {...axis} tickFormatter={inrTick} width={52} />
      <Tooltip content={<Tip />} cursor={{ fill: '#1a263c' }} />
      <Bar dataKey="income" name="Income" fill="#338ced" radius={[4, 4, 0, 0]} maxBarSize={22} {...still} />
      <Bar dataKey="expenses" name="Expenses" fill="#e76624" radius={[4, 4, 0, 0]} maxBarSize={22} {...still} />
    </BarChart>
  </Box>
)

export const AllocationDonut = ({ data, label, centre }) => (
  <div className="relative">
    <Box height={220} label={label}>
      <PieChart accessibilityLayer={false}>
        <Tooltip content={<Tip labelFormat={() => 'Share of portfolio'} extra={(d) => <p className="text-soft">{pct(d.share)}</p>} />} />
        <Pie data={data} dataKey="value" nameKey="name" innerRadius="66%" outerRadius="96%" startAngle={90} endAngle={-270} stroke="#121b2d" strokeWidth={2} {...still}>
          {data.map((d) => <Cell key={d.name} fill={d.color} />)}
        </Pie>
      </PieChart>
    </Box>
    <div className="pointer-events-none absolute inset-0 grid place-content-center text-center">
      <span className="text-sm text-dim">Total value</span><span className="text-xl font-semibold">{centre}</span>
    </div>
  </div>
)

/** Labelled horizontal bars in plain HTML, so long names wrap and never clip. */
export function BarList({ items, format = inr }) {
  const max = Math.max(...items.map((i) => Math.abs(i.value)), 1)
  return (
    <ul className="space-y-3">
      {items.map((i) => (
        <li key={i.name}>
          <div className="mb-1 flex justify-between gap-4 text-[15px]">
            <span className="min-w-0 break-words">{i.name}</span>
            <span className="whitespace-nowrap tabular-nums">{format(i.value)}{i.share != null && <span className="ml-2 inline-block w-10 text-right text-dim">{pct(i.share, 0)}</span>}</span>
          </div>
          <div className="h-2 rounded-full bg-page"><div className="h-2 rounded-r-full" style={{ width: `${(Math.abs(i.value) / max) * 100}%`, background: i.color ?? '#338ced' }} /></div>
        </li>
      ))}
    </ul>
  )
}

/** Gains to the right of zero, losses to the left. */
export function GainBars({ items }) {
  const up = Math.max(0, ...items.map((i) => i.value))
  const down = Math.max(0, ...items.map((i) => -i.value))
  const span = up + down || 1
  const zero = (down / span) * 100
  return (
    <ul className="space-y-3">
      {items.map((i) => (
        <li key={i.id}>
          <div className="mb-1 flex justify-between gap-4 text-[15px]">
            <span className="min-w-0 break-words">{i.name}</span>
            <span className="whitespace-nowrap tabular-nums">{i.value > 0 ? '+' : ''}{inr(i.value)}<span className="ml-2 inline-block w-14 text-right text-dim">{i.note}</span></span>
          </div>
          <div className="relative h-2">
            <span className="absolute -inset-y-0.5 w-px bg-dim" style={{ left: `${zero}%` }} />
            <span className={`absolute h-2 ${i.value < 0 ? 'rounded-l-full bg-[#eb6263]' : 'rounded-r-full bg-actual'}`} style={{ width: `${(Math.abs(i.value) / span) * 100}%`, left: `${i.value < 0 ? zero - (-i.value / span) * 100 : zero}%` }} />
          </div>
        </li>
      ))}
    </ul>
  )
}

/** Lines for figures that have not happened. Always dashed. */
export const ProjectionChart = ({ data, series, label, height = 300 }) => (
  <Box height={height} label={label}>
    <LineChart data={data} margin={{ ...margin, right: 20 }} accessibilityLayer={false}>
      {grid}
      <XAxis dataKey="year" type="number" domain={['dataMin', 'dataMax']} allowDecimals={false} tickFormatter={(y) => (y === 0 ? 'Now' : `Yr ${y}`)} {...axis} minTickGap={24} />
      <YAxis {...axis} tickFormatter={inrTick} width={56} />
      <Tooltip content={<Tip labelFormat={(y) => (y === 0 ? 'Today' : `Projected, year ${y}`)} />} />
      {series.map((s) => (
        <Line key={s.key} dataKey={s.key} name={s.name} stroke={s.color} strokeWidth={s.strong === false ? 1.75 : 2.5} strokeDasharray="7 5" dot={false} activeDot={{ r: 5, stroke: '#121b2d', strokeWidth: 2 }} connectNulls={false} {...still} />
      ))}
    </LineChart>
  </Box>
)
