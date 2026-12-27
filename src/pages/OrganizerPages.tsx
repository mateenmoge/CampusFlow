import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Html5Qrcode } from 'html5-qrcode'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { CATEGORIES, attachSeatCounts, fmtDate, type EventRow, type Registration } from '../lib/types'
import { useToast } from '../components/Toast'

export function OrganizerDashboard() {
  const { profile } = useAuth()
  const [events, setEvents] = useState<EventRow[]>([])
  useEffect(() => {
    if (!profile) return
    supabase.from('events').select('*').eq('organizer_id', profile.id).order('created_at', { ascending: false })
      .then(({ data }) => setEvents((data as EventRow[]) ?? []))
  }, [profile])
  return (
    <div><h1 className="text-2xl font-bold">Organizer Dashboard</h1>
      <div className="grid sm:grid-cols-3 gap-4 mt-4">
        <div className="card p-5"><p className="text-3xl font-black">{events.length}</p><p className="text-sm text-slate-500">My events</p></div>
        <div className="card p-5"><p className="text-3xl font-black">{events.filter(e => e.status === 'published').length}</p><p className="text-sm text-slate-500">Published</p></div>
        <div className="card p-5"><p className="text-3xl font-black">{events.filter(e => e.status === 'draft').length}</p><p className="text-sm text-slate-500">Drafts</p></div>
      </div>
      <Link to="/organizer/create" className="btn-primary mt-6">+ Create event</Link>
      <div className="space-y-3 mt-6">{events.map(e => (
        <div key={e.id} className="card p-4 flex flex-wrap gap-3 items-center">
          <div className="flex-1"><p className="font-semibold">{e.title}</p><p className="text-xs text-slate-500">{fmtDate(e.start_at)} · {e.status}</p></div>
          <Link className="btn-secondary" to={`/organizer/events/${e.id}/participants`}>Participants</Link>
          <Link className="btn-secondary" to={`/organizer/events/${e.id}/edit`}>Edit</Link>
          <Link className="btn-secondary" to={`/events/${e.id}`}>Public page</Link>
        </div>))}</div>
    </div>
  )
}

const emptyForm = { title: '', description: '', category: 'Technical', venue: '', start_at: '', end_at: '', registration_opens_at: '', registration_closes_at: '', capacity: 50, status: 'draft' as EventRow['status'] }

export function CreateEvent() {
  const { profile } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [f, setF] = useState(emptyForm)
  const [err, setErr] = useState('')
  async function submit(e: FormEvent) {
    e.preventDefault(); setErr('')
    if (!profile) return
    const { error } = await supabase.from('events').insert({ ...f, organizer_id: profile.id, capacity: Number(f.capacity) })
    if (error) { setErr(error.message); toast.push(error.message, 'error') }
    else { toast.push(`Event “${f.title}” created.`, 'success'); navigate('/organizer/events') }
  }
  return (
    <div className="max-w-2xl"><h1 className="text-2xl font-bold">Create Event</h1>
      <form onSubmit={submit} className="card p-6 mt-4 space-y-4">
        <div><label className="label" htmlFor="t">Title</label><input id="t" className="input" required value={f.title} onChange={e => setF({ ...f, title: e.target.value })} /></div>
        <div><label className="label" htmlFor="d">Description</label><textarea id="d" className="input" required rows={4} value={f.description} onChange={e => setF({ ...f, description: e.target.value })} /></div>
        <div className="grid sm:grid-cols-2 gap-4">
          <div><label className="label" htmlFor="c">Category</label><select id="c" className="input" value={f.category} onChange={e => setF({ ...f, category: e.target.value })}>{CATEGORIES.map(c => <option key={c}>{c}</option>)}</select></div>
          <div><label className="label" htmlFor="v">Venue</label><input id="v" className="input" required value={f.venue} onChange={e => setF({ ...f, venue: e.target.value })} /></div>
          <div><label className="label" htmlFor="s">Start</label><input id="s" type="datetime-local" className="input" required value={f.start_at} onChange={e => setF({ ...f, start_at: e.target.value })} /></div>
          <div><label className="label" htmlFor="e2">End</label><input id="e2" type="datetime-local" className="input" required value={f.end_at} onChange={e => setF({ ...f, end_at: e.target.value })} /></div>
          <div><label className="label" htmlFor="ro">Registration opens</label><input id="ro" type="datetime-local" className="input" required value={f.registration_opens_at} onChange={e => setF({ ...f, registration_opens_at: e.target.value })} /></div>
          <div><label className="label" htmlFor="rc">Registration closes</label><input id="rc" type="datetime-local" className="input" required value={f.registration_closes_at} onChange={e => setF({ ...f, registration_closes_at: e.target.value })} /></div>
          <div><label className="label" htmlFor="cap">Capacity</label><input id="cap" type="number" min={1} className="input" required value={f.capacity} onChange={e => setF({ ...f, capacity: Number(e.target.value) })} /></div>
          <div><label className="label" htmlFor="st">Status</label><select id="st" className="input" value={f.status} onChange={e => setF({ ...f, status: e.target.value as EventRow['status'] })}><option value="draft">Draft</option><option value="published">Published</option></select></div>
        </div>
        {err && <p className="text-sm text-red-600">{err}</p>}
        <button className="btn-primary">Save event</button>
      </form></div>
  )
}

