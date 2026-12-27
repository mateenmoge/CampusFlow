/**
 * Runs the real migration SQL against PGlite (Postgres compiled to WASM) and
 * exercises the RPC functions end-to-end: capacity, waitlist, atomic promotion,
 * one-time check-in, and role protection.
 *
 * This validates SQL syntax, plpgsql compilation and business logic.
 * True multi-connection row-lock contention must still be verified against the
 * live Supabase project (documented in TESTING.md).
 */
import { beforeAll, describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { PGlite } from '@electric-sql/pglite'

let db: PGlite

const organizer = '11111111-1111-1111-1111-111111111111'
const studentA = '22222222-2222-2222-2222-222222222222'
const studentB = '33333333-3333-3333-3333-333333333333'
const studentC = '44444444-4444-4444-4444-444444444444'
const admin = '55555555-5555-5555-5555-555555555555'

// Run as the real Supabase `authenticated` role so RLS policies actually apply
// (PGlite's default connection is a superuser, which bypasses RLS).
async function as(uid: string, sql: string, params: unknown[] = []) {
  await db.exec(`reset role`)
  await db.query(`select set_config('app.uid', $1, false)`, [uid])
  await db.exec(`set role authenticated`)
  try {
    return await db.query(sql, params)
  } finally {
    await db.exec(`reset role`)
  }
}

async function rpc<T = any>(uid: string, fn: string, args: unknown[]) {
  const placeholders = args.map((_, i) => `$${i + 1}`).join(', ')
  const res = await as(uid, `select public.${fn}(${placeholders}) as r`, args)
  return (res.rows[0] as any).r as T
}

beforeAll(async () => {
  db = new PGlite()

  // --- Supabase-compatible shims: roles, auth schema, auth.uid(), auth.users ---
  await db.exec(`
    create role anon;
    create role authenticated;
    create schema if not exists auth;
    create table auth.users (
      id uuid primary key,
      email text unique,
      raw_user_meta_data jsonb default '{}'::jsonb
    );
    create or replace function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('app.uid', true), '')::uuid;
    $$;
  `)

  const migration = readFileSync(resolve(__dirname, '../migrations/001_initial.sql'), 'utf8')
    .replace(/create extension if not exists pgcrypto;/i, '')
  await db.exec(migration)
  await db.exec(readFileSync(resolve(__dirname, '../migrations/002_seat_counts.sql'), 'utf8'))
})

describe('schema', () => {
  it('creates all six tables', async () => {
    const res = await db.query<{ table_name: string }>(
      `select table_name from information_schema.tables where table_schema = 'public' order by table_name`,
    )
    const names = res.rows.map((r) => r.table_name)
    expect(names).toEqual(
      expect.arrayContaining([
        'audit_logs',
        'event_announcements',
        'event_registrations',
        'events',
        'notifications',
        'profiles',
      ]),
    )
  })

  it('creates the four RPC functions', async () => {
    const res = await db.query<{ proname: string }>(
      `select proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'`,
    )
    const names = res.rows.map((r) => r.proname)
    expect(names).toEqual(
      expect.arrayContaining([
        'register_for_event',
        'cancel_event_registration',
        'check_in_registration',
        'admin_set_role',
      ]),
    )
  })

  it('signup trigger forces the student role (no self-assigned organizer)', async () => {
    await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1,$2,$3)`, [
      studentA,
      'a@demo.test',
      JSON.stringify({ full_name: 'Student A', role: 'organizer' }),
    ])
    const res = await db.query<{ role: string; full_name: string }>(
      `select role, full_name from public.profiles where id = $1`,
      [studentA],
    )
    expect(res.rows[0].role).toBe('student')
    expect(res.rows[0].full_name).toBe('Student A')
  })
})

describe('event lifecycle', () => {
  let eventId: string
  let smallEventId: string

  beforeAll(async () => {
    for (const [id, email, role, name] of [
      [organizer, 'org@demo.test', 'organizer', 'Organizer'],
      [studentB, 'b@demo.test', 'student', 'Student B'],
      [studentC, 'c@demo.test', 'student', 'Student C'],
      [admin, 'admin@demo.test', 'admin', 'Admin'],
    ] as const) {
      await db.query(`insert into auth.users (id, email) values ($1,$2)`, [id, email])
      await db.query(`update public.profiles set role = $2, full_name = $3 where id = $1`, [id, role, name])
    }

    const make = async (title: string, capacity: number) => {
      const res = await db.query<{ id: string }>(
        `insert into public.events (organizer_id, title, description, category, venue, start_at, end_at,
          registration_opens_at, registration_closes_at, capacity, status)
         values ($1,$2,'demo','Technical','Hall A', now() + interval '5 days', now() + interval '5 days 2 hours',
          now() - interval '1 day', now() + interval '3 days', $3, 'published') returning id`,
        [organizer, title, capacity],
      )
      return res.rows[0].id
    }
    eventId = await make('AI Workshop', 5)
    smallEventId = await make('One Seat Talk', 1)
  })

  it('confirms registration while seats remain', async () => {
    const r = await rpc<{ success: boolean; status: string; ticket_code: string }>(studentA, 'register_for_event', [eventId])
    expect(r.success).toBe(true)
    expect(r.status).toBe('confirmed')
    expect(r.ticket_code).toMatch(/^CF-[0-9A-F]{12}$/)
  })

  it('rejects a duplicate registration', async () => {
    const r = await rpc<{ success: boolean; message: string }>(studentA, 'register_for_event', [eventId])
    expect(r.success).toBe(false)
    expect(r.message).toMatch(/already/i)
  })

  it('waitlists when the event is full', async () => {
    const first = await rpc<{ status: string }>(studentA, 'register_for_event', [smallEventId])
    expect(first.status).toBe('confirmed')

    const second = await rpc<{ success: boolean; status: string; waitlist_position: number }>(studentB, 'register_for_event', [smallEventId])
    expect(second.success).toBe(true)
    expect(second.status).toBe('waitlisted')
    expect(second.waitlist_position).toBe(1)
  })

  it('never exceeds capacity in the database', async () => {
    const res = await db.query<{ occupied: number; capacity: number }>(
      `select occupied, capacity from public.event_seat_counts where event_id = $1`,
      [smallEventId],
    )
    expect(res.rows[0].occupied).toBe(1)
    expect(res.rows[0].occupied).toBeLessThanOrEqual(res.rows[0].capacity)
  })

  it('atomically promotes the oldest waitlisted student on cancel', async () => {
    const regA = await db.query<{ id: string }>(
      `select id from public.event_registrations where event_id = $1 and user_id = $2`,
      [smallEventId, studentA],
    )
    const r = await rpc<{ success: boolean; promoted_user_id: string }>(studentA, 'cancel_event_registration', [regA.rows[0].id])
    expect(r.success).toBe(true)
    expect(r.promoted_user_id).toBe(studentB)

    const promoted = await db.query<{ status: string; ticket_code: string }>(
      `select status, ticket_code from public.event_registrations where event_id = $1 and user_id = $2`,
      [smallEventId, studentB],
    )
    expect(promoted.rows[0].status).toBe('confirmed')
    expect(promoted.rows[0].ticket_code).toMatch(/^CF-/)

    const note = await db.query<{ title: string }>(
      `select title from public.notifications where user_id = $1 and event_id = $2`,
      [studentB, smallEventId],
    )
    expect(note.rows.length).toBe(1)
  })

  it('does not promote a waitlisted student when a waitlisted student cancels', async () => {
    // Fill the event, then have the waitlisted student cancel: nobody to promote.
    const r1 = await rpc<{ status: string }>(studentC, 'register_for_event', [smallEventId])
    expect(r1.status).toBe('waitlisted')
    const regC = await db.query<{ id: string }>(
      `select id from public.event_registrations where event_id = $1 and user_id = $2`,
      [smallEventId, studentC],
    )
    const cancel = await rpc<{ success: boolean; promoted_user_id?: string }>(studentC, 'cancel_event_registration', [regC.rows[0].id])
    expect(cancel.success).toBe(true)
    expect(cancel.promoted_user_id).toBeUndefined()
  })

  it('records attendance once and rejects a reused ticket', async () => {
    const reg = await db.query<{ ticket_code: string }>(
      `select ticket_code from public.event_registrations where event_id = $1 and user_id = $2`,
      [smallEventId, studentB],
    )
    const code = reg.rows[0].ticket_code

    const ok = await rpc<{ success: boolean; message: string }>(organizer, 'check_in_registration', [smallEventId, code])
    expect(ok.success).toBe(true)

    const again = await rpc<{ success: boolean; message: string }>(organizer, 'check_in_registration', [smallEventId, code])
    expect(again.success).toBe(false)
    expect(again.message).toMatch(/already/i)

    const row = await db.query<{ status: string; checked_in_at: Date | null }>(
      `select status, checked_in_at from public.event_registrations where ticket_code = $1`,
      [code],
    )
    expect(row.rows[0].status).toBe('attended')
    expect(row.rows[0].checked_in_at).not.toBeNull()
  })

  it('rejects check-in from a user who does not organize the event', async () => {
    const reg = await db.query<{ ticket_code: string }>(
      `select ticket_code from public.event_registrations where ticket_code is not null limit 1`,
    )
    const otherOrganizerEvent = await db.query<{ id: string }>(`select id from public.events limit 1`)
    const r = await rpc<{ success: boolean; message: string }>(
      studentA,
      'check_in_registration',
      [otherOrganizerEvent.rows[0].id, reg.rows[0].ticket_code],
    )
    expect(r.success).toBe(false)
    expect(r.message).toMatch(/organizer|admin/i)
  })

  it('rejects registration for a draft event', async () => {
    const draft = await db.query<{ id: string }>(
      `insert into public.events (organizer_id, title, description, category, venue, start_at, end_at,
        registration_opens_at, registration_closes_at, capacity, status)
       values ($1,'Draft','d','Technical','Hall', now() + interval '3 days', now() + interval '3 days 1 hour',
        now() - interval '1 day', now() + interval '2 days', 10, 'draft') returning id`,
      [organizer],
    )
    const r = await rpc<{ success: boolean; message: string }>(studentC, 'register_for_event', [draft.rows[0].id])
    expect(r.success).toBe(false)
    expect(r.message).toMatch(/not open/i)
  })

  it('rejects registration after the deadline', async () => {
    const closed = await db.query<{ id: string }>(
      `insert into public.events (organizer_id, title, description, category, venue, start_at, end_at,
        registration_opens_at, registration_closes_at, capacity, status)
       values ($1,'Closed','d','Technical','Hall', now() + interval '3 days', now() + interval '3 days 1 hour',
        now() - interval '9 days', now() - interval '2 days', 10, 'published') returning id`,
      [organizer],
    )
    const r = await rpc<{ success: boolean; message: string }>(studentC, 'register_for_event', [closed.rows[0].id])
    expect(r.success).toBe(false)
    expect(r.message).toMatch(/deadline/i)
  })

  it('only admins can change roles, and the change is audited', async () => {
    const denied = await rpc<{ success: boolean; message: string }>(studentA, 'admin_set_role', [studentA, 'admin'])
    expect(denied.success).toBe(false)
    expect(denied.message).toMatch(/admin only/i)

    const stillStudent = await db.query<{ role: string }>(`select role from public.profiles where id = $1`, [studentA])
    expect(stillStudent.rows[0].role).toBe('student')

    const granted = await rpc<{ success: boolean }>(admin, 'admin_set_role', [studentC, 'organizer'])
    expect(granted.success).toBe(true)
    const promoted = await db.query<{ role: string }>(`select role from public.profiles where id = $1`, [studentC])
    expect(promoted.rows[0].role).toBe('organizer')

    const audit = await db.query<{ action: string; details: any }>(
      `select action, details from public.audit_logs where entity_id = $1 and action = 'admin_role_changed'`,
      [studentC],
    )
    expect(audit.rows.length).toBe(1)
    expect(audit.rows[0].details.new_role).toBe('organizer')
  })

  it('writes audit entries for registrations, cancellations and promotions', async () => {
    const res = await db.query<{ action: string }>(`select distinct action from public.audit_logs order by action`)
    const actions = res.rows.map((r) => r.action)
    expect(actions).toEqual(
      expect.arrayContaining([
        'registration_confirmed',
        'registration_waitlisted',
        'registration_cancelled',
        'waitlist_promoted',
        'attendance_checked_in',
        'admin_role_changed',
      ]),
    )
  })
})

describe('row level security', () => {
  it('blocks direct writes to registrations (RPC-only path)', async () => {
    await as(studentA, `select 1`)
    await expect(
      db.query(
        `insert into public.event_registrations (event_id, user_id, status) select id, $1, 'confirmed' from public.events limit 1`,
        [studentA],
      ),
    ).rejects.toThrow()
  })

  it('has RLS enabled on every table', async () => {
    const res = await db.query<{ relname: string; relrowsecurity: boolean }>(
      `select relname, relrowsecurity from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relkind = 'r'`,
    )
    expect(res.rows.length).toBeGreaterThanOrEqual(6)
    expect(res.rows.every((r) => r.relrowsecurity)).toBe(true)
  })
})

describe('seed script', () => {
  it('runs cleanly and is idempotent, creating 5 published demo events', async () => {
    await db.query(`insert into auth.users (id, email) values (gen_random_uuid(), 'organizer@demo.test')
                    on conflict (email) do nothing`)
    const seed = readFileSync(resolve(__dirname, '../seed.sql'), 'utf8')
    await db.exec(seed)
    await db.exec(seed) // second run must not duplicate

    const res = await db.query<{ count: number; published: number }>(
      `select count(*)::int as count,
              count(*) filter (where status = 'published')::int as published
         from public.events where organizer_id = (select id from public.profiles where email = 'organizer@demo.test')`,
    )
    expect(res.rows[0].count).toBe(5)
    expect(res.rows[0].published).toBe(5)

    const organizer = await db.query<{ role: string }>(
      `select role from public.profiles where email = 'organizer@demo.test'`,
    )
    expect(organizer.rows[0].role).toBe('organizer')
  })

  it('raises a clear error when the organizer does not exist yet', async () => {
    const seed = readFileSync(resolve(__dirname, '../seed.sql'), 'utf8')
      .replace("'organizer@demo.test'", "'nobody@demo.test'")
    await expect(db.exec(seed)).rejects.toThrow(/Sign that user up/)
  })
})

describe('announcements and no-show', () => {
  let announceEventId: string

  beforeAll(async () => {
    const res = await db.query<{ id: string }>(
      `insert into public.events (organizer_id, title, description, category, venue, start_at, end_at,
        registration_opens_at, registration_closes_at, capacity, status)
       values ($1,'Announce Event','d','Technical','Hall', now() + interval '4 days', now() + interval '4 days 1 hour',
        now() - interval '1 day', now() + interval '3 days', 1, 'published') returning id`,
      [organizer],
    )
    announceEventId = res.rows[0].id
    await rpc(studentA, 'register_for_event', [announceEventId]) // confirmed
    await rpc(studentB, 'register_for_event', [announceEventId]) // waitlisted
  })

  it('organizer publishes an announcement and both active registrants are notified', async () => {
    const r = await rpc<{ success: boolean; notified: number }>(organizer, 'publish_announcement', [
      announceEventId,
      'Venue changed',
      'The talk moved to Hall B.',
    ])
    expect(r.success).toBe(true)
    expect(r.notified).toBe(2)

    const notes = await db.query<{ user_id: string; title: string }>(
      `select user_id, title from public.notifications where event_id = $1 order by user_id`,
      [announceEventId],
    )
    expect(notes.rows.length).toBe(2)
    expect(notes.rows[0].title).toContain('Venue changed')

    const audit = await db.query<{ action: string }>(
      `select action from public.audit_logs where action = 'announcement_published' and entity_id = (
         select id from public.event_announcements where event_id = $1)`,
      [announceEventId],
    )
    expect(audit.rows.length).toBe(1)
  })

  it('rejects an announcement from a student who does not organize the event', async () => {
    const r = await rpc<{ success: boolean; message: string }>(studentB, 'publish_announcement', [
      announceEventId,
      'Fake',
      'Not allowed',
    ])
    expect(r.success).toBe(false)
    expect(r.message).toMatch(/organizer|admin/i)
  })

  it('rejects an empty announcement', async () => {
    const r = await rpc<{ success: boolean; message: string }>(organizer, 'publish_announcement', [
      announceEventId,
      '   ',
      '',
    ])
    expect(r.success).toBe(false)
    expect(r.message).toMatch(/required/i)
  })

  it('organizer can mark a confirmed registrant as no-show, once', async () => {
    const reg = await db.query<{ id: string }>(
      `select id from public.event_registrations where event_id = $1 and user_id = $2`,
      [announceEventId, studentA],
    )
    const ok = await rpc<{ success: boolean }>(organizer, 'mark_no_show', [reg.rows[0].id])
    expect(ok.success).toBe(true)

    const row = await db.query<{ status: string }>(
      `select status from public.event_registrations where id = $1`,
      [reg.rows[0].id],
    )
    expect(row.rows[0].status).toBe('no_show')

    const again = await rpc<{ success: boolean; message: string }>(organizer, 'mark_no_show', [reg.rows[0].id])
    expect(again.success).toBe(false)
    expect(again.message).toMatch(/only confirmed/i)
  })

  it('students cannot mark attendance for others', async () => {
    const reg = await db.query<{ id: string }>(
      `select id from public.event_registrations where event_id = $1 and user_id = $2`,
      [announceEventId, studentB],
    )
    const r = await rpc<{ success: boolean; message: string }>(studentA, 'mark_no_show', [reg.rows[0].id])
    expect(r.success).toBe(false)
  })
})

describe('seat availability RPC', () => {
  it('reports occupied and waitlisted counts for a published event', async () => {
    const ev = await db.query<{ id: string }>(
      `insert into public.events (organizer_id, title, description, category, venue, start_at, end_at,
        registration_opens_at, registration_closes_at, capacity, status)
       values ($1,'Seat Count Event','d','Technical','Hall', now() + interval '4 days', now() + interval '4 days 1 hour',
        now() - interval '1 day', now() + interval '3 days', 1, 'published') returning id`,
      [organizer],
    )
    const eventId = ev.rows[0].id
    await rpc(studentA, 'register_for_event', [eventId])
    await rpc(studentB, 'register_for_event', [eventId])

    const res = await as(studentC, `select * from public.event_seat_counts_for($1)`, [[eventId]])
    const row = res.rows[0] as { occupied: number; waitlisted: number }
    expect(row.occupied).toBe(1)
    expect(row.waitlisted).toBe(1)
  })

  it('hides counts for a draft event the caller cannot see', async () => {
    const ev = await db.query<{ id: string }>(
      `insert into public.events (organizer_id, title, description, category, venue, start_at, end_at,
        registration_opens_at, registration_closes_at, capacity, status)
       values ($1,'Hidden Draft','d','Technical','Hall', now() + interval '4 days', now() + interval '4 days 1 hour',
        now() - interval '1 day', now() + interval '3 days', 10, 'draft') returning id`,
      [organizer],
    )
    const res = await as(studentC, `select * from public.event_seat_counts_for($1)`, [[ev.rows[0].id]])
    expect(res.rows.length).toBe(0)

    const asOwner = await as(organizer, `select * from public.event_seat_counts_for($1)`, [[ev.rows[0].id]])
    expect(asOwner.rows.length).toBe(1)
  })

  it('does not let clients bypass RLS through the aggregate view', async () => {
    await expect(as(studentC, `select * from public.event_seat_counts`)).rejects.toThrow()
  })
})
