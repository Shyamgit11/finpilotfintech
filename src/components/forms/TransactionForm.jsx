import { useData } from '../../context/DataContext'
import { useToast } from '../../context/ToastContext'
import { categoriesFor, PAYMENT_METHODS } from '../../lib/constants'
import { today } from '../../lib/dates'
import { parseNumber, validateTransaction } from '../../lib/validation'
import { Button, Modal, Segmented, SelectField, TextField } from '../ui'
import { useRecordForm } from './useRecordForm'

export function TransactionForm({ transaction, onClose }) {
  const { save } = useData()
  const toast = useToast()
  const isNew = !transaction.id
  const f = useRecordForm(
    isNew ? { type: 'expense', amount: '', description: '', category: 'Groceries', date: today(), method: 'UPI' } : { ...transaction, amount: String(transaction.amount) },
    (t) => validateTransaction(t),
    async (t) => {
      const ok = await save('transactions', { ...t, description: t.description.trim(), amount: parseNumber(t.amount) })
      if (ok) toast.show(isNew ? 'Transaction added' : 'Transaction updated')
      return ok
    },
    onClose,
  )
  return (
    <Modal title={isNew ? 'Add transaction' : 'Edit transaction'} onClose={onClose}>
      <form noValidate onSubmit={f.onSubmit} className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Segmented label="Type" value={f.form.type} options={[{ id: 'expense', label: 'Expense' }, { id: 'income', label: 'Income' }]}
            onChange={(type) => type !== f.form.type && f.setForm((x) => ({ ...x, type, category: categoriesFor(type)[0] }))} />
        </div>
        <TextField label="Amount (₹)" inputMode="decimal" autoComplete="off" autoFocus {...f.bind('amount')} />
        <TextField label="Date" type="date" max={today()} {...f.bind('date')} />
        <TextField label="Description" className="sm:col-span-2" maxLength={80} {...f.bind('description')} />
        <SelectField label="Category" options={categoriesFor(f.form.type)} {...f.bind('category')} />
        <SelectField label="Paid by" options={PAYMENT_METHODS} {...f.bind('method')} />
        <div className="mt-2 flex justify-end gap-2 sm:col-span-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={f.busy}>{isNew ? 'Add transaction' : 'Save changes'}</Button>
        </div>
      </form>
    </Modal>
  )
}
