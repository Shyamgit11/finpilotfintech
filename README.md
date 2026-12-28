# FinPilot

[Live demo](https://shyamgit11.github.io/finpilotfintech/)

A personal finance and investment dashboard for Indian households. Track income, spending, holdings and net worth in rupees, ask an analyst what the numbers say, and test SIP and investment plans.

It opens in a working demo mode with sample data. No account or API key is needed. Add a Supabase project to turn on sign-in and cloud storage.

![Dashboard](docs/screenshots/dashboard.png)

## Features

| Module | What it does |
| --- | --- |
| Dashboard | Net worth, income, expenses, savings rate and portfolio value, with a period picker, cash flow and category charts |
| Expenses | Add, edit, delete (with undo) and categorise transactions. Search, filter and export to CSV |
| Portfolio | Stocks, mutual funds and ETFs with allocation by type or asset class, gains, and a bulk price update |
| Net worth | Assets minus liabilities, with the portfolio included automatically and monthly snapshots for history |
| AI analyst | Spending insights, savings suggestions and a portfolio summary, each showing the figures behind it. Answers questions about your records |
| SIP calculator | Future value of a monthly investment, or the SIP needed for a goal, with inflation and a year-by-year table |
| Simulator | Compares up to four plans with a starting amount, yearly step-up and a one-time market fall, plus a return and duration grid |

Also included: JSON backup and restore, input validation on every form, keyboard-friendly dialogs, table versions of time-based charts, and layouts tested from 360 px to 1440 px.

### What is real and what is not

- **FinPilot does not fetch market prices.** Holdings are valued at prices you type in, shown with the date you entered.
- **Sample prices are made up.** They are round numbers, labelled “Sample price”, and are not quotes.
- **Projections look different from records.** Anything hypothetical has a dashed border and dashed lines. Recorded figures are solid.
- **The built-in analyst is a rule engine**, not a language model. It runs in the browser. An optional Supabase function can send questions, with totals only, to Claude.
- FinPilot gives general information, not investment, tax or legal advice.

## Screenshots

| Portfolio | Simulator |
| --- | --- |
| ![Portfolio](docs/screenshots/portfolio.png) | ![Simulator](docs/screenshots/simulator.png) |
| **SIP calculator** | **AI analyst** |
| ![SIP calculator](docs/screenshots/sip-calculator.png) | ![Analyst](docs/screenshots/analyst.png) |
| **Expenses** | **Net worth** |
| ![Expenses](docs/screenshots/expenses.png) | ![Net worth](docs/screenshots/net-worth.png) |

<p>
  <img src="docs/screenshots/mobile-dashboard.png" width="240" alt="Dashboard on a phone">
  <img src="docs/screenshots/mobile-portfolio.png" width="240" alt="Portfolio on a phone">
  <img src="docs/screenshots/mobile-add-transaction.png" width="240" alt="Add transaction form on a phone">
</p>

## Technology

React 19, Vite, Tailwind CSS 4, Recharts 3, Supabase (Auth, Postgres, optional Edge Function), Lucide icons, Vitest, Playwright, PGlite.

## Architecture

```
src/
  lib/         Pure logic: finance, dates, validation, formatting, analyst rules
  data/        Sample household
  services/    Storage: demo (browser) and Supabase repositories behind one interface
  context/     Sign-in, records and messages
  components/  UI kit, charts, forms and layout
  pages/       One file per module
supabase/
  schema.sql             Tables, constraints, row level security
  functions/analyst/     Optional Edge Function that calls Claude
tests/
  unit/        Calculations, analyst, storage, and schema.sql run in real Postgres
  e2e/         Browser tests for demo mode and signed-in mode
```

```mermaid
flowchart LR
  Pages --> Context[Data context]
  Pages --> Lib[Finance and analyst logic]
  Context --> Demo[Demo repository] --> Browser[(Browser storage)]
  Context --> Cloud[Supabase repository] --> DB[(Postgres with row level security)]
  Pages -. optional .-> Fn[Edge Function] -.-> Claude
```

Pages never talk to storage directly. A change is written first and shown only once it is stored, so the screen never claims a save that failed.

### Calculations

| Figure | Formula |
| --- | --- |
| Savings rate | (income − expenses) ÷ income |
| Net worth | assets + portfolio value − liabilities |
| Unrealised gain | quantity × (current price − average price) |
| SIP future value | P × ((1 + i)ⁿ − 1) ÷ i × (1 + i), invested at the start of each month |
| Value in today’s money | future value ÷ (1 + inflation)^years |

The monthly return `i` is the annual rate ÷ 12 by default, as in most SIP calculators. You can switch to the effective annual rate (CAGR). ₹10,000 a month at 12% for 10 years gives ₹23,23,391.

## Installation

You need Node.js 20.19 or later.

```bash
git clone https://github.com/Shyamgit11/finpilotfintech.git
cd finpilotfintech
npm install
npm run dev
```

Open the address that Vite prints. You are in demo mode, and changes are saved in that browser.

| Command | Purpose |
| --- | --- |
| `npm run build` | Production build in `dist/` |
| `npm test` | Unit and database tests |
| `npm run test:e2e` | Browser tests. Run `npx playwright install chromium` once first |

### Connect Supabase

1. Create a project at [supabase.com](https://supabase.com).
2. Run `supabase/schema.sql` in the SQL editor.
3. Copy the example file with `cp .env.example .env.local`, then add your project URL and publishable (anon) key.
4. In Authentication, set the Site URL to your app’s address so confirmation emails link back to it.
5. Restart `npm run dev`. A sign-in page appears.

The publishable key is meant to be public, and row level security protects the data. Never put a `service_role` key in a `VITE_` variable.

### Optional: answer questions with Claude

```bash
supabase functions deploy analyst
supabase secrets set ANTHROPIC_API_KEY=... ALLOWED_ORIGIN=https://your-site.example
```

Then set `VITE_ENABLE_AI_ANALYST=true` and rebuild. The API key stays on the server. The function accepts signed-in users only and receives totals, not transaction descriptions or account names. It has no per-user rate limit, so set a spending limit on your API account before opening sign-ups.

## Deployment

`.github/workflows/deploy.yml` tests every push and publishes `main` to GitHub Pages. In the repository, open **Settings → Pages** and set the source to **GitHub Actions**. To deploy with Supabase, add the `VITE_` values as repository variables.

The app uses relative paths and hash links, so `dist/` also works on Vercel, Netlify or any static host without extra configuration.

## Future improvements

- Import bank and broker statements
- Delayed market prices and mutual fund NAVs from a licensed source, with timestamps
- XIRR from dated purchases
- Budgets and savings goals
- Password reset and social sign-in
- Capital gains estimates by holding period

## Licence

[MIT](LICENSE)
