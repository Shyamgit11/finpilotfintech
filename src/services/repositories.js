import { createSampleData, emptyData } from '../data/sampleData'

/** App collection name -> database table. Both repositories share this shape. */
export const TABLES = {
  transactions: 'transactions',
  holdings: 'holdings',
  netWorthItems: 'net_worth_items',
  snapshots: 'net_worth_snapshots',
  scenarios: 'scenarios',
}
const STORAGE_KEY = 'finpilot:v1'

const isData = (d) => d && Object.keys(TABLES).every((k) => Array.isArray(d[k]))

/** Demo mode: everything stays in this browser. */
export function createLocalRepository(storage = safeStorage()) {
  let data = null
  const write = () => {
    try {
      storage?.setItem(STORAGE_KEY, JSON.stringify(data))
    } catch {
      throw new Error('This browser’s storage is full or blocked, so the change was not saved.')
    }
  }
  /** Change the data, and put it back if it cannot be written. */
  const commit = (next) => {
    const previous = data
    data = next
    try {
      write()
    } catch (e) {
      data = previous
      throw e
    }
  }
  return {
    kind: 'demo',
    persists: Boolean(storage),
    async load() {
      try {
        const saved = JSON.parse(storage?.getItem(STORAGE_KEY) ?? 'null')
        if (isData(saved)) data = saved
      } catch {
        /* unreadable data is replaced by the sample below */
      }
      if (!data) {
        data = createSampleData()
        try { write() } catch { /* still usable for this visit */ }
      }
      return data
    },
    async save(collection, row) {
      const rows = data[collection]
      const exists = rows.some((r) => r.id === row.id)
      commit({ ...data, [collection]: exists ? rows.map((r) => (r.id === row.id ? row : r)) : [...rows, row] })
    },
    async remove(collection, id) {
      commit({ ...data, [collection]: data[collection].filter((r) => r.id !== id) })
    },
    async replaceAll(next) {
      commit(next)
    },
  }
}

function safeStorage() {
  try {
    const s = globalThis.localStorage
    s.setItem('finpilot:test', '1')
    s.removeItem('finpilot:test')
    return s
  } catch {
    return null
  }
}

const snake = (s) => s.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`)
const camel = (s) => s.replace(/_([a-z])/g, (_, c) => c.toUpperCase())
const mapKeys = (row, fn) => Object.fromEntries(Object.entries(row).map(([k, v]) => [fn(k), v]))
const HIDDEN = new Set(['user_id', 'created_at', 'updated_at'])
export const toRow = (item) => mapKeys(item, snake)
export const fromRow = (row) => mapKeys(Object.fromEntries(Object.entries(row).filter(([k]) => !HIDDEN.has(k))), camel)

const PAGE = 1000

/** Signed-in mode. Row level security limits every query to the current user. */
export function createSupabaseRepository(supabase) {
  const run = async (query) => {
    const { data, error } = await query
    if (error) throw new Error(friendly(error))
    return data
  }
  const loadTable = async (table) => {
    const rows = []
    // PostgREST caps a response, so read long histories in pages.
    for (let from = 0; ; from += PAGE) {
      const page = await run(supabase.from(table).select('*').order('id').range(from, from + PAGE - 1))
      rows.push(...page)
      if (page.length < PAGE) return rows.map(fromRow)
    }
  }
  return {
    kind: 'cloud',
    persists: true,
    async load() {
      const names = Object.keys(TABLES)
      const lists = await Promise.all(names.map((n) => loadTable(TABLES[n])))
      return { ...emptyData(), ...Object.fromEntries(names.map((n, i) => [n, lists[i]])) }
    },
    async save(collection, row) {
      await run(supabase.from(TABLES[collection]).upsert(toRow(row)))
    },
    async remove(collection, id) {
      await run(supabase.from(TABLES[collection]).delete().eq('id', id))
    },
    /** Runs as one database transaction, so a failure leaves existing data alone. */
    async replaceAll(next) {
      const payload = Object.fromEntries(Object.entries(TABLES).map(([k, t]) => [t, next[k].map(toRow)]))
      await run(supabase.rpc('replace_my_data', { payload }))
    },
  }
}

function friendly(error) {
  if (error.code === '42P01' || error.code === 'PGRST205') return 'The database tables are missing. Run supabase/schema.sql in your project.'
  if (error.code === '42501') return 'You do not have permission to change this record. Sign in again.'
  if (/fetch/i.test(error.message ?? '')) return 'Could not reach the database. Check your connection and try again.'
  return error.message || 'The database rejected the request.'
}