export function ManageEvents() {
  const { profile } = useAuth()
  const [events, setEvents] = useState<EventRow[]>([])
  useEffect(() => {
    if (!profile) return
    const q = profile.role === 'admin' ? supabase.from('events').select('*').order('created_at', { ascending: false }) : supabase.from('events').select('*').eq('organizer_id', profile.id).order('created_at', { ascending: false })
    q.then(async ({ data }) => setEvents(await attachSeatCounts((data as EventRow[]) ?? [])))
  }, [profile])
  async function setStatus(id: string, status: string) {
    await supabase.from('events').update({ status }).eq('id', id)
    setEvents(events.map(e => e.id === id ? { ...e, status: status as EventRow['status'] } : e))
  }
  return (
    <div><h1 className="text-2xl font-bold">Manage Events</h1>
      <div className="space-y-3 mt-4">{events.map(e => (
        <div key={e.id} className="card p-4 flex flex-wrap gap-3 items-center">
          <div className="flex-1"><p className="font-semibold">{e.title}</p><p className="text-xs text-slate-500">{fmtDate(e.start_at)} · {e.status} · {e.confirmed_count ?? 0}/{e.capacity} seats · {e.waitlisted_count ?? 0} waitlisted</p></div>
          {e.status === 'draft' && <button className="btn-secondary" onClick={() => setStatus(e.id, 'published')}>Publish</button>}
          {e.status === 'published' && <button className="btn-secondary" onClick={() => setStatus(e.id, 'completed')}>Mark completed</button>}
          {e.status !== 'cancelled' && <button className="btn-danger" onClick={() => { if (confirm('Cancel event?')) setStatus(e.id, 'cancelled') }}>Cancel event</button>}
          <Link className="btn-secondary" to={`/organizer/events/${e.id}/participants`}>Participants</Link>
          <Link className="btn-secondary" to={`/organizer/events/${e.id}/edit`}>Edit</Link>
        </div>))}</div>
    </div>
  )
}

