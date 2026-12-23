import NumberFlow from '@number-flow/react'
import { useState } from 'react'

/** notification badge (03), over the top right corner of an icon */
export function CountBadge({ count }: { count: number }) {
  // on the way out it still shows the last number
  const [shown, setShown] = useState(count)
  if (count && count !== shown) setShown(count)
  return (
    <span aria-hidden="true" data-open={count > 0} className="t-badge">
      <span className="t-badge-dot">
        {/* its own box: the dot is display: block */}
        <span className="grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-[11px] font-medium leading-none tabular-nums text-accent-fg ring-2 ring-bg">
          {shown > 0 && <NumberFlow value={shown} />}
        </span>
      </span>
    </span>
  )
}
