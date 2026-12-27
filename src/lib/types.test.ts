import { describe, expect, it } from 'vitest'
import { isUpcoming, seatsLeft, type EventRow } from './types'

const base = {
  id: '1', organizer_id: 'o', title: 'T', description: 'D', category: 'Technical', venue: 'V',
  start_at: new Date().toISOString(), end_at: new Date().toISOString(),
  registration_opens_at: new Date().toISOString(), registration_closes_at: new Date().toISOString(),
  capacity: 10, status: 'published' as const, created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
} satisfies EventRow

describe('seatsLeft', () => {
  it('returns capacity minus confirmed', () => {
    expect(seatsLeft({ ...base, confirmed_count: 3 })).toBe(7)
  })
  it('never goes negative', () => {
    expect(seatsLeft({ ...base, confirmed_count: 99 })).toBe(0)
  })
  it('treats missing counts as zero', () => {
    expect(seatsLeft(base)).toBe(10)
  })
})

describe('isUpcoming', () => {
  const now = new Date('2026-12-27T10:00:00Z')
  it('keeps events that have not started', () => {
    expect(isUpcoming({ start_at: '2026-12-28T10:00:00Z' }, now)).toBe(true)
  })
  it('drops events whose start time has passed', () => {
    expect(isUpcoming({ start_at: '2026-12-26T10:00:00Z' }, now)).toBe(false)
  })
  it('treats an event starting exactly now as upcoming', () => {
    expect(isUpcoming({ start_at: '2026-12-27T10:00:00Z' }, now)).toBe(true)
  })
})