export function EditEvent() {
  const { id } = useParams()
  const [f, setF] = useState<EventRow | null>(null)
  const [msg, setMsg] = useState('')
  useEffect(() => { if (id) supabase.from('events').select('*').eq('id', id).single().then(({ data }) => setF(data as EventRow)) }, [id])
  if (!f) return <div className="skeleton h-64" />
  async function save() {
    if (!f) return
    const { error } = await supabase.from('events').update({ title: f.title, description: f.description, category: f.category, venue: f.venue, capacity: f.capacity, status: f.status }).eq('id', f.id)
    setMsg(error ? error.message : 'Saved.')
  }
  return (
    <div className="max-w-2xl"><h1 className="text-2xl font-bold">Edit Event</h1>
      <div className="card p-6 mt-4 space-y-4">
        <div><label className="label" htmlFor="t">Title</label><input id="t" className="input" value={f.title} onChange={e => setF({ ...f, title: e.target.value })} /></div>
        <div><label className="label" htmlFor="d">Description</label><textarea id="d" className="input" rows={4} value={f.description} onChange={e => setF({ ...f, description: e.target.value })} /></div>
        <div><label className="label" htmlFor="v">Venue</label><input id="v" className="input" value={f.venue} onChange={e => setF({ ...f, venue: e.target.value })} /></div>
        <div><label className="label" htmlFor="cap">Capacity</label><input id="cap" type="number" min={1} className="input" value={f.capacity} onChange={e => setF({ ...f, capacity: Number(e.target.value) })} /></div>
        <div><label className="label" htmlFor="st">Status</label><select id="st" className="input" value={f.status} onChange={e => setF({ ...f, status: e.target.value as EventRow['status'] })}><option value="draft">Draft</option><option value="published">Published</option><option value="cancelled">Cancelled</option><option value="completed">Completed</option></select></div>
        <button className="btn-primary" onClick={save}>Save changes</button>{msg && <p className="text-sm text-emerald-700">{msg}</p>}
      </div></div>
  )
}

export function Participants() {
  const { id } = useParams()
  const toast = useToast()
  const [regs, setRegs] = useState<Registration[]>([])
  const [tab, setTab] = useState<'confirmed' | 'waitlisted' | 'attended'>('confirmed')
  const [title, setTitle] = useState('')
  const [message, setMessage] = useState('')
  const [msg, setMsg] = useState('')
  const { profile } = useAuth()
  async function load() {
    if (!id) return
    const { data } = await supabase.from('event_registrations').select('*, profiles!event_registrations_user_id_fkey(full_name,email)').eq('event_id', id).order('created_at')
    const rows = ((data as unknown as Array<Registration & { profiles?: { full_name: string; email: string } }>) ?? []).map(r => ({ ...r, user_name: r.profiles?.full_name, user_email: r.profiles?.email }))
    setRegs(rows)
  }
  useEffect(() => { load() }, [id])
  const shown = regs.filter(r => r.status === tab)
  function exportCsv() {
    const rows = [['name', 'email', 'status', 'ticket_code', 'checked_in_at'], ...shown.map(r => [r.user_name ?? '', r.user_email ?? '', r.status, r.ticket_code ?? '', r.checked_in_at ?? ''])]
    const csv = rows.map(r => r.map(c => `"${String(c).replaceAll('"', '""')}"`).join(',')).join('\n')
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = `participants-${id}.csv`; a.click()
  }
  async function announce(e: FormEvent) {
    e.preventDefault()
    if (!id || !profile) return
    // Server-side RPC inserts the announcement and fans out notifications atomically.
    const { data, error } = await supabase.rpc('publish_announcement', { p_event_id: id, p_title: title, p_message: message })
    if (error) setMsg(error.message)
    else {
      const res = data as { success: boolean; message: string }
      setMsg(res.message)
      toast.push(res.message, res.success ? 'success' : 'error')
      if (res.success) { setTitle(''); setMessage('') }
      load()
    }
  }

  async function markNoShow(registrationId: string) {
    const { data, error } = await supabase.rpc('mark_no_show', { p_registration_id: registrationId })
    setMsg(error ? error.message : (data as { message: string }).message)
    load()
  }
  return (
    <div><h1 className="text-2xl font-bold">Participants & Waitlist</h1>
      <div className="flex gap-2 mt-4">{(['confirmed', 'waitlisted', 'attended'] as const).map(t => (
        <button key={t} className={tab === t ? 'btn-primary' : 'btn-secondary'} onClick={() => setTab(t)}>{t} ({regs.filter(r => r.status === t).length})</button>))}
        <button className="btn-secondary ml-auto" onClick={exportCsv}>Export CSV</button></div>
      <div className="card mt-4 overflow-x-auto"><table className="w-full text-sm"><thead><tr className="text-left border-b"><th className="p-3">Name</th><th className="p-3">Email</th><th className="p-3">Ticket</th><th className="p-3">Registered</th><th className="p-3">Action</th></tr></thead>
        <tbody>{shown.map(r => <tr key={r.id} className="border-b"><td className="p-3">{r.user_name}</td><td className="p-3">{r.user_email}</td><td className="p-3 font-mono text-xs">{r.ticket_code ?? '—'}</td><td className="p-3">{fmtDate(r.created_at)}</td>
          <td className="p-3">{r.status === 'confirmed' ? <button className="text-xs font-semibold text-rose-700 hover:underline" onClick={() => markNoShow(r.id)}>Mark no-show</button> : <span className="text-xs text-slate-500">—</span>}</td></tr>)}</tbody></table>
        {shown.length === 0 && <p className="p-4 text-slate-500">No {tab} registrations.</p>}</div>
      <form onSubmit={announce} className="card p-5 mt-6 space-y-3">
        <h2 className="font-bold">Send announcement</h2>
        <div><label className="label" htmlFor="at">Title</label><input id="at" className="input" required value={title} onChange={e => setTitle(e.target.value)} /></div>
        <div><label className="label" htmlFor="am">Message</label><textarea id="am" className="input" required rows={3} value={message} onChange={e => setMessage(e.target.value)} /></div>
        <button className="btn-primary">Publish announcement</button>{msg && <p className="text-sm text-emerald-700">{msg}</p>}
      </form></div>
  )
}

