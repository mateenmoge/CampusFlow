import { supabase } from './supabase'

export type Role = 'student' | 'organizer' | 'admin'
export type EventStatus = 'draft' | 'published' | 'cancelled' | 'completed'
export type RegistrationStatus = 'confirmed' | 'waitlisted' | 'cancelled' | 'attended' | 'no_show'

export interface Profile {
  id: string
  full_name: string
  email: string
  role: Role
  department: string | null
  created_at: string
}

export interface EventRow {
  id: string
  organizer_id: string
  title: string
  description: string
  category: string
  venue: string
  start_at: string
  end_at: string
  registration_opens_at: string
  registration_closes_at: string
  capacity: number
  status: EventStatus
  created_at: string
  updated_at: string
  organizer_name?: string
  confirmed_count?: number
  waitlisted_count?: number
}

export interface Registration {
  id: string
  event_id: string
  user_id: string
  status: RegistrationStatus
  ticket_code: string | null
  created_at: string
  checked_in_at: string | null
  updated_at: string
  event?: EventRow
  /** Raw PostgREST embed (`select('*, events(*)')`) — normalized by normalizeRegistrations. */
  events?: EventRow | null
  user_name?: string
  user_email?: string
}

export interface Announcement {
  id: string
  event_id: string
  organizer_id: string
  title: string
  message: string
  created_at: string
}

export interface Notification {
  id: string
  user_id: string
  event_id: string | null
  title: string
  message: string
  read_at: string | null
  created_at: string
}

export interface AuditLog {
  id: string
  actor_id: string | null
  action: string
  entity_type: string
  entity_id: string | null
  details: Record<string, unknown> | null
  created_at: string
}

export interface RegisterResult {
  success: boolean
  status?: RegistrationStatus
  message: string
  registration_id?: string
  ticket_code?: string | null
  waitlist_position?: number | null
}

export const CATEGORIES = [
  'Technical',
  'Cultural',
  'Sports',
  'Academic',
  'Entrepreneurship',
  'Arts',
  'Workshop',
  'Competition',
  'Other',
] as const

export function seatsLeft(e: EventRow): number {
  const confirmed = e.confirmed_count ?? 0
  return Math.max(0, e.capacity - confirmed)
}

export function fmtDate(iso: string): string {
  return new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })
}

export function fmtDateShort(iso: string): string {
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}

/**
 * Attaches seat availability to events.
 * Counts come from the event_seat_counts_for RPC because RLS only exposes a
 * student's own registration rows — the client cannot count seats itself.
 */
export async function attachSeatCounts<T extends EventRow>(events: T[]): Promise<T[]> {
  if (events.length === 0) return events
  const { data } = await supabase.rpc('event_seat_counts_for', { p_event_ids: events.map((e) => e.id) })
  const counts = new Map<string, { occupied: number; waitlisted: number }>(
    ((data as Array<{ event_id: string; occupied: number; waitlisted: number }> | null) ?? []).map((r) => [
      r.event_id,
      { occupied: r.occupied, waitlisted: r.waitlisted },
    ]),
  )
  return events.map((e) => {
    const c = counts.get(e.id)
    return { ...e, confirmed_count: c?.occupied ?? 0, waitlisted_count: c?.waitlisted ?? 0 }
  })
}

/** PostgREST returns the embedded event as `events`; the UI reads `event`. */
export function normalizeRegistrations(rows: Registration[]): Registration[] {
  return rows.map((r) => ({ ...r, event: r.event ?? r.events ?? undefined }))
}

/** A published event is "upcoming" until its start time passes. */
export function isUpcoming(e: { start_at: string }, now: Date = new Date()): boolean {
  return new Date(e.start_at).getTime() >= now.getTime()
}
