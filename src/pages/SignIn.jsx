import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { Logo } from '../components/layout/Shell'
import { Button, TextField } from '../components/ui'
import { validateCredentials } from '../lib/validation'

export default function SignIn() {
  const { signIn, signUp, enterDemo } = useAuth()
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState({ email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState(null)
  const [busy, setBusy] = useState(false)
  const set = (k) => (v) => { setForm((f) => ({ ...f, [k]: v })); setErrors(({ [k]: _, ...rest }) => rest) }

  const submit = async (e) => {
    e.preventDefault()
    const found = validateCredentials(form, creating)
    setErrors(found)
    setMessage(null)
    if (Object.keys(found).length) return
    setBusy(true)
    try {
      const result = await (creating ? signUp : signIn)(form.email.trim(), form.password)
      if (creating && !result.session) setMessage({ text: `Check ${form.email.trim()} for a link to confirm your account.` })
    } catch (err) {
      setMessage({ bad: true, text: err.message })
    } finally {
      setBusy(false)
    }
  }
  return (
    <main className="grid min-h-dvh place-items-center px-4 py-10">
      <div className="w-full max-w-sm">
        <Logo />
        <h1 className="mt-10 text-[30px] leading-tight font-semibold">{creating ? 'Create your account' : 'Sign in'}</h1>
        <form noValidate onSubmit={submit} className="mt-6 space-y-4">
          <TextField label="Email" type="email" autoComplete="email" value={form.email} error={errors.email} onChange={set('email')} />
          <TextField label="Password" type="password" autoComplete={creating ? 'new-password' : 'current-password'} hint={creating ? 'At least 8 characters' : undefined} value={form.password} error={errors.password} onChange={set('password')} />
          {message && <p role={message.bad ? 'alert' : 'status'} className={message.bad ? 'text-bad' : 'text-good'}>{message.text}</p>}
          <Button type="submit" disabled={busy} className="w-full">{creating ? 'Create account' : 'Sign in'}</Button>
        </form>
        <Button variant="quiet" className="mt-2 w-full" onClick={() => { setCreating(!creating); setMessage(null); setErrors({}) }}>{creating ? 'I already have an account' : 'Create an account'}</Button>
        <div className="mt-6 border-t border-line pt-6">
          <Button variant="secondary" className="w-full" onClick={enterDemo}>Explore the demo</Button>
          <p className="mt-2 text-center text-sm text-dim">No account needed. Uses sample data.</p>
        </div>
      </div>
    </main>
  )
}
