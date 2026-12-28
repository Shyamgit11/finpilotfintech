import { useRef, useState } from 'react'
import { Copy, Database, Download, FilePlus2, LogIn, LogOut, RotateCcw, Upload } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useData } from '../context/DataContext'
import { useToast } from '../context/ToastContext'
import { Button, ConfirmDialog, PageHeader, Panel } from '../components/ui'
import { createSampleData, emptyData } from '../data/sampleData'
import { makeBackup, readBackup } from '../lib/backup'
import { download } from '../lib/csv'
import { today } from '../lib/dates'

const Row = ({ title, children, action }) => (
  <li className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4 first:pt-0 last:pb-0">
    <div className="max-w-xl min-w-0 basis-64 grow"><p className="font-semibold">{title}</p><p className="text-soft">{children}</p></div>
    {action}
  </li>
)

export default function Account() {
  const auth = useAuth()
  const store = useData()
  const toast = useToast()
  const file = useRef(null)
  const [pending, setPending] = useState(null)
  const [busy, setBusy] = useState(false)
  const demo = auth.status === 'demo'
  const ready = Boolean(store.data)

  const backup = async () => {
    const text = makeBackup(store.data)
    if (!__EMBEDDED__) return download(`finpilot-backup-${today()}.json`, text, 'application/json')
    try {
      await navigator.clipboard.writeText(text)
      toast.show('Backup copied. Paste it into a .json file to keep it.')
    } catch {
      toast.error('Your browser blocked copying.')
    }
  }
  const openFile = async (e) => {
    const chosen = e.target.files[0]
    e.target.value = ''
    if (!chosen) return
    try {
      const data = readBackup(await chosen.text())
      setPending({ title: 'Restore this backup?', action: 'Replace my data', done: 'Backup restored', make: () => data })
    } catch (err) {
      toast.error(err)
    }
  }
  const confirm = async () => {
    setBusy(true)
    const ok = await store.replaceAll(pending.make())
    setBusy(false)
    if (ok) toast.show(pending.done)
    setPending(null)
  }
  const signOut = () => auth.signOut().catch(toast.error)

  return (
    <>
      <PageHeader title="Account and data" />
      <div className="max-w-3xl space-y-5">
        <Panel title="Where your data lives">
          <ul className="divide-y divide-line/60">
            {demo
              ? <Row title="Demo mode" action={auth.canSignIn && <Button icon={LogIn} onClick={auth.leaveDemo}>Sign in</Button>}>
                  {store.persists === false
                    ? 'This browser blocks storage, so changes last only until you close the page.'
                    : 'Your records are saved in this browser only. Clearing site data removes them.'}
                </Row>
              : <Row title={auth.user?.email ?? 'Signed in'} action={<Button variant="secondary" icon={LogOut} onClick={signOut}>Sign out</Button>}>Your records are stored in Supabase and only your account can read them.</Row>}
            {!auth.canSignIn && <Row title="Accounts and sync are off" action={<Database size={22} className="text-dim" aria-hidden="true" />}>To turn them on, add your Supabase URL and publishable key to <code>.env.local</code> and run <code>supabase/schema.sql</code>. The README has the steps.</Row>}
          </ul>
        </Panel>
        {store.error && <Panel title="Your records did not load" actions={<Button variant="secondary" onClick={store.retry}>Try again</Button>}><p className="text-soft">{store.error.message}</p></Panel>}
        <Panel title="Your data">
          <ul className="divide-y divide-line/60">
            <Row title="Start empty" action={<Button variant="secondary" icon={FilePlus2} disabled={!ready} onClick={() => setPending({ title: 'Start empty?', action: 'Clear everything', done: 'All records cleared', make: emptyData })}>Start empty</Button>}>Clear every record and enter your own.</Row>
            <Row title="Sample data" action={<Button variant="secondary" icon={RotateCcw} disabled={!ready} onClick={() => setPending({ title: 'Load sample data?', action: 'Replace my data', done: 'Sample data loaded', make: () => createSampleData() })}>Load sample data</Button>}>A fictional Bengaluru household with a year of transactions.</Row>
            <Row title="Backup" action={<Button variant="secondary" icon={__EMBEDDED__ ? Copy : Download} disabled={!ready} onClick={backup}>{__EMBEDDED__ ? 'Copy backup' : 'Download backup'}</Button>}>All your records in one JSON file. It is not encrypted.</Row>
            <Row title="Restore" action={<><input ref={file} type="file" accept="application/json,.json" aria-label="Backup file" className="hidden" onChange={openFile} /><Button variant="secondary" icon={Upload} disabled={!ready} onClick={() => file.current.click()}>Choose backup file</Button></>}>Every row is checked before anything is replaced.</Row>
          </ul>
        </Panel>
      </div>
      {pending && <ConfirmDialog title={pending.title} action={pending.action} busy={busy} onConfirm={confirm} onClose={() => setPending(null)}>This replaces all transactions, holdings, net worth items, snapshots and scenarios. It cannot be undone, so save a backup first if you need one.</ConfirmDialog>}
    </>
  )
}
