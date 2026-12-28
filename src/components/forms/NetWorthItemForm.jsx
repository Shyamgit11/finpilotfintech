import { useData } from '../../context/DataContext'
import { useToast } from '../../context/ToastContext'
import { ASSET_CATEGORIES, LIABILITY_CATEGORIES } from '../../lib/constants'
import { parseNumber, validateNetWorthItem } from '../../lib/validation'
import { Button, Modal, SelectField, TextField } from '../ui'
import { useRecordForm } from './useRecordForm'

export function NetWorthItemForm({ item, onClose }) {
  const { save } = useData()
  const toast = useToast()
  const isNew = !item.id
  const owed = item.kind === 'liability'
  const categories = owed ? LIABILITY_CATEGORIES : ASSET_CATEGORIES
  const noun = owed ? 'liability' : 'asset'
  const f = useRecordForm(
    isNew ? { kind: item.kind, category: categories[0], name: '', value: '', interestRate: '' } : { ...item, value: String(item.value), interestRate: item.interestRate == null ? '' : String(item.interestRate) },
    validateNetWorthItem,
    async (i) => {
      const rate = owed && i.interestRate.trim() !== '' ? parseNumber(i.interestRate) : null
      const ok = await save('netWorthItems', { ...i, name: i.name.trim(), value: parseNumber(i.value), interestRate: rate })
      if (ok) toast.show(isNew ? `${owed ? 'Liability' : 'Asset'} added` : `${owed ? 'Liability' : 'Asset'} updated`)
      return ok
    },
    onClose,
  )
  return (
    <Modal title={`${isNew ? 'Add' : 'Edit'} ${noun}`} onClose={onClose}>
      <form noValidate onSubmit={f.onSubmit} className="grid gap-4">
        <TextField label="Name" maxLength={80} autoFocus {...f.bind('name')} />
        <SelectField label="Category" options={categories} {...f.bind('category')} />
        <TextField label={owed ? 'Outstanding amount (₹)' : 'Current value (₹)'} inputMode="decimal" autoComplete="off" {...f.bind('value')} />
        {owed && <TextField label="Interest rate, % a year (optional)" inputMode="decimal" autoComplete="off" {...f.bind('interestRate')} />}
        <div className="mt-2 flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={f.busy}>{isNew ? `Add ${noun}` : 'Save changes'}</Button>
        </div>
      </form>
    </Modal>
  )
}
