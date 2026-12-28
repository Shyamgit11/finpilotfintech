import { getSupabase } from './supabaseClient'
import { factsForModel } from '../lib/analyst'

/** Calls the `analyst` Edge Function. The model's API key lives on the server only. */
export async function askModel(question, facts) {
  const supabase = await getSupabase()
  const { data, error } = await supabase.functions.invoke('analyst', { body: { question, facts: factsForModel(facts) } })
  if (error || !data?.answer) throw new Error('The AI model did not answer.')
  return data.answer
}
