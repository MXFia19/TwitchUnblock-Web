import { t } from '../i18n'
import { cn } from '../lib/cn'
import { MAX_TILES, useMulti } from '../multi/engine-multi'
import { PATHS } from '../router'
import { Icon } from './Icon'

/** the multi-live, with how many videos wait in it */
export function MultiLink({ isCurrent, className }: { isCurrent: boolean; className?: string }) {
  const { tiles } = useMulti()
  const label = tiles.length ? `${t('multi_title')} · ${tiles.length}/${MAX_TILES}` : t('multi_title')
  return (
    <a
      href={PATHS.multi(tiles.map((x) => x.key))}
      aria-current={isCurrent ? 'page' : undefined}
      aria-label={label}
      title={label}
      className={cn('press relative grid size-10 place-items-center rounded-lg text-muted hover:text-fg aria-[current=page]:text-fg', className)}
    >
      <Icon name="layout-dashboard" />
      <MultiCount />
    </a>
  )
}

/** notification badge (03) */
export function MultiCount() {
  const count = useMulti().tiles.length
  return (
    <span aria-hidden="true" data-open={count > 0} className="t-badge">
      <span className="t-badge-dot grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-[11px] font-medium leading-none tabular-nums text-accent-fg ring-2 ring-bg">
        {count || ''}
      </span>
    </span>
  )
}
