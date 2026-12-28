import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react'
import { AlertTriangle, Check, X } from 'lucide-react'

const ToastContext = createContext(null)
export const useToast = () => useContext(ToastContext)

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const next = useRef(0)
  const dismiss = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), [])
  const show = useCallback((message, { tone = 'good', action } = {}) => {
    const id = ++next.current
    setToasts((t) => [...t.slice(-2), { id, message, tone, action }])
    setTimeout(() => dismiss(id), action || tone === 'bad' ? 8000 : 4000)
  }, [dismiss])
  const api = useMemo(() => ({ show, error: (e) => show(e?.message ?? String(e), { tone: 'bad' }) }), [show])
  return (
    <ToastContext.Provider value={api}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex flex-col items-center gap-2 sm:left-auto sm:items-end">
        {toasts.map((t) => (
          <div key={t.id} role={t.tone === 'bad' ? 'alert' : 'status'} className="pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-lg border border-[#40506e] bg-raised py-2 pr-2 pl-4 shadow-xl shadow-black/40">
            {t.tone === 'bad' ? <AlertTriangle size={18} className="shrink-0 text-bad" /> : <Check size={18} className="shrink-0 text-good" />}
            <p className="grow py-1.5 text-[15px] leading-snug">{t.message}</p>
            {t.action && (
              <button className="min-h-10 rounded-md px-3 font-semibold text-actual-soft hover:bg-line" onClick={() => { t.action.run(); dismiss(t.id) }}>{t.action.label}</button>
            )}
            <button aria-label="Dismiss message" className="grid size-10 shrink-0 place-items-center rounded-md text-soft hover:bg-line" onClick={() => dismiss(t.id)}><X size={16} /></button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}
