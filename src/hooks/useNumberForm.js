import { useMemo, useState } from 'react'
import { checkNumber, parseNumber } from '../lib/validation'

/**
 * Keeps what the user typed, and works out numbers and errors from it.
 * `values` is null while any field is invalid, so nothing is calculated from bad input.
 */
export function useNumberForm(fields, initial) {
  const [raw, setRaw] = useState(() => Object.fromEntries(Object.keys(fields).map((k) => [k, String(initial[k] ?? '')])))
  const set = (key, value) => setRaw((r) => ({ ...r, [key]: String(value) }))
  const { errors, values } = useMemo(() => {
    const errors = {}
    for (const [k, rule] of Object.entries(fields)) {
      const e = checkNumber(raw[k], rule)
      if (e) errors[k] = e
    }
    const ok = Object.keys(errors).length === 0
    return { errors, values: ok ? Object.fromEntries(Object.keys(fields).map((k) => [k, parseNumber(raw[k])])) : null }
  }, [raw, fields])
  const bind = (key) => ({ rule: fields[key], value: raw[key], error: errors[key], onChange: (v) => set(key, v) })
  return { raw, set, setAll: (v) => setRaw((r) => ({ ...r, ...Object.fromEntries(Object.entries(v).map(([k, x]) => [k, String(x)])) })), values, errors, bind }
}
