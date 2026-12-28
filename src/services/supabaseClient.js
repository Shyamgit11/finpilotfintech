const url = import.meta.env.VITE_SUPABASE_URL?.trim()
const key = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim()

const isPlaceholder = !url || !key || url.includes('your-project-ref') || key.startsWith('your-')
const isValidUrl = /^https?:\/\/[^\s]+$/.test(url ?? '')

/** Without real credentials the whole app runs in demo mode. */
export const isSupabaseConfigured = !isPlaceholder && isValidUrl
export const isAiAnalystEnabled = isSupabaseConfigured && import.meta.env.VITE_ENABLE_AI_ANALYST === 'true'

let client
/** The SDK is only downloaded when a project is configured. */
export async function getSupabase() {
  if (!isSupabaseConfigured) throw new Error('Supabase is not configured.')
  client ??= import('@supabase/supabase-js').then(({ createClient }) => createClient(url, key))
  return client
}
