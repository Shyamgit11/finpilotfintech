/**
 * The built-in analyst. It works offline with fixed rules over the user's own
 * records, so each statement can be traced to a number. It never predicts
 * markets and never recommends a security.
 */
import { addMonths, formatMonth, inMonths, monthOf, monthRange, today } from './dates'
import { cashflow, groupTotals, netWorth, portfolioSummary, sum } from './finance'
import { FIXED_CATEGORIES, LIQUID_CATEGORIES } from './constants'
import { inr, inrShort, pct } from './format'

const STALE_DAYS = 30
const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000)

/** Every figure the analyst is allowed to talk about, in one object. */
export function buildFacts(data, now = today()) {
  const current = monthOf(now)
  const lastComplete = addMonths(current, -1)
  const hasComplete = inMonths(data.transactions, [lastComplete]).length > 0
  // A part-finished month compared with full ones would show false savings.
  const month = hasComplete ? lastComplete : current
  const rows = inMonths(data.transactions, [month])
  const expenses = rows.filter((t) => t.type === 'expense')

  const priorMonths = monthRange(addMonths(month, -1), 3).filter((m) => inMonths(data.transactions, [m]).length > 0)
  const priorExpenses = inMonths(data.transactions, priorMonths).filter((t) => t.type === 'expense')
  const priorAverage = Object.fromEntries(
    groupTotals(priorExpenses, 'category').map((g) => [g.name, g.value / priorMonths.length]),
  )
  const categories = groupTotals(expenses, 'category').map((g) => ({
    ...g,
    usual: priorMonths.length ? (priorAverage[g.name] ?? 0) : null,
    change: priorMonths.length ? g.value - (priorAverage[g.name] ?? 0) : null,
  }))

  const averageMonths = [...priorMonths, month]
  const averageExpenses = cashflow(inMonths(data.transactions, averageMonths)).expenses / averageMonths.length

  const portfolio = portfolioSummary(data.holdings)
  const position = netWorth(data.netWorthItems, portfolio.value)
  const liquid = sum(data.netWorthItems.filter((i) => i.kind === 'asset' && LIQUID_CATEGORIES.includes(i.category)).map((i) => i.value))
  const debts = data.netWorthItems.filter((i) => i.kind === 'liability' && i.value > 0)

  return {
    month,
    monthLabel: formatMonth(month, 'long'),
    monthComplete: hasComplete,
    comparisonMonths: priorMonths.length,
    cash: cashflow(rows),
    categories,
    largest: [...expenses].filter((t) => ![...FIXED_CATEGORIES, 'Family', 'Health'].includes(t.category)).sort((a, b) => b.amount - a.amount)[0] ?? null,
    fixed: sum(expenses.filter((t) => FIXED_CATEGORIES.includes(t.category)).map((t) => t.amount)),
    averageExpenses,
    liquid,
    runwayMonths: averageExpenses > 0 ? liquid / averageExpenses : null,
    debts,
    portfolio,
    classes: groupTotals(portfolio.rows, 'assetClass', 'value'),
    position,
    stale: data.holdings.filter((h) => daysBetween(h.priceAsOf, now) > STALE_DAYS),
    hasSamplePrices: data.holdings.some((h) => h.sample),
  }
}

/** Interest cost for one year if the balance stayed the same. */
const yearlyInterest = (d) => (d.value * (d.interestRate ?? 0)) / 100

