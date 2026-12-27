import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import ErrorBoundary from './ErrorBoundary'
import NotFound from '../pages/NotFound'
import ErrorState from './ErrorState'
import { CardGridSkeleton } from './Skeleton'

function Boom(): never {
  throw new Error('kaboom')
}

describe('ErrorBoundary', () => {
  beforeEach(() => {
    // React logs caught render errors; keep test output clean.
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })
  afterEach(() => vi.restoreAllMocks())

  it('renders children when nothing throws', () => {
    render(<ErrorBoundary><p>safe content</p></ErrorBoundary>)
    expect(screen.getByText('safe content')).toBeTruthy()
  })

  it('shows a recoverable panel instead of a blank screen', () => {
    render(<ErrorBoundary><Boom /></ErrorBoundary>)
    expect(screen.getByRole('alert')).toBeTruthy()
    expect(screen.getByText(/Something went wrong/i)).toBeTruthy()
    expect(screen.getByText('kaboom')).toBeTruthy()
    expect(screen.getByRole('button', { name: /Try again/i })).toBeTruthy()
  })

  it('prefers a custom fallback when provided', () => {
    render(<ErrorBoundary fallback={<p>custom fallback</p>}><Boom /></ErrorBoundary>)
    expect(screen.getByText('custom fallback')).toBeTruthy()
  })
})

describe('NotFound page', () => {
  it('renders a 404 with a way back', () => {
    render(<MemoryRouter initialEntries={['/nope']}><NotFound /></MemoryRouter>)
    expect(screen.getByText('404')).toBeTruthy()
    expect(screen.getByRole('link', { name: /Explore events/i })).toBeTruthy()
  })
})

describe('ErrorState', () => {
  it('shows the message and fires retry', () => {
    const retry = vi.fn()
    render(<ErrorState message="network down" onRetry={retry} />)
    expect(screen.getByText('network down')).toBeTruthy()
    screen.getByRole('button', { name: /Try again/i }).click()
    expect(retry).toHaveBeenCalledOnce()
  })
})

describe('Skeletons', () => {
  it('are announced as loading, not as content', () => {
    render(<CardGridSkeleton count={2} />)
    expect(screen.getByRole('status')).toBeTruthy()
  })
})

describe('routing', () => {
  function Harness({ path }: { path: string }) {
    return (
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/" element={<p>home page</p>} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </MemoryRouter>
    )
  }

  it('matches the catch-all route for an unknown path', () => {
    render(<Harness path="/this/does/not/exist" />)
    expect(screen.getByText('404')).toBeTruthy()
    expect(screen.queryByText('home page')).toBeNull()
  })

  it('still matches a known route', () => {
    render(<Harness path="/" />)
    expect(screen.getByText('home page')).toBeTruthy()
  })
})
