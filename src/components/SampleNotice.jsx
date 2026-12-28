import { useData } from '../context/DataContext'

/** Shown wherever sample holdings affect a number. */
export function SampleNotice() {
  const { data } = useData()
  if (!data.holdings.some((h) => h.sample)) return null
  return (
    <p className="mb-5 rounded-md border border-line bg-rail px-4 py-2.5 text-[15px] text-soft">
      You’re looking at sample data for a fictional household. Holding prices are made up, not market quotes. <a href="#account" className="font-medium text-actual-soft underline underline-offset-3">Start with your own data</a>
    </p>
  )
}
