import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'

type Tone = 'success' | 'error' | 'info'
interface ToastItem { id: number; message: string; tone: Tone }

interface ToastApi {
  push: (message: string, tone?: Tone) => void
}

// No-op default so components can be rendered (and unit-tested) without a provider.
const ToastContext = createContext<ToastApi>({ push: () => {} })

export function useToast() {
  return useContext(ToastContext)
}

let nextId = 1

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])

  const push = useCallback((message: string, tone: Tone = 'info') => {
    const id = nextId++
    setItems((prev) => [...prev, { id, message, tone }])
    window.setTimeout(() => setItems((prev) => prev.filter((t) => t.id !== id)), 5000)
  }, [])

  const api = useMemo(() => ({ push }), [push])

  return (
    <ToastContext.Provider value={api}>
      {children}
      {/* aria-live so screen readers announce feedback without stealing focus */}
      <div
        className="fixed bottom-4 right-4 z-50 flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-2"
        role="status"
        aria-live="polite"
      >
        {items.map((t) => (
          <div
            key={t.id}
            className={`card px-4 py-3 shadow-lg border-l-4 ${
              t.tone === 'error' ? 'border-l-red-600' : t.tone === 'success' ? 'border-l-emerald-600' : 'border-l-blue-700'
            }`}
          >
            <div className="flex items-start gap-2">
              <span aria-hidden="true">{t.tone === 'error' ? '⚠️' : t.tone === 'success' ? '✅' : 'ℹ️'}</span>
              <p className="text-sm text-slate-800 flex-1">{t.message}</p>
              <button
                className="text-slate-400 hover:text-slate-700 text-sm leading-none"
                aria-label="Dismiss notification"
                onClick={() => setItems((prev) => prev.filter((x) => x.id !== t.id))}
              >
                ×
              </button>
            </div>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}
