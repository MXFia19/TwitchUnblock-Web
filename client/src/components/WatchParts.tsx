import { useState, useSyncExternalStore, type ReactNode } from 'react'
import { followedLogins, subscribeFollows, toggleFollow, type Channel } from '../engine'
import { t, ui } from '../i18n'
import { cn } from '../lib/cn'
import type { Async } from '../lib/useAsync'
import { PATHS } from '../router'
import { Avatar } from './Avatar'
import { Spinner } from './Spinner'

export const ACTION = 'press inline-flex h-9 items-center rounded-lg bg-surface px-3 text-sm font-medium shadow-field hover:bg-raised'
export const ACTION_ICON = 'size-9 rounded-lg bg-surface shadow-field hover:bg-raised aria-pressed:text-accent-hi'

/** always there, so it can fade out over the first frame */
export function WatchLoading({ isLoading }: { isLoading: boolean }) {
  return (
    <div role="status" className={cn('watch-loading absolute inset-0 grid place-items-center bg-black', !isLoading && 'is-done')}>
      {isLoading && <span className="sr-only">{t('loading')}</span>}
      <Spinner className="size-10" />
    </div>
  )
}

/** over the player when there is nothing to play. a link out, or a retry */
export function WatchMessage({ title, body, link, onRetry }: { title: string; body?: string; link?: { href: string; label: string }; onRetry?: () => void }) {
  return (
    <div className="watch-message absolute inset-0 grid place-items-center bg-panel p-6 text-center">
      <div className="max-w-sm">
        <h2 className="text-balance font-medium">{title}</h2>
        {body && <p className="mt-2 text-pretty text-sm text-muted">{body}</p>}
        {onRetry && <button type="button" onClick={onRetry} className="press mt-5 rounded-lg bg-accent px-3 py-1.5 text-sm font-medium shadow-depth text-accent-fg hover:bg-accent-hi">{ui('retry')}</button>}
        {link && <a href={link.href} className="press mt-5 inline-flex rounded-lg bg-fg px-3 py-1.5 text-sm font-medium text-bg">{link.label}</a>}
      </div>
    </div>
  )
}

type HeaderProps = {
  channel: { login: string; name: string; avatar: string }
  title?: string
  /** under the title: category, viewers, date… */
  meta?: ReactNode
  actions: ReactNode
}

const HEADER = 'mx-auto flex max-w-[calc((100dvh-200px)*16/9)] flex-wrap gap-3 px-4 py-3 sm:flex-nowrap lg:px-0 lg:py-4'

/** same measures as WatchHeader with a one-line title */
export function HeaderSkeleton() {
  return (
    <div className={HEADER}>
      <span className="size-12 shrink-0 rounded-full bg-surface" />
      <span className="flex min-w-0 flex-1 flex-col gap-2 py-1">
        <span className="h-4 w-32 rounded bg-surface" />
        <span className="h-3.5 w-4/5 rounded bg-surface" />
        <span className="h-3.5 w-40 rounded bg-surface" />
      </span>
      <span className="h-9 w-20 shrink-0 rounded-lg bg-surface" />
    </div>
  )
}

/** the name and photo open the channel's page */
export function WatchHeader({ channel: c, title, meta, actions }: HeaderProps) {
  const href = PATHS.videos(c.login)
  return (
    <header className={HEADER}>
      <a href={href} tabIndex={-1} aria-hidden="true" className="press channel-photo h-fit shrink-0 rounded-full"><Avatar src={c.avatar} name={c.name} className="size-12 text-lg" /></a>
      <div className="min-w-0 flex-1">
        <h1 title={c.name} className="flex font-medium">
          <a href={href} className="channel-name truncate transition-colors duration-150 hover:text-accent-hi">{c.name}</a>
        </h1>
        {title && <p title={title} className="line-clamp-2 text-pretty text-sm text-muted [overflow-wrap:anywhere]">{title}</p>}
        {meta && <p className="mt-1 flex flex-wrap items-center gap-x-3 text-sm">{meta}</p>}
      </div>
      <div className="flex shrink-0 items-start gap-2 max-sm:w-full">{actions}</div>
    </header>
  )
}

type FollowProps = {
  login: string
  followed: Async<Channel[]>
  /** beside another violet button */
  isPlain?: boolean
}

/** follows on this device. channels followed on Twitch get no button */
export function FollowButton({ login, followed, isPlain }: FollowProps) {
  const isLocal = useSyncExternalStore(subscribeFollows, followedLogins).includes(login)
  // just unfollowed: the list takes a moment to catch up
  const [isTouched, setIsTouched] = useState(false)
  const isOnTwitch = !isLocal && !isTouched && followed.status === 'ready' && followed.data.some((c) => c.login === login)
  if (isOnTwitch) return null
  return (
    <button type="button" aria-pressed={isLocal} onClick={() => { setIsTouched(true); toggleFollow(login) }} className={cn(ACTION, !isLocal && !isPlain && 'bg-accent text-accent-fg shadow-depth hover:bg-accent-hi')}>
      {isLocal ? t('following') : t('follow')}
    </button>
  )
}
