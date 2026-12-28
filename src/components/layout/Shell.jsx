import { useEffect, useRef, useState } from 'react'
import { Calculator, ChartNoAxesCombined, CircleUserRound, FlaskConical, LayoutDashboard, Menu, ReceiptIndianRupee, Scale, Sparkles, X } from 'lucide-react'
import { IconButton } from '../ui'

export const NAV = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, group: 'Your money' },
  { id: 'expenses', label: 'Expenses', icon: ReceiptIndianRupee, group: 'Your money' },
  { id: 'portfolio', label: 'Portfolio', icon: ChartNoAxesCombined, group: 'Your money' },
  { id: 'net-worth', label: 'Net worth', icon: Scale, group: 'Your money' },
  { id: 'analyst', label: 'AI analyst', icon: Sparkles, group: 'Your money' },
  { id: 'sip', label: 'SIP calculator', icon: Calculator, group: 'What if', projected: true },
  { id: 'simulator', label: 'Simulator', icon: FlaskConical, group: 'What if', projected: true },
]

export const Logo = () => (
  <span className="flex items-center gap-2.5 text-[22px] font-semibold tracking-[-0.01em]">
    <svg viewBox="0 0 32 32" className="size-8" aria-hidden="true">
      <rect width="32" height="32" rx="7" fill="#2370cd" />
      <path d="M7 22l6-7 4 4" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M17 19l8-10" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeDasharray="2 4.5" />
    </svg>
    FinPilot
  </span>
)

function Item({ item, active, onSelect }) {
  const Icon = item.icon
  return (
    <a href={`#${item.id}`} onClick={onSelect} aria-current={active ? 'page' : undefined} className={`flex min-h-11 items-center gap-3 rounded-md px-3 font-medium ${active ? 'bg-raised text-ink' : 'text-soft hover:bg-raised/60 hover:text-ink'}`}>
      <Icon size={19} aria-hidden="true" className={active ? (item.projected ? 'text-projected' : 'text-actual') : ''} />
      {item.label}
    </a>
  )
}

function Navigation({ route, account, onSelect }) {
  return (
    <nav aria-label="Main" className="flex grow flex-col gap-6 px-3 pb-4">
      {['Your money', 'What if'].map((group) => (
        <div key={group}>
          <p className="px-3 pb-1.5 text-sm text-dim">{group}</p>
          {NAV.filter((n) => n.group === group).map((n) => <Item key={n.id} item={n} active={route === n.id} onSelect={onSelect} />)}
        </div>
      ))}
      <div className="mt-auto border-t border-line pt-3">
        <Item item={{ id: 'account', label: 'Account and data', icon: CircleUserRound }} active={route === 'account'} onSelect={onSelect} />
        <p className="px-3 pt-1 text-sm break-words text-dim">{account}</p>
      </div>
    </nav>
  )
}

export function Shell({ route, account, children }) {
  const [open, setOpen] = useState(false)
  const drawer = useRef(null)
  useEffect(() => {
    const d = drawer.current
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[236px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col overflow-y-auto border-r border-line bg-rail lg:flex">
        <div className="px-5 pt-6 pb-7"><Logo /></div>
        <Navigation route={route} account={account} />
      </aside>
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-rail py-1.5 pr-2 pl-4 lg:hidden">
        <Logo />
        <IconButton label="Open menu" icon={Menu} aria-expanded={open} onClick={() => setOpen(true)} />
      </header>
      <dialog ref={drawer} aria-label="Menu" onClose={() => setOpen(false)} onClick={(e) => e.target === drawer.current && setOpen(false)} className="m-0 h-dvh max-h-none w-72 max-w-[85vw] border-r border-line bg-rail p-0 text-ink backdrop:bg-black/65">
        <div className="flex min-h-full flex-col">
          <div className="flex items-center justify-between py-1.5 pr-2 pl-4"><Logo /><IconButton label="Close menu" icon={X} onClick={() => setOpen(false)} /></div>
          <div className="flex grow pt-4"><Navigation route={route} account={account} onSelect={() => setOpen(false)} /></div>
        </div>
      </dialog>
      <main className="min-w-0 px-4 py-6 sm:px-6 lg:px-9 lg:py-8"><div className="mx-auto max-w-[1240px]">{children}</div></main>
    </div>
  )
}
