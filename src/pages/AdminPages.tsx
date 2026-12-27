import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../components/Toast'
import { fmtDate, type AuditLog, type EventRow, type Profile } from '../lib/types'
import { PageHeader, StatCard, EmptyState, SectionHeading } from '../components/ui/Cards'
import { RoleBadge, EventStatusBadge } from '../components/ui/Badge'
import { ConfirmDialog } from '../components/ui/Modal'
import { SearchBar } from '../components/ui/SearchBar'
import DataTable, { type Column } from '../components/ui/DataTable'
import Icon from '../components/ui/Icon'

/* ------------------------------------------------------------------ */
/* Overview                                                            */
/* ------------------------------------------------------------------ */
export function AdminOverview() {
  const [stats, setStats] = useState({ users: 0, events: 0, regs: 0 })
  const [roles, setRoles] = useState({ student: 0, organizer: 0, admin: 0 })
  const [published, setPublished] = useState(0)
  const [recent, setRecent] = useState<AuditLog[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      supabase.from('profiles').select('id', { count: 'exact', head: true }),
      supabase.from('events').select('id', { count: 'exact', head: true }),
      supabase.from('event_registrations').select('id', { count: 'exact', head: true }),
      supabase.from('profiles').select('role'),
      supabase.from('events').select('status'),
      supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(6),
    ]).then(([u, e, r, roleRows, eventRows, logs]) => {
      setStats({ users: u.count ?? 0, events: e.count ?? 0, regs: r.count ?? 0 })
      const tally = { student: 0, organizer: 0, admin: 0 }
      for (const row of (roleRows.data as Array<{ role: string }> | null) ?? []) {
        if (row.role in tally) tally[row.role as keyof typeof tally] += 1
      }
      setRoles(tally)
      setPublished(((eventRows.data as Array<{ status: string }> | null) ?? []).filter((x) => x.status === 'published').length)
      setRecent((logs.data as AuditLog[]) ?? [])
      setLoading(false)
    })
  }, [])

  return (
    <div>
      <PageHeader
        eyebrow="Administration"
        title="Overview"
        description="Platform-wide totals from the live database. Roles are granted here — never self-assigned at signup."
        actions={
          <>
            <Link to="/admin/users" className="btn-primary btn-sm"><Icon name="users" size={15} /> Manage users</Link>
            <Link to="/admin/audit" className="btn-secondary btn-sm"><Icon name="clipboard" size={15} /> Audit logs</Link>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total users" value={stats.users} icon="users" hint={`${roles.student} students · ${roles.organizer} organizers · ${roles.admin} admins`} />
        <StatCard label="Events" value={stats.events} icon="calendar" tone="brand" hint={`${published} currently published`} />
        <StatCard label="Registrations" value={stats.regs} icon="clipboard" tone="success" hint="All-time registrations" />
        <StatCard label="Admin accounts" value={roles.admin} icon="shield" tone="danger" hint="Keep this list small" />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        {[
          ['users', 'User management', 'Grant organizer access and demote accounts. Every change is audited.', '/admin/users'],
          ['megaphone', 'Organizers', 'Review who can create events and what they have published.', '/admin/organizers'],
          ['calendar', 'Event management', 'Suspend a problematic event or restore one that was cancelled.', '/admin/events'],
        ].map(([icon, title, body, to]) => (
          <Link key={to} to={to} className="card card-hover p-5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-50 text-brand-700">
              <Icon name={icon as 'users'} size={17} />
            </span>
            <p className="mt-3 text-[14px] font-bold">{title}</p>
            <p className="mt-1 text-[12.5px] leading-relaxed muted">{body}</p>
            <span className="mt-3 inline-flex items-center gap-1 text-[12px] font-semibold text-brand-700">
              Open <Icon name="arrowRight" size={13} />
            </span>
          </Link>
        ))}
      </div>

      <section className="mt-8">
        <SectionHeading title="Recent activity" action={<Link to="/admin/audit" className="btn-ghost btn-sm">Full audit log <Icon name="arrowRight" size={14} /></Link>} />
        {loading ? (
          <div className="space-y-3">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-14" />)}</div>
        ) : recent.length === 0 ? (
          <EmptyState icon="clipboard" title="No audit entries yet" description="Registrations, cancellations, promotions, check-ins and admin actions appear here." />
        ) : (
          <ul className="card divide-y divide-line overflow-hidden">
            {recent.map((l) => (
              <li key={l.id} className="flex flex-col gap-1 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="font-mono text-[12px] font-semibold text-ink-900">{l.action}</p>
                  <p className="truncate text-[12px] muted">{l.entity_type}{l.entity_id ? ` · ${l.entity_id.slice(0, 8)}` : ''}</p>
                </div>
                <time className="text-[11.5px] muted" dateTime={l.created_at}>{fmtDate(l.created_at)}</time>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Users                                                               */
/* ------------------------------------------------------------------ */
export function UserManagement() {
  const { profile: me } = useAuth()
  const toast = useToast()
  const [users, setUsers] = useState<Profile[]>([])
  const [q, setQ] = useState('')
  const [role, setRoleFilter] = useState('All')
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState<{ user: Profile; role: string } | null>(null)
  const [busy, setBusy] = useState(false)

  async function load() {
    const { data } = await supabase.from('profiles').select('*').order('created_at', { ascending: false })
    setUsers((data as Profile[]) ?? [])
    setLoading(false)
  }
  useEffect(() => { load() }, [])

  async function applyRole() {
    if (!pending) return
    setBusy(true)
    const { data, error } = await supabase.rpc('admin_set_role', { p_user_id: pending.user.id, p_role: pending.role })
    setBusy(false)
    setPending(null)
    toast.push(error ? error.message : (data as { message?: string })?.message ?? 'Role updated.', error ? 'error' : 'success')
    load()
  }

  const visible = useMemo(() => users.filter((u) =>
    (role === 'All' || u.role === role) &&
    (!q || `${u.full_name} ${u.email} ${u.department ?? ''}`.toLowerCase().includes(q.toLowerCase()))),
    [users, role, q])

  const columns: Column<Profile>[] = [
    {
      key: 'name', header: 'User',
      render: (u) => (
        <div className="min-w-0">
          <p className="truncate font-semibold">
            {u.full_name}
            {u.id === me?.id && <span className="ml-1.5 text-[11px] font-medium text-brand-700">(you)</span>}
          </p>
          <p className="truncate text-[12px] muted">{u.email}</p>
        </div>
      ),
    },
    { key: 'role', header: 'Role', render: (u) => <RoleBadge role={u.role} /> },
    { key: 'dept', header: 'Department', hideBelow: 'md', render: (u) => <span className="text-[12.5px]">{u.department ?? '—'}</span> },
    { key: 'joined', header: 'Joined', hideBelow: 'lg', render: (u) => <span className="text-[12px]">{fmtDate(u.created_at)}</span> },
    {
      key: 'actions', header: 'Actions',
      render: (u) => u.id === me?.id
        // Self-editing is blocked in the UI and enforced again by the admin-only RPC.
        ? <span className="text-[12px] muted">Cannot edit your own role</span>
        : (
          <div className="flex flex-wrap justify-end gap-1.5">
            {u.role !== 'organizer' && <button className="btn-secondary btn-sm" onClick={() => setPending({ user: u, role: 'organizer' })}>Make organizer</button>}
            {u.role !== 'admin' && <button className="btn-secondary btn-sm" onClick={() => setPending({ user: u, role: 'admin' })}>Make admin</button>}
            {u.role !== 'student' && <button className="btn-ghost btn-sm" onClick={() => setPending({ user: u, role: 'student' })}>Demote to student</button>}
          </div>
        ),
    },
  ]

  return (
    <div>
      <PageHeader
        eyebrow="Administration"
        title="User management"
        description="Roles are changed through a protected database function and written to the audit log."
      />

      <div className="card mb-4 grid gap-3 p-4 sm:grid-cols-[1fr_190px]">
        <SearchBar value={q} onChange={setQ} label="Search users" placeholder="Search by name, email or department…" />
        <div>
          <label className="sr-only" htmlFor="role-filter">Role</label>
          <select id="role-filter" className="input py-2.5" value={role} onChange={(e) => setRoleFilter(e.target.value)}>
            {['All', 'student', 'organizer', 'admin'].map((r) => (
              <option key={r} value={r}>{r === 'All' ? 'All roles' : r.charAt(0).toUpperCase() + r.slice(1)}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="card overflow-hidden">
        {loading ? (
          <div className="space-y-3 p-4">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-12" />)}</div>
        ) : (
          <DataTable columns={columns} rows={visible}
            empty={<EmptyState icon="users" title="No users match your filters" description="Try a different search term or role." />} />
        )}
      </div>

      <ConfirmDialog
        open={Boolean(pending)}
        title={pending ? `Change role to ${pending.role}?` : 'Change role?'}
        description="This takes effect immediately and is recorded in the audit log."
        confirmLabel="Confirm change"
        tone="primary"
        busy={busy}
        onCancel={() => setPending(null)}
        onConfirm={applyRole}
      >
        {pending && (
          <div className="rounded-xl bg-canvas p-3.5">
            <p className="text-[13px] font-semibold">{pending.user.full_name}</p>
            <p className="mt-0.5 flex items-center gap-2 text-[12px] muted">
              <RoleBadge role={pending.user.role} /> → <RoleBadge role={pending.role} />
            </p>
          </div>
        )}
      </ConfirmDialog>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Organizers                                                          */
/* ------------------------------------------------------------------ */
export function Organizers() {
  const [rows, setRows] = useState<Array<Profile & { eventCount: number; publishedCount: number }>>([])
  const [q, setQ] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      supabase.from('profiles').select('*').in('role', ['organizer', 'admin']).order('created_at'),
      supabase.from('events').select('organizer_id,status'),
    ]).then(([people, events]) => {
      const eventRows = (events.data as Array<{ organizer_id: string; status: string }> | null) ?? []
      const profiles = (people.data as Profile[] | null) ?? []
      setRows(profiles.map((p) => {
        const own = eventRows.filter((e) => e.organizer_id === p.id)
        return { ...p, eventCount: own.length, publishedCount: own.filter((e) => e.status === 'published').length }
      }))
      setLoading(false)
    })
  }, [])

  const visible = rows.filter((r) => !q || `${r.full_name} ${r.email} ${r.department ?? ''}`.toLowerCase().includes(q.toLowerCase()))

  const columns: Column<Profile & { eventCount: number; publishedCount: number }>[] = [
    {
      key: 'name', header: 'Organizer',
      render: (r) => (
        <div className="min-w-0">
          <p className="truncate font-semibold">{r.full_name}</p>
          <p className="truncate text-[12px] muted">{r.email}</p>
        </div>
      ),
    },
    { key: 'role', header: 'Role', render: (r) => <RoleBadge role={r.role} /> },
    { key: 'events', header: 'Events', render: (r) => <span className="text-[12.5px] tabular-nums">{r.eventCount} <span className="muted">({r.publishedCount} live)</span></span> },
    { key: 'dept', header: 'Department', hideBelow: 'md', render: (r) => <span className="text-[12.5px]">{r.department ?? '—'}</span> },
  ]

  return (
    <div>
      <PageHeader
        eyebrow="Administration"
        title="Organizers"
        description="Everyone who can create events, with how much they have published. Roles are granted in User management."
        actions={<Link to="/admin/users" className="btn-secondary btn-sm">Grant access</Link>}
      />

      <div className="card mb-4 p-4">
        <SearchBar value={q} onChange={setQ} label="Search organizers" placeholder="Search by name, email or department…" />
      </div>

      <div className="card overflow-hidden">
        {loading ? (
          <div className="space-y-3 p-4">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-12" />)}</div>
        ) : (
          <DataTable columns={columns} rows={visible}
            empty={<EmptyState icon="megaphone" title="No organizers found" description="Grant organizer access from User management." action={<Link to="/admin/users" className="btn-primary btn-sm">Open user management</Link>} />} />
        )}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Events                                                              */
/* ------------------------------------------------------------------ */
export function EventManagement() {
  const toast = useToast()
  const [events, setEvents] = useState<EventRow[]>([])
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('All')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)

  async function load() {
    const { data } = await supabase.from('events').select('*').order('created_at', { ascending: false })
    setEvents((data as EventRow[]) ?? [])
    setLoading(false)
  }
  useEffect(() => { load() }, [])

  async function setStatusFor(id: string, next: string) {
    setBusy(true)
    const { error } = await supabase.from('events').update({ status: next }).eq('id', id)
    setBusy(false)
    if (error) { toast.push(error.message, 'error'); return }
    toast.push(`Event marked ${next}.`, 'success')
    load()
  }

  const visible = events.filter((e) =>
    (status === 'All' || e.status === status) &&
    (!q || `${e.title} ${e.venue} ${e.category}`.toLowerCase().includes(q.toLowerCase())))

  const columns: Column<EventRow>[] = [
    {
      key: 'title', header: 'Event',
      render: (e) => (
        <div className="min-w-0">
          <p className="truncate font-semibold">{e.title}</p>
          <p className="truncate text-[12px] muted">{e.category} · {e.venue}</p>
        </div>
      ),
    },
    { key: 'date', header: 'Starts', hideBelow: 'sm', render: (e) => <span className="text-[12.5px]">{fmtDate(e.start_at)}</span> },
    { key: 'status', header: 'Status', render: (e) => <EventStatusBadge status={e.status} /> },
    {
      key: 'actions', header: 'Actions',
      render: (e) => (
        <div className="flex flex-wrap justify-end gap-1.5">
          {e.status !== 'cancelled'
            ? <button className="btn-danger btn-sm" disabled={busy} onClick={() => setStatusFor(e.id, 'cancelled')}>Suspend (cancel)</button>
            : <button className="btn-secondary btn-sm" disabled={busy} onClick={() => setStatusFor(e.id, 'published')}>Restore (publish)</button>}
          <Link className="btn-ghost btn-sm" to={`/events/${e.id}`}>View</Link>
        </div>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        eyebrow="Administration"
        title="Event management"
        description="Suspend an event that breaks policy, or restore one that was cancelled by mistake."
      />

      <div className="card mb-4 grid gap-3 p-4 sm:grid-cols-[1fr_190px]">
        <SearchBar value={q} onChange={setQ} label="Search events" placeholder="Search by title, venue or category…" />
        <div>
          <label className="sr-only" htmlFor="ev-status">Status</label>
          <select id="ev-status" className="input py-2.5" value={status} onChange={(e) => setStatus(e.target.value)}>
            {['All', 'draft', 'published', 'completed', 'cancelled'].map((s) => (
              <option key={s} value={s}>{s === 'All' ? 'All statuses' : s.charAt(0).toUpperCase() + s.slice(1)}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="card overflow-hidden">
        {loading ? (
          <div className="space-y-3 p-4">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-12" />)}</div>
        ) : (
          <DataTable columns={columns} rows={visible}
            empty={<EmptyState icon="calendar" title="No events match your filters" description="Try a different status or search term." />} />
        )}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Audit logs                                                          */
/* ------------------------------------------------------------------ */
export function AuditLogs() {
  const [logs, setLogs] = useState<AuditLog[]>([])
  const [q, setQ] = useState('')
  const [action, setAction] = useState('All')
  const [open, setOpen] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(100)
      .then(({ data }) => { setLogs((data as AuditLog[]) ?? []); setLoading(false) })
  }, [])

  const actions = useMemo(() => ['All', ...Array.from(new Set(logs.map((l) => l.action)))], [logs])
  const visible = logs.filter((l) =>
    (action === 'All' || l.action === action) &&
    (!q || `${l.action} ${l.entity_type} ${l.entity_id ?? ''} ${JSON.stringify(l.details ?? {})}`.toLowerCase().includes(q.toLowerCase())))

  return (
    <div>
      <PageHeader
        eyebrow="Administration"
        title="Audit logs"
        description="Every sensitive action — registrations, cancellations, waitlist promotions, check-ins and role changes."
      />

      <div className="card mb-4 grid gap-3 p-4 sm:grid-cols-[1fr_220px]">
        <SearchBar value={q} onChange={setQ} label="Search logs" placeholder="Search action, entity or details…" />
        <div>
          <label className="sr-only" htmlFor="action-filter">Action</label>
          <select id="action-filter" className="input py-2.5" value={action} onChange={(e) => setAction(e.target.value)}>
            {actions.map((a) => <option key={a} value={a}>{a === 'All' ? 'All actions' : a}</option>)}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-16" />)}</div>
      ) : visible.length === 0 ? (
        <EmptyState icon="clipboard" title="No audit entries match" description="Try a different action filter or search term." />
      ) : (
        <ul className="card divide-y divide-line overflow-hidden">
          {visible.map((l) => (
            <li key={l.id} className="p-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <p className="font-mono text-[12.5px] font-semibold">{l.action}</p>
                  <p className="mt-0.5 truncate text-[12px] muted">
                    {l.entity_type}{l.entity_id ? ` · ${l.entity_id}` : ''}
                    {l.actor_id ? ` · by ${l.actor_id.slice(0, 8)}` : ''}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <time className="text-[11.5px] muted" dateTime={l.created_at}>{fmtDate(l.created_at)}</time>
                  {l.details && (
                    <button className="btn-ghost btn-sm" onClick={() => setOpen(open === l.id ? null : l.id)} aria-expanded={open === l.id}>
                      {open === l.id ? 'Hide' : 'Details'}
                    </button>
                  )}
                </div>
              </div>
              {open === l.id && l.details && (
                <pre className="mt-2.5 overflow-x-auto rounded-xl bg-canvas p-3 font-mono text-[11.5px] leading-relaxed">
{JSON.stringify(l.details, null, 2)}
                </pre>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
