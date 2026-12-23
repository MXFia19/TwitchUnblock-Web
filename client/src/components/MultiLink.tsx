import { t } from '../i18n'
import { cn } from '../lib/cn'
import { MAX_TILES, useMulti } from '../multi/engine-multi'
import { PATHS } from '../router'
import { CountBadge } from './CountBadge'

/** the multi-live, with how many videos wait in it */
export function MultiLink({ isCurrent, className }: { isCurrent: boolean; className: string }) {
  const { tiles } = useMulti()
  const label = tiles.length ? `${t('multi_title')} · ${tiles.length}/${MAX_TILES}` : t('multi_title')
  return (
    <a
      href={PATHS.multi(tiles.map((x) => x.key))}
      aria-current={isCurrent ? 'page' : undefined}
      aria-label={label}
      className={cn('relative [--badge-right:-14px] [--badge-top:-5px]', className)}
    >
      {t('multi_title')}
      <MultiCount />
    </a>
  )
}

export const MultiCount = () => <CountBadge count={useMulti().tiles.length} />
