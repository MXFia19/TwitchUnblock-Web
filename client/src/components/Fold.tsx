import type { ReactNode } from 'react'

/** a row that opens and closes its own space. what it holds stays mounted */
export function Fold({ isOpen, children }: { isOpen: boolean; children: ReactNode }) {
  return (
    <div className="t-fold grid shrink-0" data-open={isOpen} inert={!isOpen}>
      <div className="min-h-0 overflow-hidden">{children}</div>
    </div>
  )
}
