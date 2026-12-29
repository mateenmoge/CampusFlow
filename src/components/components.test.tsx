import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import ErrorBoundary from './ErrorBoundary'
import NotFound from '../pages/NotFound'
import ErrorState from './ErrorState'
import { CardGridSkeleton } from './Skeleton'
import { ToastProvider, useToast } from './Toast'
import ProtectedRoute from './ProtectedRoute'

const useAuthMock = vi.hoisted(() => vi.fn())
vi.mock('../context/AuthContext', () => ({ useAuth: useAuthMock }))

function renderProtected(auth: object, roles?: ('student' | 'organizer' | 'admin')[]) {
  useAuthMock.mockReturnValue(auth)
  return render(
    <MemoryRouter initialEntries={['/protected']}>
      <Routes>
        <Route path="/protected" element={<ProtectedRoute roles={roles}>
          <p>protected content</p>
        </ProtectedRoute>} />
        <Route path="/dashboard" element={<p>dashboard</p>} />
        <Route path="/login" element={<p>login</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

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

  describe('ProtectedRoute authorization', () => {
    it('shows a loading state while authentication is unresolved', () => {
      renderProtected({ user: null, profile: null, profileError: null, loading: true })
      expect(screen.getByRole('status', { name: 'Loading your account' })).toBeTruthy()
    })

    it('fails closed when the authenticated user profile is missing', () => {
      const refreshProfile = vi.fn()
      renderProtected({
        user: { id: 'student-id' },
        profile: null,
        profileError: 'profile fetch failed',
        loading: false,
        refreshProfile,
        signOut: vi.fn(),
      })
      expect(screen.getByRole('alert').textContent).toMatch(/Protected pages remain locked/)
      expect(screen.queryByText('protected content')).toBeNull()
      screen.getByRole('button', { name: 'Try again' }).click()
      expect(refreshProfile).toHaveBeenCalledOnce()
    })

    it('denies students organizer/admin pages and organizers admin pages', () => {
      const student = renderProtected({
        user: { id: 'student-id' },
        profile: { role: 'student' },
        loading: false,
      }, ['organizer', 'admin'])
      expect(screen.getByText('dashboard')).toBeTruthy()
      expect(screen.queryByText('protected content')).toBeNull()
      student.unmount()

      renderProtected({
        user: { id: 'organizer-id' },
        profile: { role: 'organizer' },
        loading: false,
      }, ['admin'])
      expect(screen.getByText('dashboard')).toBeTruthy()
      expect(screen.queryByText('protected content')).toBeNull()
    })

    it('allows an administrator through an admin-only route', () => {
      renderProtected({
        user: { id: 'admin-id' },
        profile: { role: 'admin' },
        loading: false,
      }, ['admin'])
      expect(screen.getByText('protected content')).toBeTruthy()
    })
  })

  it('still matches a known route', () => {
    render(<Harness path="/" />)
    expect(screen.getByText('home page')).toBeTruthy()
  })
})

describe('Toasts', () => {
  it('renders a message pushed through the hook and can be dismissed', async () => {
    function Trigger() {
      const toast = useToast()
      return <button onClick={() => toast.push('Saved!', 'success')}>fire</button>
    }
    render(<ToastProvider><Trigger /></ToastProvider>)
    screen.getByRole('button', { name: 'fire' }).click()
    expect(await screen.findByText('Saved!')).toBeTruthy()
    screen.getByRole('button', { name: /Dismiss/i }).click()
    await waitFor(() => expect(screen.queryByText('Saved!')).toBeNull())
  })

  it('is safe to use without a provider (tests, isolated stories)', () => {
    let api: ReturnType<typeof useToast> | undefined
    function Orphan() {
      api = useToast()
      return <p>orphan ok</p>
    }
    render(<Orphan />)
    expect(() => api?.push('no provider')).not.toThrow()
    expect(screen.getByText('orphan ok')).toBeTruthy()
  })
})
