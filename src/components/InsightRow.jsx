import { CircleCheck, Info, TriangleAlert } from 'lucide-react'

const TONES = {
  good: { icon: CircleCheck, color: 'text-good', label: 'Going well' },
  watch: { icon: TriangleAlert, color: 'text-warn', label: 'Worth checking' },
  info: { icon: Info, color: 'text-actual-soft', label: 'For information' },
}
export function InsightRow({ insight }) {
  const { icon: Icon, color, label } = TONES[insight.tone]
  return (
    <li className="flex gap-3 py-3.5 first:pt-0 last:pb-0">
      <Icon size={20} role="img" aria-label={label} className={`mt-0.5 shrink-0 ${color}`} />
      <div className="min-w-0">
        <p className="font-semibold">{insight.title}</p>
        <p className="mt-0.5 text-[15px] text-soft">{insight.detail}</p>
        <p className="mt-1 text-sm text-dim">Based on: {insight.basis}</p>
      </div>
    </li>
  )
}
