import { describe, expect, it } from 'vitest'
import { normalizeRegistrations, type EventRow, type Registration } from './types'

const event = { id: 'e1', title: 'AI Workshop' } as EventRow

describe('normalizeRegistrations', () => {
  it('maps the raw PostgREST embed (events) onto event', () => {
    const rows = [{ id: 'r1', events: event } as unknown as Registration]
    expect(normalizeRegistrations(rows)[0].event?.title).toBe('AI Workshop')
  })

  it('keeps an already-normalized event', () => {
    const rows = [{ id: 'r1', event } as Registration]
    expect(normalizeRegistrations(rows)[0].event?.title).toBe('AI Workshop')
  })

  it('tolerates a missing embed', () => {
    const rows = [{ id: 'r1' } as Registration]
    expect(normalizeRegistrations(rows)[0].event).toBeUndefined()
  })
})