export function generateInsights(facts) {
  const out = []
  const add = (area, tone, title, detail, basis) => out.push({ id: `${area}-${out.length}`, area, tone, title, detail, basis })
  const { cash, categories, portfolio, monthLabel } = facts
  const partial = facts.monthComplete ? '' : ' so far'

  if (cash.expenses > 0) {
    const top = categories[0]
    add('spending', 'info', `${top.name} is your largest cost`,
      `You spent ${inr(top.value)} on ${top.name.toLowerCase()} in ${monthLabel}${partial}, ${pct(top.share, 0)} of all spending.`,
      `${inr(top.value)} of ${inr(cash.expenses)}`)

    const compared = `the average of the ${facts.comparisonMonths} month${facts.comparisonMonths === 1 ? '' : 's'} before`
    if (facts.monthComplete && facts.comparisonMonths > 0) {
      categories
        .filter((c) => c.change >= 1000 && c.usual > 0 && c.change / c.usual >= 0.15)
        .sort((a, b) => b.change - a.change)
        .slice(0, 2)
        .forEach((c) =>
          add('spending', 'watch', `${c.name} rose by ${inr(c.change)}`,
            `${c.name} came to ${inr(c.value)}, up ${pct((c.change / c.usual) * 100, 0)} on ${compared}.`,
            `${inr(c.value)} against a usual ${inr(c.usual)}`))
      const drop = [...categories].filter((c) => c.change <= -1000).sort((a, b) => a.change - b.change)[0]
      if (drop)
        add('spending', 'good', `${drop.name} fell by ${inr(-drop.change)}`,
          `You spent ${inr(drop.value)}, below ${compared}.`, `${inr(drop.value)} against a usual ${inr(drop.usual)}`)
    }
    add('spending', 'info', `${pct((facts.fixed / cash.expenses) * 100, 0)} of spending is hard to change`,
      `Housing, bills, insurance, education and loan EMIs took ${inr(facts.fixed)}. The other ${inr(cash.expenses - facts.fixed)} is where changes are easier.`,
      `${inr(facts.fixed)} fixed, ${inr(cash.expenses - facts.fixed)} flexible`)
    if (facts.largest)
      add('spending', 'info', `Biggest flexible payment: ${facts.largest.description}`,
        `This one ${facts.largest.category.toLowerCase()} payment was ${inr(facts.largest.amount)}.`,
        `${pct((facts.largest.amount / cash.expenses) * 100, 0)} of the month’s spending`)
  }

  if (portfolio.rows.length > 0 && portfolio.value > 0) {
    add('portfolio', portfolio.gain >= 0 ? 'good' : 'watch',
      `Your portfolio is ${portfolio.gain >= 0 ? 'above' : 'below'} cost by ${inrShort(Math.abs(portfolio.gain))}`,
      `${portfolio.rows.length} holding${portfolio.rows.length === 1 ? '' : 's'} cost ${inr(portfolio.invested)} and are worth ${inr(portfolio.value)} at the prices ${facts.hasSamplePrices ? 'in the sample data' : 'you entered'}. This is an unrealised, simple return and does not account for how long you held them.`,
      `${portfolio.gain >= 0 ? '+' : ''}${pct(portfolio.gainPct)} on cost`)
    const biggest = [...portfolio.rows].sort((a, b) => b.weight - a.weight)[0]
    const singleStock = biggest.type === 'stock'
    const limit = singleStock ? 15 : 30
    add('portfolio', biggest.weight > limit ? 'watch' : 'info',
      `${biggest.name} is ${pct(biggest.weight, 0)} of the portfolio`,
      biggest.weight > limit
        ? `A large position means one ${singleStock ? 'company' : 'fund'} has a big say in your result. Check that this weight is deliberate.`
        : `This is your largest position. It is below the ${limit}% level at which FinPilot flags a single ${singleStock ? 'stock' : 'fund'}.`,
      `${inr(biggest.value)} of ${inr(portfolio.value)}`)
    const mix = facts.classes
    add('portfolio', mix.length === 1 ? 'watch' : 'info',
      mix.length === 1 ? `Everything is in ${mix[0].name.toLowerCase()}` : `${mix[0].name} makes up ${pct(mix[0].share, 0)}`,
      mix.length === 1
        ? 'With one asset class, all your holdings may rise and fall together.'
        : `The mix is ${mix.map((c) => `${c.name.toLowerCase()} ${pct(c.share, 0)}`).join(', ')}. Mutual funds and ETFs count under the class you chose for them.`,
      `${mix.length} asset class${mix.length === 1 ? '' : 'es'}`)
    if (facts.stale.length)
      add('portfolio', 'watch', `${facts.stale.length} price${facts.stale.length === 1 ? ' is' : 's are'} over ${STALE_DAYS} days old`,
        `Update ${facts.stale.slice(0, 3).map((h) => h.name).join(', ')}${facts.stale.length > 3 ? ' and others' : ''} for a current value.`,
        'FinPilot does not fetch market prices')
  }

  if (cash.savingsRate != null) {
    const r = cash.savingsRate
    add('savings', r >= 20 ? 'good' : 'watch',
      r >= 0 ? `You kept ${pct(r, 0)} of your income` : `You spent ${inr(-cash.savings)} more than you earned`,
      r >= 20
        ? `That is ${inr(cash.savings)} in ${monthLabel}${partial}, above the common 20% rule of thumb.`
        : `Income was ${inr(cash.income)} and spending was ${inr(cash.expenses)}. Reaching the common 20% rule of thumb needs ${inr(cash.income * 0.2 - cash.savings)} more a month.`,
      `${inr(cash.income)} in, ${inr(cash.expenses)} out`)
  }
  if (facts.runwayMonths != null) {
    const m = facts.runwayMonths
    const target = facts.averageExpenses * 6
    add('savings', m >= 6 ? 'good' : 'watch', `Your accessible savings cover ${m.toFixed(1)} months`,
      m >= 6
        ? 'Savings, deposits and cash cover at least six months of typical spending, a common emergency fund target.'
        : `A common emergency fund target is six months of spending, about ${inr(target)}. You are ${inr(target - facts.liquid)} short of that.`,
      `${inr(facts.liquid)} ÷ ${inr(facts.averageExpenses)} a month`)
  }
  const costly = [...facts.debts].filter((d) => (d.interestRate ?? 0) >= 15).sort((a, b) => b.interestRate - a.interestRate)[0]
  if (costly)
    add('savings', 'watch', `${costly.name} costs ${pct(costly.interestRate, 0)} a year`,
      `Held at ${inr(costly.value)} for a year, that is about ${inr(yearlyInterest(costly))} in simple interest. Paying down the most expensive debt first reduces interest fastest.`,
      `${inr(costly.value)} × ${pct(costly.interestRate, 0)}`)
  const flexible = categories.filter((c) => !FIXED_CATEGORIES.includes(c.name) && c.name !== 'Family' && c.name !== 'Health')[0]
  if (flexible && flexible.value >= 1000 && facts.monthComplete)
    add('savings', 'info', `Cutting ${flexible.name.toLowerCase()} by 15% frees ${inr(flexible.value * 0.15)} a month`,
      `${flexible.name} is your largest flexible category at ${inr(flexible.value)}. Over a year the same cut adds up to ${inr(flexible.value * 0.15 * 12)}, before any growth.`,
      `15% of ${inr(flexible.value)}`)
  return out
}

