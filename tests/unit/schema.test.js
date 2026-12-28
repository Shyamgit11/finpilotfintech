// @vitest-environment node
// Runs supabase/schema.sql in a real in-process Postgres, with Supabase's auth stubbed.
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { beforeAll, describe, expect, it } from 'vitest'
import { createSampleData, emptyData } from '../../src/data/sampleData'
import { TABLES, toRow } from '../../src/services/repositories'

const A = '00000000-0000-4000-8000-00000000000a'
const B = '00000000-0000-4000-8000-00000000000b'
const schema = readFileSync(new URL('../../supabase/schema.sql', import.meta.url), 'utf8')
const payload = (d) => JSON.stringify(Object.fromEntries(Object.entries(TABLES).map(([k, t]) => [t, d[k].map(toRow)])))
let db
const as = async (user, role = 'authenticated') => {
  await db.exec(`reset role; select set_config('app.uid', '${user}', false); set role ${role};`)
}
const count = async (t) => Number((await db.query(`select count(*) n from public.${t}`)).rows[0].n)

beforeAll(async () => {
  db = new PGlite()
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth; grant usage on schema auth to anon, authenticated;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid', true), '')::uuid $$;
    insert into auth.users values ('${A}'), ('${B}');`)
  await db.exec(schema)
  await db.exec(schema) // running it twice must be harmless
})

describe('Supabase schema', () => {
  it('stores the full sample set for one user and hides it from another', async () => {
    await as(A)
    await db.query('select public.replace_my_data($1::jsonb)', [payload(createSampleData())])
    expect(await count('holdings')).toBe(10)
    expect(await count('transactions')).toBeGreaterThan(150)
    await as(B)
    for (const t of Object.values(TABLES)) expect(await count(t)).toBe(0)
    expect((await db.query('delete from public.holdings')).affectedRows).toBe(0)
    await as(A)
    expect(await count('holdings')).toBe(10)
  })
  it('stops a user writing rows for someone else', async () => {
    await as(B)
    await expect(db.query(`insert into public.net_worth_items (user_id, kind, category, name, value) values ('${A}', 'asset', 'Cash', 'x', 1)`)).rejects.toThrow(/row-level security/)
  })
  it('blocks signed-out visitors', async () => {
    await as('', 'anon')
    await expect(count('transactions')).rejects.toThrow(/permission denied/)
  })
  it('rejects impossible values and leaves data alone when a replace fails', async () => {
    await as(A)
    await expect(db.query(`insert into public.transactions (date, type, category, description, amount) values ('2026-01-01', 'expense', 'Other', 'x', -5)`)).rejects.toThrow(/check constraint/)
    const bad = createSampleData()
    bad.holdings[0].quantity = -1
    await expect(db.query('select public.replace_my_data($1::jsonb)', [payload(bad)])).rejects.toThrow()
    expect(await count('holdings')).toBe(10)
    await db.query('select public.replace_my_data($1::jsonb)', [payload(emptyData())])
    expect(await count('holdings')).toBe(0)
  })
})
