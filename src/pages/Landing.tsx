import { Link } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import EventCard from '../components/EventCard'
import { CATEGORIES, attachSeatCounts, type EventRow } from '../lib/types'
import { CardGridSkeleton } from '../components/Skeleton'
import ErrorState from '../components/ErrorState'
import { fetchWithRetry } from '../lib/retry'
import Icon, { type IconName } from '../components/ui/Icon'
import { SectionHeading } from '../components/ui/Cards'

export default function Landing() {
  const [events, setEvents] = useState<EventRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function load() {
    setLoading(true); setError('')
    const { data, error } = await fetchWithRetry(() =>
      supabase.from('events').select('*').eq('status', 'published').order('start_at', { ascending: true }).limit(6))
    if (error) { setError(error.message); setLoading(false); return }
    setEvents(await attachSeatCounts((data as EventRow[]) ?? []))
    setLoading(false)
  }
  useEffect(() => { load() }, [])

  return (
    <div>
      {/* ---------------- hero ---------------- */}
      <section className="relative overflow-hidden border-b border-line bg-surface">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.55]"
          style={{
            backgroundImage:
              'radial-gradient(circle at 85% 12%, rgba(66,99,235,0.10), transparent 42%), radial-gradient(circle at 12% 88%, rgba(16,27,53,0.07), transparent 46%)',
          }}
          aria-hidden="true"
        />
        <div className="relative mx-auto max-w-[1180px] px-4 sm:px-6 lg:px-8 py-14 sm:py-20 lg:py-24">
          <div className="grid items-center gap-12 lg:grid-cols-[1.05fr_0.95fr]">
            <div className="animate-rise">
              <span className="inline-flex items-center gap-2 rounded-full border border-line bg-canvas px-3 py-1.5 text-[12px] font-semibold text-ink-700">
                <span className="h-1.5 w-1.5 rounded-full bg-success-600" />
                Live campus event operations
              </span>

              <h1 className="mt-5 text-[34px] leading-[1.08] font-extrabold tracking-[-0.03em] sm:text-[46px] lg:text-[54px]">
                Your Campus.<br />
                Every Event.<br />
                <span className="text-brand-600">One Platform.</span>
              </h1>

              <p className="mt-5 max-w-xl text-[15px] leading-relaxed muted sm:text-base">
                CampusFlow replaces WhatsApp forwards, Google Forms and spreadsheet seat-counting with a single
                workflow — discover an event, register, hold a QR ticket, get notified, and have attendance
                recorded the moment you walk in.
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link to="/explore" className="btn-primary btn-lg">
                  Explore Events <Icon name="arrowRight" size={17} />
                </Link>
                <Link to="/organizer/create" className="btn-secondary btn-lg">
                  Organize an Event
                </Link>
              </div>

              <ul className="mt-9 grid gap-3 sm:grid-cols-3">
                {([
                  ['shield', 'Row-locked capacity'],
                  ['ticket', 'Unique QR tickets'],
                  ['bell', 'Live notifications'],
                ] as Array<[IconName, string]>).map(([icon, label]) => (
                  <li key={label} className="flex items-center gap-2 text-[13px] font-medium text-ink-700">
                    <span className="grid h-7 w-7 place-items-center rounded-lg bg-brand-50 text-brand-700">
                      <Icon name={icon} size={14} />
                    </span>
                    {label}
                  </li>
                ))}
              </ul>
            </div>

            {/* product preview built from the real design system, no fabricated metrics */}
            <div className="relative animate-rise">
              <div className="card overflow-hidden shadow-[var(--shadow-card)]">
                <div className="flex items-center justify-between border-b border-line px-4 py-3">
                  <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-danger-600/70" />
                    <span className="h-2.5 w-2.5 rounded-full bg-warning-600/70" />
                    <span className="h-2.5 w-2.5 rounded-full bg-success-600/70" />
                  </div>
                  <span className="text-[11px] font-medium text-ink-400">campusflow · discover</span>
                </div>
                <div className="space-y-3 bg-canvas p-4">
                  {[
                    ['Technical', 'Hack the Campus — 24h Build', '60 seats', '28 left', 'bg-brand-600'],
                    ['Workshop', 'Intro to Applied ML', '50 seats', '31 left', 'bg-brand-600'],
                    ['Competition', 'Robotics Arena Finals', '2 seats', 'Waitlist only', 'bg-danger-500'],
                  ].map(([cat, title, seats, left, bar]) => (
                    <div key={title} className="rounded-xl border border-line bg-surface p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-brand-700">{cat}</span>
                        <span className="text-[10px] font-semibold text-ink-500">{seats}</span>
                      </div>
                      <p className="mt-1 text-[13px] font-semibold leading-snug">{title}</p>
                      <div className="mt-2 flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-canvas">
                          <div className={`h-full rounded-full ${bar}`} style={{ width: left === 'Waitlist only' ? '100%' : '54%' }} />
                        </div>
                        <span className={`text-[10px] font-semibold ${left === 'Waitlist only' ? 'text-danger-600' : 'text-success-600'}`}>{left}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="absolute -bottom-5 -left-3 hidden rounded-xl border border-line bg-surface px-3.5 py-2.5 shadow-[var(--shadow-pop)] sm:block">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-400">Waitlist engine</p>
                <p className="text-[13px] font-semibold">Oldest student promoted first</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------- featured events (real data) ---------------- */}
      <section className="mx-auto max-w-[1180px] px-4 sm:px-6 lg:px-8 py-14">
        <SectionHeading
          title="Featured events"
          action={<Link to="/explore" className="btn-ghost btn-sm">View all events <Icon name="arrowRight" size={14} /></Link>}
        />
        <p className="-mt-2 mb-6 text-sm muted">Published events straight from the campus database — seat counts are live.</p>

        {loading ? (
          <CardGridSkeleton count={3} />
        ) : error ? (
          <ErrorState message={error} onRetry={load} />
        ) : events.length === 0 ? (
          <div className="card px-6 py-12 text-center">
            <p className="font-semibold">No published events yet</p>
            <p className="mt-1 text-sm muted">Organizers can publish the first event and it will appear here immediately.</p>
            <Link to="/organizer/create" className="btn-secondary mt-4">Create an event</Link>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((e) => (
              <EventCard
                key={e.id}
                event={e}
                seats={{ confirmed: e.confirmed_count ?? 0, capacity: e.capacity }}
                footer={
                  <Link to={`/events/${e.id}`} className="btn-secondary btn-sm w-full">
                    View details <Icon name="arrowRight" size={14} />
                  </Link>
                }
              />
            ))}
          </div>
        )}
      </section>

      {/* ---------------- categories ---------------- */}
      <section className="border-y border-line bg-surface">
        <div className="mx-auto max-w-[1180px] px-4 sm:px-6 lg:px-8 py-12">
          <SectionHeading title="Browse by category" />
          <div className="flex flex-wrap gap-2.5">
            {CATEGORIES.map((c) => (
              <Link key={c} to={`/explore?category=${encodeURIComponent(c)}`} className="chip">
                {c} <Icon name="chevronRight" size={13} className="text-ink-400" />
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------- how it works ---------------- */}
      <section id="how-it-works" className="mx-auto max-w-[1180px] px-4 sm:px-6 lg:px-8 py-16 scroll-mt-20">
        <div className="max-w-2xl">
          <p className="eyebrow">How it works</p>
          <h2 className="mt-2 text-[26px] font-extrabold tracking-tight sm:text-[32px]">Three steps, zero spreadsheets</h2>
          <p className="mt-2.5 text-sm leading-relaxed muted">
            Every step below is enforced in Postgres, not in the browser — so two students cannot take the last seat.
          </p>
        </div>

        <ol className="mt-9 grid gap-5 md:grid-cols-3">
          {[
            ['01', 'Discover & register', 'Browse published events, see live seat counts by category, and register in one click. Full events move you to the waitlist automatically.', 'compass'],
            ['02', 'Hold a real ticket', 'Confirmed registrations receive a unique ticket code generated by the database, shown as a scannable QR — waitlisted students never get one.', 'ticket'],
            ['03', 'Check in on arrival', 'Organizers scan the QR or type the code. Each ticket admits once, attendance is timestamped, and the audit log keeps the trail.', 'scan'],
          ].map(([n, title, body, icon]) => (
            <li key={n} className="card p-6">
              <div className="flex items-center justify-between">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-700">
                  <Icon name={icon as IconName} size={19} />
                </span>
                <span className="text-[22px] font-black tabular-nums text-line-strong">{n}</span>
              </div>
              <h3 className="mt-4 text-[15px] font-bold">{title}</h3>
              <p className="mt-1.5 text-[13px] leading-relaxed muted">{body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* ---------------- benefits ---------------- */}
      <section className="border-t border-line bg-surface">
        <div className="mx-auto max-w-[1180px] px-4 sm:px-6 lg:px-8 py-16">
          <div className="grid gap-10 lg:grid-cols-2">
            <div>
              <p className="eyebrow">For students</p>
              <h2 className="mt-2 text-[24px] font-extrabold tracking-tight">Everything about your campus life, in one place</h2>
              <ul className="mt-6 space-y-3.5">
                {[
                  'One dashboard for upcoming events, registrations and tickets.',
                  'Honest capacity: you always know if you are confirmed or waitlisted.',
                  'Automatic promotion when a seat frees up — you are notified instantly.',
                  'Your ticket lives in the app; no screenshot hunting at the gate.',
                ].map((t) => (
                  <Benefit key={t} text={t} />
                ))}
              </ul>
            </div>
            <div>
              <p className="eyebrow">For clubs & organizers</p>
              <h2 className="mt-2 text-[24px] font-extrabold tracking-tight">Run the event, not the spreadsheet</h2>
              <ul className="mt-6 space-y-3.5">
                {[
                  'Publish, edit and cancel events with registration windows.',
                  'Live participant lists with search and CSV export.',
                  'Announcement broadcasting to every registered student.',
                  'Camera QR check-in with a manual code fallback at the desk.',
                ].map((t) => (
                  <Benefit key={t} text={t} />
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------- final CTA ---------------- */}
      <section className="mx-auto max-w-[1180px] px-4 sm:px-6 lg:px-8 py-16">
        <div className="relative overflow-hidden rounded-3xl bg-navy-900 px-6 py-12 text-center sm:px-12 sm:py-16">
          <div
            className="pointer-events-none absolute inset-0 opacity-60"
            style={{ backgroundImage: 'radial-gradient(circle at 80% 20%, rgba(66,99,235,0.45), transparent 55%)' }}
            aria-hidden="true"
          />
          <div className="relative">
            <h2 className="text-[26px] font-extrabold tracking-tight text-white sm:text-[34px]">Ready for your next campus event?</h2>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-white/65">
              Create a free student account in seconds. Organizer and admin access is granted through a protected
              process — never by self-selection at signup.
            </p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Link to="/register" className="btn-primary btn-lg">Get Started free</Link>
              <Link to="/explore" className="btn-lg inline-flex items-center justify-center gap-2 rounded-xl border border-white/25 px-5 py-3 text-[15px] font-semibold text-white transition hover:bg-white/10">
                Browse events
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}

function Benefit({ text }: { text: string }) {
  return (
    <li className="flex gap-3">
      <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-success-50 text-success-700">
        <Icon name="check" size={12} />
      </span>
      <span className="text-sm leading-relaxed text-ink-700">{text}</span>
    </li>
  )
}
