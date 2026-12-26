import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import type { Channel } from '../engine'
import { t } from '../i18n'
import { cn } from '../lib/cn'
import { popoverDropdown, resizeToContent } from '../lib/surface'
import type { Async } from '../lib/useAsync'
import { addToMulti, toggleChannel, useMulti } from '../multi/engine-multi'
import { searchBoth, type Hit } from '../search'
import { useKickOn } from '../site'
import { Avatar } from './Avatar'
import { HitStatus } from './HitStatus'
import { Icon } from './Icon'
import { SharedLayoutBg } from './SharedLayoutBg'
import { SiteBadge } from './SiteMark'

export const ADD_ID = 'multi-add'

type Props = { followed: Async<Channel[]>; hasButton: boolean }

export function AddVideos({ followed, hasButton }: Props) {
  const isKickShown = useKickOn()
  const [q, setQ] = useState('')
  const [found, setFound] = useState<{ q: string; channels: Hit[] }>({ q: '', channels: [] })
  const { tiles } = useMulti()
  const input = useRef<HTMLInputElement>(null)
  const query = q.trim()
  // links and numbers are videos
  const isName = query.length >= 2 && !/[/.]|^\d+$/.test(query)

  useEffect(() => {
    if (!isName) return
    let isCurrent = true
    const timer = setTimeout(async () => {
      const { channels, late } = await searchBoth(query, isKickShown)
      if (!isCurrent) return
      setFound({ q: query, channels })
      const all = await late
      if (isCurrent && all) setFound({ q: query, channels: all })
    }, 250)
    return () => { isCurrent = false; clearTimeout(timer) }
  }, [query, isName, isKickShown])

  // the button that opened it changes with the first video, and a full page has none
  const isFull = tiles.length > 0 && !hasButton
  useLayoutEffect(() => {
    const pop = document.getElementById(ADD_ID)
    if (!pop?.matches(':popover-open')) return
    if (!isFull) return place(pop)
    // lets the last check finish drawing
    const timer = setTimeout(() => pop.hidePopover(), 500)
    return () => clearTimeout(timer)
  }, [hasButton, isFull])

  const live = followed.status === 'ready' ? followed.data.filter((c) => c.stream) : []
  const rows: Hit[] = isName ? found.channels : live.map((c) => ({ ...c, viewers: c.stream?.viewers ?? 0 }))
  const isIn = (login: string) => tiles.some((x) => x.key === login)

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!query) return
    const first = isName && found.q === query ? found.channels[0] : undefined
    if (first ? !isIn(first.login) : true) {
      if (first) toggleChannel(first.login, first.name)
      else if (!addToMulti(query)) return
    }
    setQ('')
  }

  return (
    <>
      {hasButton && (
        <button type="button" popoverTarget={ADD_ID} aria-label={t('multi_add')} title={t('multi_add')} className="press grid size-7 shrink-0 place-items-center rounded-full bg-surface shadow-field hover:bg-raised">
          <Icon name="plus" className="size-4" />
        </button>
      )}
      <div
        id={ADD_ID}
        ref={popoverDropdown}
        popover="auto"
        role="dialog"
        aria-label={t('multi_add')}
        onBeforeToggle={(e) => { if (e.newState === 'open') place(e.currentTarget) }}
        onToggle={(e) => {
          if (e.newState === 'closed') setQ('')
          // on touch screens the keyboard would cover the list
          else if (matchMedia('(pointer: fine)').matches) input.current?.focus()
        }}
        className="t-dropdown fixed inset-auto m-0 w-88 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-line-strong bg-surface p-0 text-fg shadow-float"
      >
        <form onSubmit={onSubmit} className="border-b border-line p-2">
          <input
            ref={input}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label={t('watch_search_ph')}
            placeholder={t('watch_search_ph')}
            maxLength={120}
            enterKeyHint="go"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            className="h-10 w-full rounded-full bg-panel px-4 text-sm outline-none shadow-field transition-shadow duration-150 placeholder:text-subtle focus:shadow-field-focus max-sm:text-base"
          />
        </form>
        <div ref={resizeToContent} className="t-resize overflow-hidden">
          <div className={cn('relative transition-opacity duration-150', isName && found.q !== query && 'opacity-60')}>
            {rows.length > 0 && (
              <>
                <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-2 bg-surface [-webkit-mask-image:linear-gradient(to_bottom,black,transparent)]" />
                <div className="max-h-[min(360px,var(--room))] overflow-y-auto overscroll-contain p-2">
                  <SharedLayoutBg as="ul">
                    {rows.map((c) => (
                      <li key={c.login}>
                        <button
                          type="button"
                          aria-pressed={isIn(c.login)}
                          onClick={() => toggleChannel(c.login, c.name)}
                          className="flex w-full items-center gap-3 rounded-lg px-2.5 py-1.5 text-left text-sm"
                        >
                          <span className="relative shrink-0">
                            <Avatar src={c.avatar} name={c.name} className="size-8 text-sm" />
                            <SiteBadge login={c.login} className="ring-surface" />
                          </span>
                          <span className="min-w-0 flex-1 truncate">{c.name}</span>
                          <span className="t-check">
                            <HitStatus channel={c} />
                            <Icon name="check" className="size-5 rounded-full bg-accent p-0.5 text-accent-fg" />
                          </span>
                        </button>
                      </li>
                    ))}
                  </SharedLayoutBg>
                </div>
                <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-2 bg-surface [-webkit-mask-image:linear-gradient(to_top,black,transparent)]" />
              </>
            )}
            {isName && found.q === query && !rows.length && <p role="status" className="px-4 py-3 text-sm text-muted">{t('no_result')}</p>}
          </div>
        </div>
      </div>
    </>
  )
}

function place(pop: HTMLElement) {
  const button = document.querySelector(`[popovertarget="${ADD_ID}"]`)
  if (!button) return
  const r = button.getBoundingClientRect()
  const width = Math.min(352, innerWidth - 32)
  const below = innerHeight - r.bottom
  const isUp = below < 320 && r.top > below
  pop.dataset.origin = isUp ? 'bottom-center' : 'top-center'
  pop.style.top = isUp ? 'auto' : `${r.bottom + 8}px`
  pop.style.bottom = isUp ? `${innerHeight - r.top + 8}px` : 'auto'
  // 57 px is the height of the field
  pop.style.setProperty('--room', `${Math.max(120, (isUp ? r.top : below) - 8 - 57 - 16)}px`)
  pop.style.left = `${Math.max(16, Math.min(r.left + r.width / 2 - width / 2, innerWidth - width - 16))}px`
}