export function Scanner() {
  const [eventId, setEventId] = useState('')
  const [events, setEvents] = useState<EventRow[]>([])
  const [code, setCode] = useState('')
  const [result, setResult] = useState('')
  const [scanning, setScanning] = useState(false)
  const { profile } = useAuth()
  useEffect(() => {
    if (!profile) return
    const q = profile.role === 'admin' ? supabase.from('events').select('*').eq('status', 'published') : supabase.from('events').select('*').eq('organizer_id', profile.id).eq('status', 'published')
    q.then(async ({ data }) => setEvents(await attachSeatCounts((data as EventRow[]) ?? [])))
  }, [profile])
  async function checkIn(ticket: string) {
    if (!eventId) { setResult('Select an event first.'); return }
    const { data, error } = await supabase.rpc('check_in_registration', { p_event_id: eventId, p_ticket_code: ticket.trim() })
    setResult(error ? error.message : (data as { message?: string })?.message ?? 'Done.')
  }
  async function startScan() {
    setScanning(true)
    const scanner = new Html5Qrcode('qr-reader')
    try {
      await scanner.start({ facingMode: 'environment' }, { fps: 10, qrbox: 250 }, async (decoded) => {
        await checkIn(decoded); await scanner.stop().catch(() => {})
        setScanning(false)
      }, () => {})
    } catch { setResult('Camera unavailable. Use manual code entry below.'); setScanning(false) }
  }
  return (
    <div className="max-w-xl"><h1 className="text-2xl font-bold">Attendance Scanner</h1>
      <div className="card p-5 mt-4 space-y-4">
        <div><label className="label" htmlFor="ev">Event</label>
          <select id="ev" className="input" value={eventId} onChange={e => setEventId(e.target.value)}>
            <option value="">Select event…</option>{events.map(e => <option key={e.id} value={e.id}>{e.title}</option>)}
          </select></div>
        <div id="qr-reader" className="rounded-xl overflow-hidden bg-slate-100 min-h-40" />
        <button className="btn-primary w-full" onClick={startScan} disabled={scanning}>{scanning ? 'Scanning…' : 'Start camera scan'}</button>
        <div className="border-t pt-4">
          <label className="label" htmlFor="code">Or enter ticket code manually</label>
          <div className="flex gap-2"><input id="code" className="input font-mono" value={code} onChange={e => setCode(e.target.value)} placeholder="CF-XXXXXX" /><button className="btn-secondary" onClick={() => checkIn(code)}>Verify</button></div>
        </div>
        {result && <p className="text-sm font-semibold text-slate-800 bg-slate-50 border rounded-xl p-3">{result}</p>}
        <p className="text-xs text-slate-500">Only the event organizer or an admin can check in. Each ticket works exactly once.</p>
      </div></div>
  )
}
