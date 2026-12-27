import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import Icon, { type IconName } from './ui/Icon'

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

const toneStyle: Record<Tone, { wrap: string; icon: IconName; badge: string }> = {
  success: { wrap: 'border-success-600/25 bg-success-50', icon: 'check', badge: 'bg-success-600' },
  error: { wrap: 'border-danger-600/25 bg-danger-50', icon: 'alert', badge: 'bg-danger-600' },
  info: { wrap: 'border-line bg-surface', icon: 'bell', badge: 'bg-brand-600' },
}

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
        className="fixed bottom-4 right-4 z-[60] flex w-[min(23rem,calc(100vw-2rem))] flex-col gap-2"
        role="status"
        aria-live="polite"
      >
        {items.map((t) => {
          const style = toneStyle[t.tone]
          return (
            <div
              key={t.id}
              className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-3 shadow-[var(--shadow-pop)] animate-rise ${style.wrap}`}
            >
              <span className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full text-white ${style.badge}`}>
                <Icon name={style.icon} size={13} />
              </span>
              <p className="flex-1 text-[13px] font-medium leading-relaxed text-ink-900">{t.message}</p>
              <button
                className="rounded-md p-1 text-ink-400 transition hover:bg-black/5 hover:text-ink-700"
                aria-label="Dismiss notification"
                onClick={() => setItems((prev) => prev.filter((x) => x.id !== t.id))}
              >
                <Icon name="close" size={14} />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}
