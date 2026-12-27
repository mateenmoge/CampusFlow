/** Skeleton placeholders — sized like the real cards so nothing shifts when data lands. */
export function CardSkeleton() {
  return (
    <div className="card overflow-hidden" aria-hidden="true">
      <div className="skeleton h-32 rounded-none" />
      <div className="p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="skeleton h-5 w-2/3" />
        <div className="skeleton h-5 w-16 rounded-full" />
      </div>
      <div className="skeleton h-3 w-full mt-4" />
      <div className="skeleton h-3 w-5/6 mt-2" />
      <div className="skeleton h-3 w-1/2 mt-2" />
      <div className="skeleton h-4 w-24 mt-5" />
      </div>
    </div>
  )
}

export function CardGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4" role="status" aria-label="Loading events">
      {Array.from({ length: count }).map((_, i) => <CardSkeleton key={i} />)}
      <span className="sr-only">Loading…</span>
    </div>
  )
}

export function RowSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="space-y-3" role="status" aria-label="Loading">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="card p-4 flex items-center gap-4">
          <div className="skeleton h-10 w-10 rounded-full" />
          <div className="flex-1">
            <div className="skeleton h-4 w-1/3" />
            <div className="skeleton h-3 w-1/2 mt-2" />
          </div>
        </div>
      ))}
    </div>
  )
}
