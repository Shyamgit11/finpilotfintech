import { Component, lazy, Suspense } from 'react'
import { AuthProvider, useAuth } from './context/AuthContext'
import { DataProvider, useData } from './context/DataContext'
import { ToastProvider } from './context/ToastContext'
import { NAV, Shell } from './components/layout/Shell'
import { Button } from './components/ui'
import { useRoute } from './hooks/useRoute'
import SignIn from './pages/SignIn'

const PAGES = {
  dashboard: lazy(() => import('./pages/Dashboard')),
  expenses: lazy(() => import('./pages/Expenses')),
  portfolio: lazy(() => import('./pages/Portfolio')),
  'net-worth': lazy(() => import('./pages/NetWorth')),
  analyst: lazy(() => import('./pages/Analyst')),
  sip: lazy(() => import('./pages/SipCalculator')),
  simulator: lazy(() => import('./pages/Simulator')),
  account: lazy(() => import('./pages/Account')),
}
const ROUTES = [...NAV.map((n) => n.id), 'account']

const Loading = () => <p role="status" className="py-24 text-center text-soft">Loading your records</p>
const Problem = ({ title, message, action, onAction }) => (
  <div role="alert" className="mx-auto max-w-md py-24 text-center">
    <h1 className="text-2xl font-semibold">{title}</h1>
    <p className="mt-2 mb-5 text-soft">{message}</p>
    <Button onClick={onAction}>{action}</Button>
  </div>
)

class ErrorBoundary extends Component {
  state = { error: null }
  static getDerivedStateFromError(error) { return { error } }
  render() {
    if (!this.state.error) return this.props.children
    return <Problem title="This page stopped working" message="Your saved records are not affected. Reload to try again." action="Reload" onAction={() => window.location.reload()} />
  }
}

function Workspace() {
  const auth = useAuth()
  const { data, error, retry } = useData()
  const route = useRoute(ROUTES)
  const Page = PAGES[route]
  const account = auth.status === 'demo' ? 'Demo mode, saved in this browser' : auth.user?.email
  return (
    <Shell route={route} account={account}>
      <ErrorBoundary key={route}>
        {error && route !== 'account'
          ? <Problem title="Your records did not load" message={error.message} action="Try again" onAction={retry} />
          : !data && route !== 'account' ? <Loading /> : <Suspense fallback={<Loading />}><Page /></Suspense>}
      </ErrorBoundary>
    </Shell>
  )
}

function Gate() {
  const { status, user } = useAuth()
  if (status === 'loading') return <Loading />
  if (status === 'signed-out') return <SignIn />
  return <DataProvider key={user?.id ?? 'demo'} userId={user?.id}><Workspace /></DataProvider>
}

export default function App() {
  return <ErrorBoundary><ToastProvider><AuthProvider><Gate /></AuthProvider></ToastProvider></ErrorBoundary>
}
