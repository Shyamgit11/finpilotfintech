export const EXPENSE_CATEGORIES = [
  'Housing', 'Groceries', 'Dining out', 'Transport', 'Utilities', 'Shopping', 'Health',
  'Entertainment', 'Education', 'Insurance', 'Loan EMI', 'Travel', 'Family', 'Other',
]
export const INCOME_CATEGORIES = ['Salary', 'Freelance', 'Interest', 'Dividends', 'Rent received', 'Other income']
export const categoriesFor = (type) => (type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES)

/** Spending that is hard to change month to month. Used by the analyst. */
export const FIXED_CATEGORIES = ['Housing', 'Utilities', 'Insurance', 'Loan EMI', 'Education']

export const PAYMENT_METHODS = ['UPI', 'Credit card', 'Debit card', 'Net banking', 'Cash']

export const HOLDING_TYPES = [
  { id: 'stock', label: 'Stock', plural: 'Stocks', unit: 'Shares', price: 'price per share' },
  { id: 'mf', label: 'Mutual fund', plural: 'Mutual funds', unit: 'Units', price: 'NAV' },
  { id: 'etf', label: 'ETF', plural: 'ETFs', unit: 'Units', price: 'price per unit' },
]
export const holdingType = (id) => HOLDING_TYPES.find((t) => t.id === id) ?? HOLDING_TYPES[0]
export const ASSET_CLASSES = ['Equity', 'Debt', 'Gold', 'Hybrid', 'International']

export const ASSET_CATEGORIES = [
  'Savings account', 'Fixed deposit', 'Cash', 'EPF', 'PPF', 'NPS', 'Property', 'Vehicle', 'Gold jewellery', 'Other asset',
]
export const LIABILITY_CATEGORIES = [
  'Home loan', 'Vehicle loan', 'Education loan', 'Personal loan', 'Credit card dues', 'Other liability',
]
export const LIQUID_CATEGORIES = ['Savings account', 'Fixed deposit', 'Cash']

/** Categorical chart order. Validated for colour-blind separation on the panel colour. */
export const SERIES = ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263']
export const OTHER_COLOR = '#6b7890'
