import type { ReactNode } from 'react'

export interface Column<T> {
  key: string
  header: string
  /** Rendered in the table cell and in the mobile card row. */
  render: (row: T) => ReactNode
  /** Hide from the table on small screens only. */
  hideBelow?: 'sm' | 'md' | 'lg'
  className?: string
}

/**
 * One table implementation with a responsive alternative: a real <table> from md up,
 * and stacked label/value cards below that, so nothing requires horizontal scrolling.
 */
export default function DataTable<T extends { id?: string }>({
  columns,
  rows,
  empty,
  rowKey,
}: {
  columns: Column<T>[]
  rows: T[]
  empty?: ReactNode
  rowKey?: (row: T, index: number) => string
}) {
  if (rows.length === 0) return <>{empty}</>

  const hide = { sm: 'hidden sm:table-cell', md: 'hidden md:table-cell', lg: 'hidden lg:table-cell' }

  return (
    <>
      {/* desktop / tablet */}
      <div className="hidden md:block overflow-x-auto">
        <table className="data-table">
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c.key} scope="col" className={[c.hideBelow ? hide[c.hideBelow] : '', c.className ?? ''].join(' ')}>
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={rowKey ? rowKey(row, i) : (row.id ?? i)}>
                {columns.map((c) => (
                  <td key={c.key} className={[c.hideBelow ? hide[c.hideBelow] : '', c.className ?? ''].join(' ')}>
                    {c.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* mobile */}
      <ul className="md:hidden divide-y divide-line">
        {rows.map((row, i) => (
          <li key={rowKey ? rowKey(row, i) : (row.id ?? i)} className="p-4 space-y-2">
            {columns.map((c) => (
              <div key={c.key} className="flex items-start justify-between gap-3">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-500 pt-0.5">{c.header}</span>
                <span className="text-sm text-right min-w-0 break-words">{c.render(row)}</span>
              </div>
            ))}
          </li>
        ))}
      </ul>
    </>
  )
}
