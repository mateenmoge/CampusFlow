import { Component, type ErrorInfo, type ReactNode } from 'react'

interface Props {
  children: ReactNode
  /** Shown instead of the default panel (e.g. a page-level fallback). */
  fallback?: ReactNode
}
interface State {
  error: Error | null
}

/**
 * Catches render errors so one broken screen never blanks the whole app.
 * React has no hook equivalent — this must be a class component.
 */
export default class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // In-app logging only: there is no error-tracking service configured.
    console.error('[CampusFlow] Unhandled UI error', error, info.componentStack)
  }

  render() {
    const { error } = this.state
    if (!error) return this.props.children
    if (this.props.fallback) return this.props.fallback

    return (
      <div role="alert" className="card p-6 my-6 border-red-200 bg-red-50">
        <h2 className="text-lg font-medium text-red-800">Something went wrong on this screen</h2>
        <p className="text-sm text-red-700 mt-1">
          The rest of the app still works. You can retry, or go back to a safe page.
        </p>
        <pre className="mt-3 text-xs text-red-900 bg-white/70 rounded-lg p-3 overflow-x-auto">
          {error.message}
        </pre>
        <div className="mt-4 flex gap-2">
          <button className="btn-primary" onClick={() => this.setState({ error: null })}>
            Try again
          </button>
          <button className="btn-secondary" onClick={() => { window.location.href = '/' }}>
            Go to home
          </button>
        </div>
      </div>
    )
  }
}
