import { useEffect, useId, useRef } from 'react'
import { X } from 'lucide-react'
import { parseNumber } from '../../lib/validation'

const VARIANTS = {
  primary: 'bg-[#2370cd] text-white hover:bg-[#1b64be]',
  secondary: 'border border-[#40506e] bg-raised text-ink hover:bg-line',
  quiet: 'text-soft hover:bg-raised hover:text-ink',
  danger: 'bg-[#b52f33] text-white hover:bg-[#9e272b]',
}
export function Button({ variant = 'primary', icon: Icon, className = '', children, type = 'button', ...props }) {
  return (
    <button type={type} className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-4 font-semibold whitespace-nowrap transition-colors disabled:opacity-50 ${VARIANTS[variant]} ${className}`} {...props}>
      {Icon && <Icon size={18} aria-hidden="true" />}
      {children}
    </button>
  )
}

export function IconButton({ label, icon: Icon, className = '', ...props }) {
  return (
    <button type="button" aria-label={label} title={label} className={`grid size-11 shrink-0 place-items-center rounded-md text-soft hover:bg-raised hover:text-ink ${className}`} {...props}>
      <Icon size={18} aria-hidden="true" />
    </button>
  )
}

export function PageHeader({ title, children, actions }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="max-w-2xl">
        <h1 className="text-[30px] leading-tight font-semibold tracking-[-0.01em]">{title}</h1>
        {children && <p className="mt-1 text-soft">{children}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  )
}

export function Panel({ title, note, actions, projected = false, className = '', children }) {
  return (
    <section className={`${projected ? 'projected' : 'panel'} min-w-0 p-5 ${className}`}>
      {(title || actions) && (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1 basis-44">
            <h2 className="text-lg leading-snug font-semibold">{title}</h2>
            {note && <p className="text-sm text-dim">{note}</p>}
          </div>
          {actions}
        </div>
      )}
      {children}
    </section>
  )
}

/** One label and number. `mark` ties it to a chart colour. */
export function Figure({ label, value, detail, tone, mark, className = '' }) {
  const color = { good: 'text-good', bad: 'text-bad' }[tone] ?? 'text-dim'
  return (
    <div className={`min-w-0 ${className}`}>
      <p className="flex items-center gap-2 text-[15px] text-soft">
        {mark && <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: mark }} />}
        {label}
      </p>
      <p className="mt-0.5 text-[26px] leading-tight font-semibold tracking-[-0.01em]">{value}</p>
      {detail && <p className={`mt-0.5 text-sm ${color}`}>{detail}</p>}
    </div>
  )
}

/** The label every projected result carries. */
export function ProjectionNote({ children }) {
  return (
    <p className="flex gap-3 text-sm text-soft">
      <svg aria-hidden="true" width="28" height="20" className="shrink-0"><line x1="0" y1="10" x2="28" y2="10" stroke="var(--color-projected)" strokeWidth="2.5" strokeDasharray="6 4" /></svg>
      <span>{children}</span>
    </p>
  )
}

export function Field({ label, error, hint, children, className = '' }) {
  const id = useId()
  const noteId = `${id}-note`
  return (
    <div className={`min-w-0 ${className}`}>
      <label htmlFor={id} className="mb-1.5 block text-[15px] font-medium text-soft">{label}</label>
      {children({ id, 'aria-invalid': error ? 'true' : undefined, 'aria-describedby': error || hint ? noteId : undefined })}
      {(error || hint) && <p id={noteId} className={`mt-1 text-sm ${error ? 'text-bad' : 'text-dim'}`}>{error || hint}</p>}
    </div>
  )
}

export const TextField = ({ label, error, hint, className, onChange, ...props }) => (
  <Field {...{ label, error, hint, className }}>
    {(a) => <input className="field" {...a} {...props} onChange={(e) => onChange(e.target.value)} />}
  </Field>
)

export const SelectField = ({ label, error, hint, className, options, onChange, ...props }) => (
  <Field {...{ label, error, hint, className }}>
    {(a) => (
      <select className="field" {...a} {...props} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (typeof o === 'string' ? <option key={o}>{o}</option> : <option key={o.id} value={o.id}>{o.label}</option>))}
      </select>
    )}
  </Field>
)

/** Number box with a slider beneath it. The box accepts values the slider does not reach. */
export function SliderField({ rule, value, error, hint, onChange, prefix, suffix }) {
  const n = parseNumber(value)
  const [lo, hi] = rule.slider
  return (
    <div>
      <Field label={rule.label} error={error} hint={hint}>
        {(a) => (
          <div className="relative">
            {prefix && <span aria-hidden="true" className="absolute inset-y-0 left-3 grid place-items-center text-dim">{prefix}</span>}
            <input {...a} className="field" style={{ paddingLeft: prefix && 28, paddingRight: suffix && 64 }} inputMode="decimal" autoComplete="off" value={value} onChange={(e) => onChange(e.target.value)} />
            {suffix && <span aria-hidden="true" className="absolute inset-y-0 right-3 grid place-items-center text-dim">{suffix}</span>}
          </div>
        )}
      </Field>
      <input type="range" aria-label={`${rule.label} slider`} className="mt-1 h-6 w-full" min={lo} max={hi} step={rule.step} value={Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : lo} onChange={(e) => onChange(e.target.value)} />
    </div>
  )
}

export function Segmented({ label, options, value, onChange }) {
  return (
    <div role="group" aria-label={label} className="inline-flex max-w-full flex-wrap rounded-md border border-line bg-page p-0.5">
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={o.id === value} onClick={() => onChange(o.id)} className={`min-h-10 rounded px-3 text-[15px] font-medium ${o.id === value ? 'bg-line text-ink' : 'text-soft hover:text-ink'}`}>{o.label}</button>
      ))}
    </div>
  )
}

export function Modal({ title, onClose, children, wide = false }) {
  const ref = useRef(null)
  const titleId = useId()
  useEffect(() => {
    const dialog = ref.current
    if (!dialog.open) dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog ref={ref} aria-labelledby={titleId} onCancel={(e) => { e.preventDefault(); onClose() }} className={`m-auto max-h-[92dvh] w-[calc(100%-24px)] overflow-y-auto rounded-xl border border-[#40506e] bg-panel p-0 text-ink shadow-2xl backdrop:bg-black/65 ${wide ? 'max-w-2xl' : 'max-w-lg'}`}>
      <div className="flex items-center justify-between border-b border-line py-2 pr-2 pl-5">
        <h2 id={titleId} className="text-xl font-semibold">{title}</h2>
        <IconButton label="Close" icon={X} onClick={onClose} />
      </div>
      <div className="p-5">{children}</div>
    </dialog>
  )
}

export function ConfirmDialog({ title, action, busy, onConfirm, onClose, children }) {
  return (
    <Modal title={title} onClose={onClose}>
      <div className="text-soft">{children}</div>
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>Keep my data</Button>
        <Button variant="danger" disabled={busy} onClick={onConfirm}>{action}</Button>
      </div>
    </Modal>
  )
}

export function EmptyState({ icon: Icon, title, children, action }) {
  return (
    <div className="flex flex-col items-center px-4 py-10 text-center">
      {Icon && <Icon size={28} className="mb-3 text-dim" aria-hidden="true" />}
      <p className="text-lg font-semibold">{title}</p>
      <p className="mt-1 max-w-sm text-soft">{children}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

/** Plain data table that scrolls sideways inside its own box when it must. */
export function DataTable({ caption, columns, rows, className = '' }) {
  return (
    <div className={`overflow-x-auto ${className}`} tabIndex={0} role="region" aria-label={caption}>
      <table className="w-full border-collapse text-[15px]">
        <thead>
          <tr className="border-b border-line text-left text-sm text-dim">
            {columns.map((c) => <th key={c.key} scope="col" className={`py-2 pr-4 font-medium last:pr-0 ${c.right ? 'text-right' : ''}`}>{c.label}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.id ?? i} className="border-b border-line/60 last:border-0">
              {columns.map((c) => <td key={c.key} className={`py-2 pr-4 last:pr-0 ${c.right ? 'text-right whitespace-nowrap' : ''}`}>{c.format ? c.format(r[c.key], r) : r[c.key]}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
