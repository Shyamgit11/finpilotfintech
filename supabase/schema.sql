-- FinPilot schema. Run once in the Supabase SQL editor. Safe to run again.
-- Each row belongs to one user, and row level security enforces that.

create table if not exists public.transactions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date        date not null,
  type        text not null check (type in ('income', 'expense')),
  category    text not null check (length(category) between 1 and 40),
  description text not null check (length(description) between 1 and 80),
  amount      double precision not null check (amount > 0 and amount <= 1e11),
  method      text not null default 'UPI',
  created_at  timestamptz not null default now()
);

create table if not exists public.holdings (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name          text not null check (length(name) between 1 and 80),
  symbol        text not null default '',
  type          text not null check (type in ('stock', 'mf', 'etf')),
  asset_class   text not null,
  quantity      double precision not null check (quantity > 0),
  avg_price     double precision not null check (avg_price > 0),
  -- Typed in by the user. FinPilot does not fetch market prices.
  current_price double precision not null check (current_price >= 0),
  price_as_of   date not null,
  sample        boolean not null default false,
  created_at    timestamptz not null default now()
);

create table if not exists public.net_worth_items (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind          text not null check (kind in ('asset', 'liability')),
  category      text not null,
  name          text not null check (length(name) between 1 and 80),
  value         double precision not null check (value >= 0 and value <= 1e11),
  interest_rate double precision check (interest_rate between 0 and 100),
  created_at    timestamptz not null default now()
);

create table if not exists public.net_worth_snapshots (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  month       text not null check (month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  assets      double precision not null check (assets >= 0),
  liabilities double precision not null check (liabilities >= 0),
  created_at  timestamptz not null default now(),
  unique (user_id, month)
);

create table if not exists public.scenarios (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name          text not null check (length(name) between 1 and 40),
  lump_sum      double precision not null default 0 check (lump_sum >= 0),
  monthly       double precision not null default 0 check (monthly >= 0),
  annual_pct    double precision not null,
  years         integer not null check (years between 1 and 50),
  step_up_pct   double precision not null default 0,
  inflation_pct double precision not null default 0,
  fall_pct      double precision not null default 0,
  fall_year     integer not null default 0,
  convention    text not null default 'nominal' check (convention in ('nominal', 'effective')),
  created_at    timestamptz not null default now()
);

create index if not exists transactions_user_date on public.transactions (user_id, date desc);
create index if not exists holdings_user on public.holdings (user_id);
create index if not exists net_worth_items_user on public.net_worth_items (user_id);
create index if not exists scenarios_user on public.scenarios (user_id);

do $$
declare t text;
begin
  foreach t in array array['transactions', 'holdings', 'net_worth_items', 'net_worth_snapshots', 'scenarios'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "Owners only" on public.%I', t);
    execute format(
      'create policy "Owners only" on public.%I for all to authenticated
         using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- Swap all of the caller's data in one transaction (used by "Load sample data",
-- "Start empty" and "Restore backup"). Runs with the caller's own rights, so
-- the policies above still apply.
create or replace function public.replace_my_data(payload jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'Sign in first' using errcode = '42501'; end if;

  delete from public.transactions        where user_id = me;
  delete from public.holdings            where user_id = me;
  delete from public.net_worth_items     where user_id = me;
  delete from public.net_worth_snapshots where user_id = me;
  delete from public.scenarios           where user_id = me;

  insert into public.transactions (id, date, type, category, description, amount, method)
    select id, date, type, category, description, amount, coalesce(method, 'UPI')
    from jsonb_populate_recordset(null::public.transactions, payload -> 'transactions');
  insert into public.holdings (id, name, symbol, type, asset_class, quantity, avg_price, current_price, price_as_of, sample)
    select id, name, coalesce(symbol, ''), type, asset_class, quantity, avg_price, current_price, price_as_of, coalesce(sample, false)
    from jsonb_populate_recordset(null::public.holdings, payload -> 'holdings');
  insert into public.net_worth_items (id, kind, category, name, value, interest_rate)
    select id, kind, category, name, value, interest_rate
    from jsonb_populate_recordset(null::public.net_worth_items, payload -> 'net_worth_items');
  insert into public.net_worth_snapshots (id, month, assets, liabilities)
    select id, month, assets, liabilities
    from jsonb_populate_recordset(null::public.net_worth_snapshots, payload -> 'net_worth_snapshots');
  insert into public.scenarios (id, name, lump_sum, monthly, annual_pct, years, step_up_pct, inflation_pct, fall_pct, fall_year, convention)
    select id, name, lump_sum, monthly, annual_pct, years, step_up_pct, inflation_pct, fall_pct, fall_year, convention
    from jsonb_populate_recordset(null::public.scenarios, payload -> 'scenarios');
end $$;

revoke all on function public.replace_my_data(jsonb) from public, anon;
grant execute on function public.replace_my_data(jsonb) to authenticated;
