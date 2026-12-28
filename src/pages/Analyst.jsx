import { useMemo, useState } from 'react'
import { SendHorizontal, Sparkles } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useData } from '../context/DataContext'
import { InsightRow } from '../components/InsightRow'
import { SampleNotice } from '../components/SampleNotice'
import { Button, EmptyState, PageHeader, Panel } from '../components/ui'
import { answerQuestion, buildFacts, generateInsights, SUGGESTED_QUESTIONS } from '../lib/analyst'
import { askModel } from '../services/aiAnalyst'
import { isAiAnalystEnabled } from '../services/supabaseClient'

const AREAS = [
  { id: 'spending', title: 'Spending', empty: 'Add expenses to see where your money goes.' },
  { id: 'savings', title: 'Savings suggestions', empty: 'Add income, savings and debts to get suggestions.' },
  { id: 'portfolio', title: 'Portfolio summary', empty: 'Add holdings to see a summary.' },
]

export default function Analyst() {
  const { status } = useAuth()
  const { data } = useData()
  const [question, setQuestion] = useState('')
  const [log, setLog] = useState([])
  const [busy, setBusy] = useState(false)
  const facts = useMemo(() => buildFacts(data), [data])
  const insights = useMemo(() => generateInsights(facts), [facts])
  const useModel = isAiAnalystEnabled && status === 'signed-in'

  const ask = async (text) => {
    const q = text.trim()
    if (!q || busy) return
    setQuestion('')
    let entry = { q, a: answerQuestion(q, facts), by: 'Built-in rules' }
    if (useModel) {
      setBusy(true)
      try {
        entry = { q, a: await askModel(q, facts), by: 'Claude, from your totals. Check important figures.' }
      } catch {
        entry.by = 'Built-in rules. The AI model could not be reached.'
      }
      setBusy(false)
    }
    setLog((l) => [entry, ...l].slice(0, 10))
  }

  return (
    <>
      <PageHeader title="AI financial analyst">
        {facts.cash.expenses > 0 || facts.cash.income > 0 ? `Reviewing ${facts.monthLabel}${facts.monthComplete ? ', your last full month' : ' so far'}. ` : ''}
        {useModel ? 'Insights use built-in rules. Questions go to Claude with your totals only.' : 'Insights come from built-in rules that run in your browser. Nothing is sent anywhere.'}
      </PageHeader>
      <SampleNotice />
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="space-y-5">
          {AREAS.map((area) => {
            const list = insights.filter((i) => i.area === area.id)
            return (
              <Panel key={area.id} title={area.title}>
                {list.length ? <ul className="divide-y divide-line/60">{list.map((i) => <InsightRow key={i.id} insight={i} />)}</ul> : <p className="text-soft">{area.empty}</p>}
              </Panel>
            )
          })}
        </div>
        <Panel title="Ask about your money" className="order-first xl:sticky xl:top-8 xl:order-none">
          <form onSubmit={(e) => { e.preventDefault(); ask(question) }} className="flex gap-2">
            <input className="field" aria-label="Your question" placeholder="Can I afford ₹50,000?" maxLength={300} value={question} onChange={(e) => setQuestion(e.target.value)} />
            <Button type="submit" aria-label="Ask" icon={SendHorizontal} disabled={busy || !question.trim()} />
          </form>
          <div className="mt-3 flex flex-wrap gap-2">
            {SUGGESTED_QUESTIONS.map((q) => <button key={q} type="button" disabled={busy} onClick={() => ask(q)} className="min-h-10 rounded-full border border-line px-3.5 text-[15px] text-soft hover:border-[#40506e] hover:text-ink">{q}</button>)}
          </div>
          <div aria-live="polite" className="mt-5 space-y-4 border-t border-line pt-4">
            {busy && <p className="text-soft">Working on it</p>}
            {log.map((e, i) => (
              <div key={log.length - i} data-testid="answer"><p className="font-semibold">{e.q}</p><p className="mt-1 whitespace-pre-line text-soft">{e.a}</p><p className="mt-1 text-sm text-dim">{e.by}</p></div>
            ))}
            {!log.length && !busy && <EmptyState icon={Sparkles} title="Pick a question">Answers come from the figures you recorded.</EmptyState>}
          </div>
        </Panel>
      </div>
      <p className="mt-6 max-w-3xl text-sm text-dim">General information about your own records, not investment, tax or legal advice. For decisions about money, consider a SEBI-registered investment adviser.</p>
    </>
  )
}
