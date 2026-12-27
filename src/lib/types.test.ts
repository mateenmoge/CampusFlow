import { describe, expect, it } from 'vitest'
import { seatsLeft, type EventRow } from './types'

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
