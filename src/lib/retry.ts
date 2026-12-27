/**
 * Retries a failed Supabase read with exponential backoff.
 *
 * Only transient failures are retried (network errors and 5xx). A denied RLS
 * query or a validation error is returned immediately — retrying those would
 * just delay the error the user needs to see.
 */
export interface SupabaseResult<T> {
  data: T | null
  error: { message: string; status?: number; code?: string } | null
}

const TRANSIENT_HINTS = ['fetch', 'network', 'timeout', 'aborted', 'connection', 'failed to fetch']

function isTransient(error: SupabaseResult<unknown>['error']): boolean {
  if (!error) return false
  if (error.code === 'PGRST116') return false // zero rows: a real answer, not a failure
  if (typeof error.status === 'number' && error.status >= 500) return true
  const msg = error.message.toLowerCase()
  return TRANSIENT_HINTS.some((hint) => msg.includes(hint))
}

// Supabase query builders are PromiseLike, not full Promises.
export async function fetchWithRetry<T>(
  run: () => PromiseLike<SupabaseResult<T>>,
  { retries = 2, baseDelayMs = 300 }: { retries?: number; baseDelayMs?: number } = {},
): Promise<SupabaseResult<T>> {
  let result: SupabaseResult<T> = await run()
  for (let attempt = 0; attempt < retries && isTransient(result.error); attempt++) {
    const delay = baseDelayMs * 2 ** attempt
    await new Promise((resolve) => setTimeout(resolve, delay))
    result = await run()
  }
  return result
}
