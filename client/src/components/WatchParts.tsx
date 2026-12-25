import type { ReactNode } from 'react'
import { t, ui } from '../i18n'
import { cn } from '../lib/cn'
import { PATHS } from '../router'
import { Avatar } from './Avatar'
import { LiveBadge } from './Badge'
import { Spinner } from './Spinner'

export const ACTION = 'press inline-flex h-9 shrink-0 items-center whitespace-nowrap rounded-full bg-surface px-4 text-sm font-medium shadow-field hover:bg-raised'

// always mounted, so it can fade out over the first frame
export function WatchLoading({ isLoading }: { isLoading: boolean }) {
  return (
    <div role="status" className={cn('watch-loading absolute inset-0 grid place-items-center bg-black', !isLoading && 'is-done')}>
      {isLoading && <span className="sr-only">{t('loading')}</span>}
      <Spinner className="size-10" />
    </div>
  )
}

export function WatchMessage({ art, title, body, link, onRetry }: { art?: ReactNode; title: string; body?: string; link?: { href: string; label: string }; onRetry?: () => void }) {
  return (
    <div className="watch-message @container absolute inset-0 grid place-items-center bg-panel p-6 text-center">
      <div className="max-w-sm">
        {art && <div className="mx-auto mb-4 hidden w-52 @2xl:block">{art}</div>}
        <h2 className="text-balance font-medium">{title}</h2>
        {body && <p className="mt-2 whitespace-pre-line text-pretty text-sm text-muted">{body}</p>}
        {onRetry && <button type="button" onClick={onRetry} className="press mt-5 rounded-full bg-accent px-4 py-1.5 text-sm font-medium shadow-depth text-accent-fg hover:bg-accent-hover">{ui('retry')}</button>}
        {link && <a href={link.href} className={cn('press mt-5 inline-flex rounded-full bg-surface px-4 py-1.5 text-sm font-medium shadow-field hover:bg-raised', onRetry && 'ml-2')}>{link.label}</a>}
      </div>
    </div>
  )
}

type HeaderProps = {
  channel: { login: string; name: string; avatar: string }
  /** its page on another site */
  href?: string
  isLive?: boolean
  title?: string
  meta?: ReactNode
  actions: ReactNode
  stats?: ReactNode
}

const HEADER = 'mx-auto max-w-[calc((100dvh-200px)*16/9)] px-4 py-3 lg:px-0 lg:py-4'
const COLUMNS = 'flex flex-wrap gap-3 sm:flex-nowrap'

// same measures as WatchHeader with a one-line title
export function HeaderSkeleton() {
  return (
    <div className={cn(HEADER, COLUMNS)}>
      <span className="size-16 shrink-0 rounded-full bg-surface" />
      <span className="flex min-w-0 flex-1 flex-col gap-2 py-1">
        <span className="h-4 w-32 rounded bg-surface" />
        <span className="h-3.5 w-4/5 rounded bg-surface" />
        <span className="h-3.5 w-40 rounded bg-surface" />
      </span>
      <span className="h-9 w-32 shrink-0 rounded-full bg-surface" />
    </div>
  )
}

export function WatchHeader({ channel: c, href: site, isLive, title, meta, actions, stats }: HeaderProps) {
  const link = site ? { href: site, target: '_blank', rel: 'noopener noreferrer' } : { href: PATHS.videos(c.login) }
  return (
    <div className={cn(HEADER, '@container')}>
      <header className={COLUMNS}>
        <a data-glide {...link} tabIndex={-1} aria-hidden="true" className="press relative h-fit shrink-0">
          <span className="channel-photo block rounded-full"><Avatar src={c.avatar} name={c.name} className="size-16 text-2xl" /></span>
          {isLive && <LiveBadge className="-bottom-1 left-1/2 -translate-x-1/2 py-0 ring-2 ring-bg" />}
        </a>
        <div data-glide className="min-w-0 flex-1">
          <h1 title={c.name} className="flex font-medium">
            <a {...link} className="channel-name truncate transition-colors duration-150 hover:text-accent-hi">{c.name}</a>
          </h1>
          {title && <p title={title} className="line-clamp-2 text-pretty text-sm [overflow-wrap:anywhere]">{title}</p>}
          {meta && <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm max-sm:has-[ul]:flex-nowrap">{meta}</div>}
        </div>
        <div data-glide className="flex shrink-0 flex-col items-end gap-2 max-sm:w-full max-sm:flex-col-reverse max-sm:items-start">
          <div className="flex items-start gap-2 max-sm:flex-wrap">{actions}</div>
          {stats}
        </div>
      </header>
    </div>
  )
}
