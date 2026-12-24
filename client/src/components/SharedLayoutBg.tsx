import type { HTMLAttributes, Ref } from 'react'
import { cn } from '../lib/cn'
import { hoverBackground } from '../lib/hoverBackground'

type Props = HTMLAttributes<HTMLElement> & { as?: 'div' | 'ul'; [data: `data-${string}`]: string }

const lightRows = (list: HTMLElement | null) => (list ? hoverBackground(list, 'inset-x-0 rounded-lg bg-raised') : undefined)

/** a list whose hover background glides from row to row. each direct child is a row */
export function SharedLayoutBg({ as = 'div', className, ...props }: Props) {
  const List = as as 'div'
  return <List ref={lightRows as Ref<HTMLDivElement>} className={cn('relative isolate flex w-full flex-col', className)} {...props} />
}
