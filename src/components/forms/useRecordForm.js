import { useState } from 'react'

/** Shared behaviour of the add and edit dialogs: validate, save once, close on success. */
export function useRecordForm(initial, validate, submit, onClose) {
  const [form, setForm] = useState(initial)
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const set = (key) => (value) => {
    setForm((f) => ({ ...f, [key]: value }))
    setErrors(({ [key]: _, ...rest }) => rest)
  }
  const onSubmit = async (e) => {
    e.preventDefault()
    const found = validate(form)
    setErrors(found)
    if (Object.keys(found).length) {
      const formEl = e.currentTarget
      requestAnimationFrame(() => formEl.querySelector('[aria-invalid="true"]')?.focus())
      return
    }
    setBusy(true)
    const saved = await submit(form)
    if (saved) onClose()
    else setBusy(false)
  }
  return { form, setForm, errors, busy, onSubmit, bind: (key) => ({ value: form[key], error: errors[key], onChange: set(key) }) }
}
