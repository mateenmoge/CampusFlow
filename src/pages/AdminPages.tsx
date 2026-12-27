import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { fmtDate, type AuditLog, type EventRow, type Profile } from '../lib/types'

export function AdminOverview() {
  const [stats, setStats] = useState({ users: 0, events: 0, regs: 0 })
  useEffect(() => {
    Promise.all([
      supabase.from('profiles').select('id', { count: 'exact', head: true }),
      supabase.from('events').select('id', { count: 'exact', head: true }),
      supabase.from('event_registrations').select('id', { count: 'exact', head: true }),
    ]).then(([u, e, r]) => setStats({ users: u.count ?? 0, events: e.count ?? 0, regs: r.count ?? 0 }))
  }, [])
  return (
    <div><h1 className="text-2xl font-bold">Admin Overview</h1>
      <div className="grid sm:grid-cols-3 gap-4 mt-4">
        {[['Users', stats.users], ['Events', stats.events], ['Registrations', stats.regs]].map(([l, v]) => (
          <div key={l as string} className="card p-5"><p className="text-3xl font-black">{v}</p><p className="text-sm text-slate-500">{l}</p></div>))}
      </div>
      <p className="text-sm text-slate-500 mt-4">Use User Management to grant organizer/admin roles (never self-assigned), Event Management to suspend/restore events, and Audit Logs to review every sensitive action.</p>
    </div>
  )
}

export function UserManagement() {
  const [users, setUsers] = useState<Profile[]>([])
  const [msg, setMsg] = useState('')
  async function load() { const { data } = await supabase.from('profiles').select('*').order('created_at', { ascending: false }); setUsers((data as Profile[]) ?? []) }
  useEffect(() => { load() }, [])
  async function setRole(id: string, role: string) {
    if (!confirm(`Set role to ${role}? This is recorded in audit logs.`)) return
    const { data, error } = await supabase.rpc('admin_set_role', { p_user_id: id, p_role: role })
    setMsg(error ? error.message : (data as { message?: string })?.message ?? 'Role updated.'); load()
  }
  return (
    <div><h1 className="text-2xl font-bold">User Management</h1>{msg && <p className="text-sm text-emerald-700 mt-2">{msg}</p>}
      <div className="card mt-4 overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b text-left"><th className="p-3">Name</th><th className="p-3">Email</th><th className="p-3">Role</th><th className="p-3">Dept</th><th className="p-3">Actions</th></tr></thead>
        <tbody>{users.map(u => <tr key={u.id} className="border-b"><td className="p-3">{u.full_name}</td><td className="p-3">{u.email}</td><td className="p-3 capitalize">{u.role}</td><td className="p-3">{u.department ?? '—'}</td>
          <td className="p-3 flex gap-2">{u.role !== 'organizer' && <button className="btn-secondary" onClick={() => setRole(u.id, 'organizer')}>Make organizer</button>}{u.role !== 'admin' && <button className="btn-secondary" onClick={() => setRole(u.id, 'admin')}>Make admin</button>}{u.role !== 'student' && <button className="btn-secondary" onClick={() => setRole(u.id, 'student')}>Demote to student</button>}</td></tr>)}</tbody></table></div>
    </div>
  )
}

export function EventManagement() {
  const [events, setEvents] = useState<EventRow[]>([])
  async function load() { const { data } = await supabase.from('events').select('*').order('created_at', { ascending: false }); setEvents((data as EventRow[]) ?? []) }
  useEffect(() => { load() }, [])
  async function setStatus(id: string, status: string) { await supabase.from('events').update({ status }).eq('id', id); load() }
  return (
    <div><h1 className="text-2xl font-bold">Event Management</h1>
      <div className="space-y-3 mt-4">{events.map(e => (
        <div key={e.id} className="card p-4 flex flex-wrap gap-3 items-center">
          <div className="flex-1"><p className="font-semibold">{e.title}</p><p className="text-xs text-slate-500">{fmtDate(e.start_at)} · {e.status}</p></div>
          {e.status !== 'cancelled' && <button className="btn-danger" onClick={() => setStatus(e.id, 'cancelled')}>Suspend (cancel)</button>}
          {e.status === 'cancelled' && <button className="btn-secondary" onClick={() => setStatus(e.id, 'published')}>Restore (publish)</button>}
        </div>))}</div>
    </div>
  )
}

export function AuditLogs() {
  const [logs, setLogs] = useState<AuditLog[]>([])
  useEffect(() => { supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(100).then(({ data }) => setLogs((data as AuditLog[]) ?? [])) }, [])
  return (
    <div><h1 className="text-2xl font-bold">Activity & Audit Logs</h1>
      <div className="card mt-4 overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b text-left"><th className="p-3">Time</th><th className="p-3">Action</th><th className="p-3">Entity</th><th className="p-3">Details</th></tr></thead>
        <tbody>{logs.map(l => <tr key={l.id} className="border-b"><td className="p-3 whitespace-nowrap">{fmtDate(l.created_at)}</td><td className="p-3 font-mono text-xs">{l.action}</td><td className="p-3">{l.entity_type} · {l.entity_id?.slice(0, 8) ?? ''}</td><td className="p-3 text-xs">{JSON.stringify(l.details ?? {})}</td></tr>)}</tbody></table>
        {logs.length === 0 && <p className="p-4 text-slate-500">No audit entries yet. Registrations, cancellations, promotions, check-ins and admin actions appear here.</p>}</div>
    </div>
  )
}
