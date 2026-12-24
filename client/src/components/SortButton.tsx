import { useLayoutEffect, useRef } from 'react'
import { cssEase, isStill } from '../chat/chat-motion'
import { cssMs } from '../lib/cssMs'
import type { IconName } from '../icons'
import { ui } from '../i18n'
import { cn } from '../lib/cn'
import { replaceUrl, type Sort } from '../router'
import { Icon } from './Icon'

const looks = (): Record<Sort, { icon: IconName; label: string }> => ({
  VIEWER_COUNT: { icon: 'users', label: ui('sortMost') },
  VIEWER_COUNT_ASC: { icon: 'user', label: ui('sortFewest') },
  RECENT: { icon: 'clock', label: ui('sortRecent') },
  NAME: { icon: 'a-arrow-down', label: ui('sortName') },
})

type Props = { sorts: readonly Sort[]; value: Sort; hrefOf: (sort: Sort) => string }

/** each click goes to the next order. it lives in the url, without a step back for each one */
export function SortButton({ sorts, value, hrefOf }: Props) {
  const look = looks()
  const next = sorts[(sorts.indexOf(value) + 1) % sorts.length]
  return (
    <button
      ref={useWidthOf(value)}
      type="button"
      title={ui('sortBy')}
      aria-label={`${ui('sortBy')}: ${look[value].label}`}
      onClick={() => replaceUrl(hrefOf(next))}
      className="press relative flex h-10 shrink-0 overflow-clip rounded-lg bg-surface px-3 text-sm font-medium shadow-field hover:bg-raised"
    >
      {/* only the current one takes room. the others fade where they were */}
      {(Object.keys(look) as Sort[]).map((sort) => (
        <span key={sort} aria-hidden={sort !== value} className={cn('t-soft flex h-full items-center gap-2 whitespace-nowrap', sort !== value && 'absolute left-3 top-0')}>
          <Icon name={look[sort].icon} className="size-[18px] text-muted" />
          <span className="max-lg:hidden">{look[sort].label}</span>
        </span>
      ))}
    </button>
  )
}

/** card resize (01): the width follows what it says */
function useWidthOf(value: Sort) {
  const button = useRef<HTMLButtonElement>(null)
  const last = useRef({ value, width: '' })
  const move = useRef<Animation>(null)
  // every render: a new language changes it too, and has its own transition
  useLayoutEffect(() => {
    const el = button.current!
    // halfway, when clicked in a row
    const from = move.current?.playState === 'running' ? getComputedStyle(el).width : last.current.width
    const isNew = value !== last.current.value
    if (isNew) move.current?.cancel()
    const { width } = getComputedStyle(el)
    if (isNew && from !== width && !isStill()) {
      move.current = el.animate([{ width: from }, { width }], { duration: cssMs('--resize-dur'), easing: cssEase('--resize-ease') })
    }
    last.current = { value, width }
  })
  return button
}
