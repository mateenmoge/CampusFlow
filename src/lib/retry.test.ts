import { describe, expect, it, vi } from 'vitest'
import { fetchWithRetry } from './retry'

const ok = { data: [1], error: null }
const transient = { data: null, error: { message: 'TypeError: Failed to fetch' } }
const denied = { data: null, error: { message: 'permission denied for table events', status: 403 } }

describe('fetchWithRetry', () => {
  it('returns the first success without retrying', async () => {
    const run = vi.fn().mockResolvedValue(ok)
    const res = await fetchWithRetry(run, { baseDelayMs: 1 })
    expect(res).toEqual(ok)
    expect(run).toHaveBeenCalledTimes(1)
  })

  it('retries a network failure and succeeds', async () => {
    const run = vi.fn().mockResolvedValueOnce(transient).mockResolvedValueOnce(ok)
    const res = await fetchWithRetry(run, { baseDelayMs: 1 })
    expect(res).toEqual(ok)
    expect(run).toHaveBeenCalledTimes(2)
  })

  it('gives up after the configured retries', async () => {
    const run = vi.fn().mockResolvedValue(transient)
    const res = await fetchWithRetry(run, { retries: 2, baseDelayMs: 1 })
    expect(res.error).toBeTruthy()
    expect(run).toHaveBeenCalledTimes(3) // initial + 2 retries
  })

  it('does not retry an authorisation error', async () => {
    const run = vi.fn().mockResolvedValue(denied)
    await fetchWithRetry(run, { baseDelayMs: 1 })
    expect(run).toHaveBeenCalledTimes(1)
  })

  it('does not retry a zero-row response', async () => {
    const run = vi.fn().mockResolvedValue({ data: null, error: { message: 'no rows', code: 'PGRST116' } })
    await fetchWithRetry(run, { baseDelayMs: 1 })
    expect(run).toHaveBeenCalledTimes(1)
  })
})
