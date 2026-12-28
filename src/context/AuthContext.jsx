import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { getSupabase, isSupabaseConfigured } from '../services/supabaseClient'

const AuthContext = createContext(null)
export const useAuth = () => useContext(AuthContext)

const MODE_KEY = 'finpilot:mode'
const stored = () => { try { return localStorage.getItem(MODE_KEY) } catch { return null } }
const remember = (v) => { try { v ? localStorage.setItem(MODE_KEY, v) : localStorage.removeItem(MODE_KEY) } catch { /* optional */ } }

const friendly = (e) =>
  /invalid login/i.test(e.message) ? new Error('That email and password do not match an account.')
  : /fetch/i.test(e.message) ? new Error('Could not reach the sign-in service. Check your connection and try again.')
  : e

/** Status is one of: demo, loading, signed-out, signed-in. */
export function AuthProvider({ children }) {
  const [demo, setDemo] = useState(() => !isSupabaseConfigured || stored() === 'demo')
  const [user, setUser] = useState(undefined)

  useEffect(() => {
    if (!isSupabaseConfigured) return
    let subscription
    let active = true
    getSupabase()
      .then(async (supabase) => {
        if (!active) return
        subscription = supabase.auth.onAuthStateChange((_event, session) => {
          // Token refreshes fire this too: keep the same object for the same person.
          setUser((u) => (u && u.id === session?.user?.id ? u : (session?.user ?? null)))
        }).data.subscription
      })
      .catch(() => active && setUser(null))
    return () => { active = false; subscription?.unsubscribe() }
  }, [])

  const value = useMemo(() => {
    const call = async (fn) => {
      const supabase = await getSupabase()
      const { data, error } = await fn(supabase.auth)
      if (error) throw friendly(error)
      return data
    }
    return {
      status: demo ? 'demo' : user === undefined ? 'loading' : user ? 'signed-in' : 'signed-out',
      user: demo ? null : user,
      canSignIn: isSupabaseConfigured,
      enterDemo: () => { remember('demo'); setDemo(true) },
      leaveDemo: () => { remember(null); setDemo(false) },
      signIn: (email, password) => call((a) => a.signInWithPassword({ email, password })),
      signUp: (email, password) =>
        call((a) => a.signUp({ email, password, options: { emailRedirectTo: location.origin + location.pathname } })),
      signOut: () => call((a) => a.signOut({ scope: 'local' })),
    }
  }, [demo, user])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
