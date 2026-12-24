import { useState } from 'react'
import { connect, connectError, useAnswer, useConnect, type ConnectError } from '../connect'
import { t, ui } from '../i18n'
import { cn } from '../lib/cn'
import { routeOf, useHref } from '../router'
import { ConnectAnswer, ErrorNote, LongList } from './ConnectAnswer'
import { Icon } from './Icon'

type Badge = { badgeSet: string; badgeVersion: string; key: string; title: string; imageUrl: string | null }
type Badges = { available: Badge[]; selected: string | null }

/** the badge next to the name in chat, everywhere and in the channel being watched */
export function ConnectBadge() {
  const { mismatch } = useConnect()
  const route = routeOf(new URL(useHref(), location.origin))
  const channel = route && 'login' in route ? route.login : ''
  if (mismatch) return <ErrorNote>{ui('connectMismatch', { e: mismatch.ext, s: mismatch.site })}</ErrorNote>
  return (
    <LongList>
      <div className="grid gap-6">
        <Group title={ui('everyChannel')} />
        {channel && <Group key={channel} title={channel} channel={channel} />}
      </div>
    </LongList>
  )
}

/** Twitch's own 72 px version */
const large = (url: string) => (/^https:\/\/static-cdn\.jtvnw\.net\/badges\/v1\/[\w-]+\/1$/.test(url) ? `${url.slice(0, -1)}3` : url)

function Group({ title, channel }: { title: string; channel?: string }) {
  const { data, error, reload } = useAnswer<Badges>(channel ? 'identity.channel' : 'identity.get', JSON.stringify(channel ? { channel } : {}))
  const [picked, setPicked] = useState<string | null>(null)
  const [problem, setProblem] = useState('')
  const selected = picked ?? data?.selected

  const pick = (b: Badge) => {
    if (b.key === selected) return
    const badge = { badgeSet: b.badgeSet, badgeVersion: b.badgeVersion }
    const before = picked
    // sent inside the click: the extension asks for a real one
    const done = channel ? connect.request('identity.setChannel', { channel, ...badge }) : connect.request('identity.setGlobal', badge)
    setPicked(b.key)
    setProblem('')
    done.catch((e: ConnectError) => {
      setPicked(before)
      setProblem(e.detail === 'BADGE_NOT_AVAILABLE' ? t('ci_unavailable') : connectError(e, true))
    })
  }

  return (
    <fieldset className="min-w-0">
      <legend className="mb-3 text-sm font-medium">{title}</legend>
      <ConnectAnswer error={error} isLoading={!data} onRetry={reload}>
        {data?.available.length === 0 && <p className="text-sm text-muted">{t('ci_none')}</p>}
        <div className="grid grid-cols-[repeat(auto-fill,minmax(4.5rem,1fr))] gap-2">
          {data?.available.map((b) => (
            <label key={b.key} title={b.title} className={cn('press relative grid cursor-pointer justify-items-center gap-1.5 rounded-xl bg-surface px-1.5 py-2.5 shadow-field hover:bg-raised tv:has-focus-visible:outline-2 tv:has-focus-visible:outline-fg', b.key === selected && 'bg-accent/25')}>
              <input type="radio" name={`badge-${channel ?? 'all'}`} checked={b.key === selected} onChange={() => pick(b)} className="sr-only" />
              {b.imageUrl ? <img src={large(b.imageUrl)} alt="" className="size-9 object-contain" /> : <Icon name="award" className="size-9 text-muted" />}
              <span className="w-full truncate text-center text-xs text-muted">{b.title}</span>
              {/* the check pops in on the picked one */}
              <span aria-hidden="true" className={cn('absolute right-1.5 top-1.5 grid size-4 place-items-center rounded-full bg-accent text-accent-fg transition-[scale,opacity] duration-150 ease-out motion-reduce:transition-none', b.key !== selected && 'scale-50 opacity-0')}><Icon name="check" className="size-3" /></span>
            </label>
          ))}
        </div>
        {problem && <div className="mt-3"><ErrorNote>{problem}</ErrorNote></div>}
      </ConnectAnswer>
    </fieldset>
  )
}