export const SUGGESTED_QUESTIONS = [
  'Where did my money go?',
  'What changed from usual?',
  'How long would my savings last?',
  'How is my portfolio split?',
  'Which debt costs the most?',
  'Can I afford ₹50,000?',
]

/** Reads '₹50,000', '1.5 lakh' or '2 crore' out of a question. */
export function amountIn(question) {
  const m = question.toLowerCase().match(/(\d[\d,]*\.?\d*)\s*(crores?|cr|lakhs?|lacs?|l|thousand|k)?\b/)
  if (!m) return null
  const unit = m[2] ?? ''
  const scale = unit.startsWith('c') ? 1e7 : unit.startsWith('l') ? 1e5 : unit === 'k' || unit === 'thousand' ? 1e3 : 1
  const v = Number(m[1].replace(/,/g, '')) * scale
  return Number.isFinite(v) && v > 0 ? v : null
}

/** Answers a fixed set of topics from the facts, and says so when it cannot. */
export function answerQuestion(question, facts) {
  const q = question.toLowerCase()
  const has = (...words) => words.some((w) => q.includes(w))
  const noSpend = 'There are no expenses recorded for the last month yet. Add some in Expenses and ask again.'
  const { cash, categories, portfolio, position } = facts

  if (has('should i buy', 'should i sell', 'which stock', 'which fund', 'best fund', 'best stock', 'predict', 'will the market', 'recommend'))
    return 'I can’t recommend or predict investments. I can describe what you hold: ask how your portfolio is split, or what your largest holding is.'
  if (has('afford', 'can i spend', 'can i buy')) {
    const amount = amountIn(q)
    if (!amount) return 'Include an amount, for example “Can I afford ₹50,000?”'
    if (facts.liquid <= 0) return 'Add your savings account, deposits or cash in Net worth first, so there is something to compare the amount with.'
    if (amount > facts.liquid) return `${inr(amount)} is more than the ${inr(facts.liquid)} you have in savings, deposits and cash.`
    const left = facts.liquid - amount
    const months = facts.averageExpenses > 0 ? left / facts.averageExpenses : null
    const wait = cash.savings > 0 ? ` At last month’s savings of ${inr(cash.savings)}, it would take about ${Math.ceil(amount / cash.savings)} month${Math.ceil(amount / cash.savings) === 1 ? '' : 's'} to set the amount aside.` : ''
    return `You have the cash: ${inr(amount)} would leave ${inr(left)} in accessible savings${months == null ? '' : `, or ${months.toFixed(1)} months of typical spending. A common target is six`}.${wait}`
  }
  if (has('debt', 'loan', 'emi', 'owe', 'interest', 'liabilit')) {
    if (!facts.debts.length) return 'You have no liabilities recorded in Net worth.'
    const rated = facts.debts.filter((d) => d.interestRate != null).sort((a, b) => b.interestRate - a.interestRate)
    const total = `You owe ${inr(position.liabilities)} in total.`
    return rated.length
      ? `${total} The highest rate is on ${rated[0].name}: ${pct(rated[0].interestRate)} on ${inr(rated[0].value)}, about ${inr(yearlyInterest(rated[0]))} a year if the balance stays the same.`
      : `${total} Add interest rates in Net worth to compare their cost.`
  }
  if (has('emergency', 'runway', 'last if', 'savings last', 'how long')) {
    if (facts.runwayMonths == null) return noSpend
    return `${inr(facts.liquid)} in savings, deposits and cash covers ${facts.runwayMonths.toFixed(1)} months at your typical spending of ${inr(facts.averageExpenses)} a month.`
  }
  if (has('portfolio', 'holding', 'invest', 'allocation', 'stock', 'fund', 'etf')) {
    if (!portfolio.rows.length) return 'You have no holdings yet. Add one in Portfolio.'
    if (portfolio.value <= 0) return 'Your holdings have no current value. Update their prices in Portfolio.'
    const top = [...portfolio.rows].sort((a, b) => b.weight - a.weight)[0]
    return `Your holdings are worth ${inr(portfolio.value)}: ${facts.classes.map((c) => `${c.name.toLowerCase()} ${pct(c.share, 0)}`).join(', ')}. The largest is ${top.name} at ${pct(top.weight, 0)}. Values use ${facts.hasSamplePrices ? 'sample prices' : 'the prices you entered'}, not live quotes.`
  }
  if (has('net worth', 'worth', 'assets'))
    return `Your net worth is ${inr(position.net)}: ${inr(position.assets)} in assets, including your portfolio, minus ${inr(position.liabilities)} owed.`
  if (has('change', 'usual', 'increase', 'rise', 'rose', 'compare')) {
    if (!facts.comparisonMonths || !facts.monthComplete) return 'I need at least two full months of transactions to compare.'
    const up = categories.filter((c) => c.change >= 500).sort((a, b) => b.change - a.change).slice(0, 3)
    return up.length
      ? `In ${facts.monthLabel}, the largest rises against your recent average were ${up.map((c) => `${c.name} (+${inr(c.change)})`).join(', ')}.`
      : `Nothing rose by more than ₹500 in ${facts.monthLabel} against your recent average.`
  }
  if (has('saving', 'save', 'savings rate')) {
    if (cash.savingsRate == null) return 'There is no income recorded for the last month, so I can’t work out a savings rate.'
    return `You kept ${inr(cash.savings)} of ${inr(cash.income)} in ${facts.monthLabel}, a savings rate of ${pct(cash.savingsRate)}.`
  }
  const named = categories.find((c) => q.includes(c.name.toLowerCase().split(' ')[0]))
  if (named) return `You spent ${inr(named.value)} on ${named.name.toLowerCase()} in ${facts.monthLabel}, ${pct(named.share, 0)} of your spending.`
  if (has('income', 'earn', 'salary')) return `You recorded ${inr(cash.income)} of income in ${facts.monthLabel}.`
  if (has('money go', 'spend', 'spent', 'expense', 'most', 'cost')) {
    if (!categories.length) return noSpend
    return `You spent ${inr(cash.expenses)} in ${facts.monthLabel}. The top categories were ${categories.slice(0, 3).map((c) => `${c.name} (${inr(c.value)})`).join(', ')}.`
  }
  return 'I can’t answer that from your records. I can cover spending, savings, debts, net worth, your portfolio, or whether you could afford a given amount.'
}

/** Totals only: no descriptions, account names or transaction rows leave the app. */
export function factsForModel(facts) {
  return {
    currency: 'INR',
    month: facts.monthLabel,
    monthComplete: facts.monthComplete,
    income: facts.cash.income,
    expenses: facts.cash.expenses,
    savingsRatePct: facts.cash.savingsRate,
    categories: facts.categories.map(({ name, value, usual }) => ({ name, value, usualMonthly: usual == null ? null : Math.round(usual) })),
    averageMonthlyExpenses: Math.round(facts.averageExpenses),
    accessibleSavings: facts.liquid,
    netWorth: facts.position.net,
    debts: facts.debts.map((d) => ({ category: d.category, outstanding: d.value, interestRatePct: d.interestRate })),
    portfolio: {
      invested: facts.portfolio.invested,
      value: facts.portfolio.value,
      pricesAre: 'entered by hand, not live',
      byAssetClass: facts.classes.map(({ name, share }) => ({ name, sharePct: Math.round(share) })),
      largestHoldingPct: facts.portfolio.rows.length ? Math.round(Math.max(...facts.portfolio.rows.map((r) => r.weight))) : null,
    },
  }
}
