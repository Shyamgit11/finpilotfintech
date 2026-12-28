import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { createLocalRepository, createSupabaseRepository } from '../services/repositories'
import { getSupabase } from '../services/supabaseClient'
import { netWorth, portfolioSummary } from '../lib/finance'
import { newId } from '../lib/id'
import { useToast } from './ToastContext'

const DataContext = createContext(null)
export const useData = () => useContext(DataContext)

/** Loads the current user's records and keeps the screen in step with storage. */
export function DataProvider({ userId, children }) {
  const toast = useToast()
  const [repo, setRepo] = useState(null)
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    setData(null)
    setError(null)
    ;(async () => {
      const r = userId ? createSupabaseRepository(await getSupabase()) : createLocalRepository()
      const loaded = await r.load()
      if (active) { setRepo(r); setData(loaded) }
    })().catch((e) => active && setError(e))
    return () => { active = false }
  }, [userId, attempt])

  /** Returns true when the change is stored. Failures are shown and nothing on screen changes. */
  const attemptWrite = useCallback(async (write, apply) => {
    try {
      await write()
      setData(apply)
      return true
    } catch (e) {
      toast.error(e)
      return false
    }
  }, [toast])

  const value = useMemo(() => {
    if (!data || !repo) return { data: null, error, retry: () => setAttempt((n) => n + 1) }
    const save = (collection, item) => {
      const row = { ...item, id: item.id ?? newId() }
      return attemptWrite(() => repo.save(collection, row), (d) => {
        const rows = d[collection]
        return { ...d, [collection]: rows.some((r) => r.id === row.id) ? rows.map((r) => (r.id === row.id ? row : r)) : [...rows, row] }
      })
    }
    const remove = async (collection, item, label) => {
      const done = await attemptWrite(() => repo.remove(collection, item.id), (d) => ({ ...d, [collection]: d[collection].filter((r) => r.id !== item.id) }))
      if (done)
        toast.show(`Deleted ${label}`, {
          action: { label: 'Undo', run: () => save(collection, item) },
        })
      return done
    }
    const portfolio = portfolioSummary(data.holdings)
    return {
      data,
      error: null,
      kind: repo.kind,
      persists: repo.persists,
      portfolio,
      position: netWorth(data.netWorthItems, portfolio.value),
      save,
      remove,
      replaceAll: (next) => attemptWrite(() => repo.replaceAll(next), () => next),
    }
  }, [data, error, repo, attemptWrite, toast])
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>
}
