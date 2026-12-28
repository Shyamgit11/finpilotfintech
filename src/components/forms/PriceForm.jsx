import { useState } from 'react'
import { useData } from '../../context/DataContext'
import { useToast } from '../../context/ToastContext'
import { checkNumber, parseNumber } from '../../lib/validation'
import { isValidDate, today } from '../../lib/dates'
import { Button, Modal, TextField } from '../ui'

/** Update every holding's price in one place, since nothing is fetched automatically. */
export function PriceForm({ onClose }) {
  const { data, save } = useData()
  const toast = useToast()
  const [prices, setPrices] = useState(() => Object.fromEntries(data.holdings.map((h) => [h.id, String(h.currentPrice)])))
  const [date, setDate] = useState(today())
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    const found = {}
    for (const h of data.holdings) {
      const problem = checkNumber(prices[h.id], { label: 'Price', max: 1e8, decimals: 4 })
      if (problem) found[h.id] = problem
    }
    if (!isValidDate(date) || date > today()) found.date = 'Enter a valid date that is not in the future.'
    setErrors(found)
    if (Object.keys(found).length) return
    setBusy(true)
    for (const h of data.holdings) {
      const ok = await save('holdings', { ...h, currentPrice: parseNumber(prices[h.id]), priceAsOf: date, sample: h.sample && parseNumber(prices[h.id]) === h.currentPrice })
      if (!ok) return setBusy(false)
    }
    toast.show('Prices updated')
    onClose()
  }
  return (
    <Modal title="Update prices" onClose={onClose} wide>
      <form noValidate onSubmit={submit}>
        <p className="mb-4 text-soft">Enter the latest price or NAV from your broker or fund statement.</p>
        <TextField label="Prices as of" type="date" max={today()} value={date} error={errors.date} onChange={setDate} className="mb-4 max-w-60" />
        <div className="grid gap-4 sm:grid-cols-2">
          {data.holdings.map((h) => <TextField key={h.id} label={h.name} inputMode="decimal" autoComplete="off" value={prices[h.id]} error={errors[h.id]} onChange={(v) => setPrices((p) => ({ ...p, [h.id]: v }))} />)}
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={busy}>Save prices</Button>
        </div>
      </form>
    </Modal>
  )
}
