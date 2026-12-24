import type { ReactNode } from 'react'
import type { IconName } from '../icons'
import { Icon } from './Icon'

type Props = { icon?: IconName; /** a drawing instead of the icon */ art?: ReactNode; title: string; link: { href: string; label: string } }

/** an empty list: what is missing and where to go next */
export function EmptyState({ icon, art, title, link }: Props) {
  return (
    <div className="grid justify-items-center px-6 py-14 text-center">
      {art}
      {icon && (
        <span className="grid size-14 place-items-center rounded-2xl bg-surface text-muted shadow-field">
          <Icon name={icon} className="size-6" />
        </span>
      )}
      <p className="mt-4 text-balance font-medium">{title}</p>
      <a href={link.href} className="press mt-5 inline-flex rounded-full bg-surface px-4 py-1.5 text-sm font-medium shadow-field hover:bg-raised">{link.label}</a>
    </div>
  )
}
