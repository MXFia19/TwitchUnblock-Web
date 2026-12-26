import { t } from '../i18n'
import { cn } from '../lib/cn'

/** over a picture */
export const PILL = 'absolute rounded-full bg-black/75 px-2 py-0.5 text-xs font-medium tabular-nums text-white shadow-depth-dark text-shadow-xs'

export function LiveBadge({ className }: { className?: string }) {
  return <span className={cn('absolute whitespace-nowrap rounded-full bg-live px-2 py-0.5 text-xs font-medium text-white shadow-depth-live text-shadow-xs', className)}>{t('live_now')}</span>
}
