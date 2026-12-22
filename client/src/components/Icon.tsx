import { ICONS, type IconName } from '../icons'
import { cn } from '../lib/cn'

type Props = { name: IconName; className?: string }

/** Ícono Keyline decorativo (cada trazo trae su propio fill/stroke). El texto
 *  accesible lo pone el botón que lo contiene. */
export const Icon = ({ name, className }: Props) => (
  <svg
    viewBox="0 0 24 24"
    aria-hidden="true"
    className={cn('size-5 shrink-0', className)}
    dangerouslySetInnerHTML={{ __html: ICONS[name] }}
  />
)
