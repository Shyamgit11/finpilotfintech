import { useData } from '../../context/DataContext'
import { useToast } from '../../context/ToastContext'
import { ASSET_CLASSES, HOLDING_TYPES, holdingType } from '../../lib/constants'
import { today } from '../../lib/dates'
import { parseNumber, validateHolding } from '../../lib/validation'
import { Button, Modal, SelectField, TextField } from '../ui'
import { useRecordForm } from './useRecordForm'

export function HoldingForm({ holding, onClose }) {
  const { save } = useData()
  const toast = useToast()
  const isNew = !holding.id
  const f = useRecordForm(
    isNew
      ? { name: '', symbol: '', type: 'stock', assetClass: 'Equity', quantity: '', avgPrice: '', currentPrice: '', priceAsOf: today(), sample: false }
      : { ...holding, quantity: String(holding.quantity), avgPrice: String(holding.avgPrice), currentPrice: String(holding.currentPrice) },
    (h) => validateHolding(h),
    async (h) => {
      const currentPrice = parseNumber(h.currentPrice)
      const repriced = currentPrice !== holding.currentPrice || h.priceAsOf !== holding.priceAsOf
      const ok = await save('holdings', {
        ...h, name: h.name.trim(), symbol: h.symbol.trim().toUpperCase(), quantity: parseNumber(h.quantity), avgPrice: parseNumber(h.avgPrice), currentPrice,
        sample: Boolean(h.sample) && !repriced,
      })
      if (ok) toast.show(isNew ? 'Holding added' : 'Holding updated')
      return ok
    },
    onClose,
  )
  const kind = holdingType(f.form.type)
  return (
    <Modal title={isNew ? 'Add holding' : 'Edit holding'} onClose={onClose}>
      <form noValidate onSubmit={f.onSubmit} className="grid gap-4 sm:grid-cols-2">
        <TextField label="Name" className="sm:col-span-2" maxLength={80} autoFocus {...f.bind('name')} />
        <SelectField label="Type" options={HOLDING_TYPES} {...f.bind('type')} />
        <SelectField label="Asset class" options={ASSET_CLASSES} {...f.bind('assetClass')} />
        <TextField label="Symbol (optional)" maxLength={20} {...f.bind('symbol')} />
        <TextField label={kind.unit} inputMode="decimal" autoComplete="off" {...f.bind('quantity')} />
        <TextField label={`Average ${kind.price} (₹)`} inputMode="decimal" autoComplete="off" {...f.bind('avgPrice')} />
        <TextField label={`Current ${kind.price} (₹)`} inputMode="decimal" autoComplete="off" {...f.bind('currentPrice')} />
        <TextField label="Price as of" type="date" max={today()} hint="FinPilot does not fetch prices. Copy it from your broker or fund statement." className="sm:col-span-2" {...f.bind('priceAsOf')} />
        <div className="mt-2 flex justify-end gap-2 sm:col-span-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={f.busy}>{isNew ? 'Add holding' : 'Save changes'}</Button>
        </div>
      </form>
    </Modal>
  )
}
