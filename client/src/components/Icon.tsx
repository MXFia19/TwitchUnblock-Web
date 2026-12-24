import { ICONS, type IconName } from '../icons'
import { cn } from '../lib/cn'

type Props = { name: IconName; className?: string }

export const Icon = ({ name, className }: Props) => (
  <svg
    viewBox="0 0 24 24"
    aria-hidden="true"
    className={cn('size-5 shrink-0', className)}
    dangerouslySetInnerHTML={{ __html: ICONS[name] }}
  />
)
