import { useEffect, useRef, useState, type FocusEvent, type KeyboardEvent, type ReactNode } from 'react'
import { getLiveStreams, getTopCategories, searchCategories, searchChannels, type Category, type ChannelHit } from '../engine'
import { t, ui } from '../i18n'
import { cn } from '../lib/cn'
import { searchKick, type KickHit } from '../kick'
import { askOnce } from '../lib/keep'
import { pastedPath } from '../lib/pastedPath'
import { popoverDropdown, resizeToContent } from '../lib/surface'
import { useAsync } from '../lib/useAsync'
import { useViewers } from '../lib/viewers'
import { hasTag, useHiddenCategories, useHiddenChannels, useHiddenTags } from '../lists'
import { navigate, PATHS } from '../router'
import { isKickOn } from '../site'
import { isTv } from '../tv/remote'
import { Avatar } from './Avatar'
import { Icon } from './Icon'
import { SharedLayoutBg } from './SharedLayoutBg'
import { SiteBadge } from './SiteMark'
import { Spinner } from './Spinner'
import { Viewers } from './Viewers'

const RESULTS_ID = 'search-results'
// so the categories show below without scrolling
const MAX_CHANNELS = 7
const MAX_CATEGORIES = 5
const MAX_POPULAR = 5
const MIN_WIDTH_PX = 360
const MARGIN_PX = 16
const WARM_MS = 1000
// a slow answer from Kick does not hold Twitch's
const KICK_WAIT_MS = 800

// the same names the browse pages use
const LIVES_KEY = 'live:VIEWER_COUNT'
const CATEGORIES_KEY = 'categories'
const loadLives = () => getLiveStreams('VIEWER_COUNT')
const loadCategories = () => getTopCategories()

function warm() {
  askOnce(LIVES_KEY, loadLives).catch(() => {})
  askOnce(CATEGORIES_KEY, loadCategories).catch(() => {})
}

type Hit = ChannelHit | KickHit
type Results = { q: string; channels: Hit[]; categories: Category[] } | null

const isLive = (c: Hit) => c.viewers != null || ('isLive' in c && c.isLive)

/** one from each site in turn, after the exact name: live, then offline */
function mixed(q: string, twitch: ChannelHit[], kick: KickHit[]) {
  const all: Hit[] = Array.from({ length: Math.max(twitch.length, kick.length) }, (_, i) => [twitch[i], kick[i]]).flat().filter(Boolean)
  const rank = (c: Hit) => (c.name.toLowerCase() !== q.toLowerCase() ? 2 : isLive(c) ? 0 : 1)
  return all.toSorted((a, b) => rank(a) - rank(b)).slice(0, MAX_CHANNELS)
}

export function SearchBox() {
  const [q, setQ] = useState('')
  const [results, setResults] = useState<Results>(null)
  const box = useRef<HTMLLabelElement>(null)
  const pop = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const query = q.trim()
  const isSearching = query.length >= 2
  const [isOpen, setIsOpen] = useState(false)
  // apart from the text, so it does not change while it closes
  const [isPopular, setIsPopular] = useState(false)
  const pasted = pastedPath(query)
  const isStale = isSearching && !pasted && results?.q !== query

  // ready before the first click, once the page has what it needs
  useEffect(() => {
    if (isTv) return
    const timer = setTimeout(warm, WARM_MS)
    return () => clearTimeout(timer)
  }, [])

  useEffect(() => {
    if (query.length < 2 || pasted) return
    let isCurrent = true
    const timer = setTimeout(() => {
      const kick = isKickOn() ? searchKick(query).catch(() => []) : Promise.resolve([])
      const soon = Promise.race([kick, new Promise<KickHit[]>((done) => { setTimeout(done, KICK_WAIT_MS, []) })])
      Promise.all([searchChannels(query).catch(() => []), searchCategories(query).catch(() => [])])
        .then(async ([twitch, categories]) => {
          const onKick = await (twitch.length || categories.length ? soon : kick)
          if (!isCurrent) return
          setResults({ q: query, channels: mixed(query, twitch, onKick), categories })
          // at the end, or the list would move under the pointer
          void kick.then((late) => { if (isCurrent && late !== onKick) setResults({ q: query, channels: [...twitch, ...late], categories }) })
        })
    }, 250)
    return () => { isCurrent = false; clearTimeout(timer) }
  }, [query, pasted])

  const open = () => {
    const el = pop.current
    const r = box.current?.getBoundingClientRect()
    if (!el || !r || el.matches(':popover-open')) return
    setIsPopular(!isSearching)
    // on a phone the field is too narrow for the names
    const width = Math.max(r.width, Math.min(innerWidth - 2 * MARGIN_PX, MIN_WIDTH_PX))
    const left = Math.min(r.left, innerWidth - MARGIN_PX - width)
    Object.assign(el.style, { top: `${r.bottom + 8}px`, left: `${left}px`, width: `${width}px` })
    el.showPopover()
  }
  const close = () => pop.current?.matches(':popover-open') && pop.current.hidePopover()
  const pick = () => { close(); setQ('') }
  // on a tv an open menu keeps the remote inside
  const suggest = () => { if (isSearching || !isTv) open() }
  const clear = () => {
    setQ('')
    input.current?.focus()
    if (isTv) return void close()
    open()
    setIsPopular(true)
  }

  const onType = (value: string) => {
    const isShort = value.trim().length < 2
    setQ(value)
    if (isShort && isTv) return void close()
    // refining a search keeps the old results until the new ones land
    if (!isSearching) setResults(null)
    open()
    setIsPopular(isShort)
  }

  const onFocus = (e: FocusEvent<HTMLInputElement>) => {
    // a press opens on its click: opened before the pointer is up, the browser closes it
    if (!isSearching || box.current?.matches(':active')) return
    // the menu gives the focus back as it closes
    if (!pop.current?.contains(e.relatedTarget)) open()
  }

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    // the browser would only clear it, and leave the menu open
    if (e.key === 'Escape' && q) {
      e.preventDefault()
      return pick()
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (!isOpen) return suggest()
      pop.current?.querySelector<HTMLAnchorElement>('a')?.focus()
    }
    if (e.key !== 'Enter' || !isSearching || isStale) return
    const first = pop.current?.querySelector<HTMLAnchorElement>('a')
    if (!first) return
    navigate(first.href)
    pick()
  }

  return (
    <>
      <label ref={box} data-tour="search" onPointerEnter={isTv ? undefined : warm} className="flex h-10 min-w-0 flex-1 cursor-text items-center gap-2 rounded-full bg-surface pl-4 pr-3 text-sm text-subtle shadow-field transition-shadow duration-150 focus-within:shadow-field-focus">
        <span className="sr-only">{t('search')}</span>
        {/* the blank placeholder lets :placeholder-shown tell when it is empty */}
        <span className="relative flex min-w-0 flex-1">
          <input
            ref={input}
            type="search"
            autoComplete="off"
            placeholder=" "
            value={q}
            aria-controls={RESULTS_ID}
            aria-expanded={isOpen}
            onChange={(e) => onType(e.target.value)}
            onFocus={onFocus}
            onClick={suggest}
            onKeyDown={onKeyDown}
            className="peer min-w-0 flex-1 cursor-text bg-transparent text-fg outline-none [&::-webkit-search-cancel-button]:hidden"
          />
          <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 hidden max-w-full items-center truncate peer-placeholder-shown:flex">
            <span className="sm:hidden">{t('search')}</span>
            <span className="truncate max-sm:hidden">{ui('searchPlaceholder')}</span>
          </span>
        </span>
        <button
          type="button"
          onClick={clear}
          aria-label={ui('clearSearch')}
          className={cn(
            '-mx-1.5 grid size-7 shrink-0 cursor-pointer place-items-center rounded-full transition-[opacity,scale,visibility,color] duration-150 ease-out hover:text-fg motion-reduce:transition-none',
            !q && 'invisible scale-75 opacity-0',
          )}
        >
          <Icon name="x" className="size-4" />
        </button>
        <Icon name="search" className="size-4" />
      </label>
      <div
        id={RESULTS_ID}
        ref={(el) => { pop.current = el; return popoverDropdown(el) }}
        popover="auto"
        onBeforeToggle={(e) => setIsOpen(e.newState === 'open')}
        data-origin="top-center"
        className="t-dropdown fixed inset-auto m-0 overflow-hidden rounded-xl border border-line-strong bg-surface p-0 text-fg shadow-float"
      >
        <div ref={resizeToContent} className="t-resize overflow-hidden">
          <div aria-busy={isStale}>
            {isPopular ? <Popular isOpen={isOpen} onPick={pick} /> : pasted ? <PastedLink href={pasted} onPick={pick} /> : <SearchResults results={results} isStale={isStale} onPick={pick} />}
          </div>
        </div>
      </div>
    </>
  )
}

function PastedLink({ href, onPick }: { href: string; onPick: () => void }) {
  return (
    <SharedLayoutBg as="ul" className="p-1.5">
      <li>
        <ResultLink href={href} onPick={onPick}>
          <Icon name="link" className="size-[18px] text-muted" />
          <span className="shrink-0">{ui('openLink')}</span>
          <span className="min-w-0 flex-1 truncate text-end text-xs text-muted" dir="ltr">{href}</span>
        </ResultLink>
      </li>
    </SharedLayoutBg>
  )
}

/** the most watched right now, before anything is typed */
function Popular({ isOpen, onPick }: { isOpen: boolean; onPick: () => void }) {
  const lives = useAsync(isOpen ? loadLives : null, { key: LIVES_KEY })
  const top = useAsync(isOpen ? loadCategories : null, { key: CATEGORIES_KEY })
  const channels = useHiddenChannels()
  const categories = useHiddenCategories()
  const tags = useHiddenTags()
  const isHidden = (id: string) => categories.some((c) => c.id === id)
  if (lives.status === 'loading' || top.status === 'loading') return <Loading />
  const streams = lives.status === 'ready' ? lives.data.items : []
  const games = top.status === 'ready' ? top.data.items : []
  if (!streams.length && !games.length) return <Message>{ui('loadFailed')}</Message>
  return (
    <Lists
      channels={streams.filter((s) => !channels.some((c) => c.login === s.login) && !isHidden(s.gameId) && !hasTag(s, tags)).slice(0, MAX_POPULAR)}
      categories={games.filter((c) => !isHidden(c.id)).slice(0, MAX_POPULAR)}
      onPick={onPick}
    />
  )
}

function SearchResults({ results, isStale, onPick }: { results: Results; isStale: boolean; onPick: () => void }) {
  if (!results) return <Loading />
  const categories = results.categories.slice(0, MAX_CATEGORIES)
  if (!results.channels.length && !categories.length) return <Message>{t('no_result')}</Message>
  return <Lists channels={results.channels} categories={categories} isStale={isStale} onPick={onPick} />
}

const Loading = () => <p role="status" className="grid h-16 place-items-center"><Spinner /><span className="sr-only">{t('loading')}</span></p>

const Message = ({ children }: { children: ReactNode }) => <p className="text-pretty px-4 py-3 text-sm text-muted" role="status">{children}</p>

type ListsProps = { channels: Hit[]; categories: Category[]; isStale?: boolean; onPick: () => void }

function Lists({ channels, categories, isStale, onPick }: ListsProps) {
  return (
    <div className={cn('relative transition-opacity duration-150', isStale && 'opacity-60')}>
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-4 bg-surface [-webkit-mask-image:linear-gradient(to_bottom,black,transparent)]" />
      <div className="max-h-[min(70dvh,480px)] overflow-y-auto overscroll-contain p-1.5">
        {channels.length > 0 && (
          <Group title={ui('channels')}>
            {channels.map((c) => (
              <li key={c.login}>
                <ResultLink href={PATHS.channel(c.login)} onPick={onPick}>
                  <span className="relative shrink-0">
                    <Avatar src={c.avatar} name={c.name} className="size-8 text-sm" />
                    <SiteBadge login={c.login} className="ring-surface" />
                  </span>
                  <span className="min-w-0 flex-1 truncate">{c.name}</span>
                  <Status channel={c} />
                </ResultLink>
              </li>
            ))}
          </Group>
        )}
        {categories.length > 0 && (
          <Group title={t('nav_categories')}>
            {categories.map((c) => (
              <li key={c.id}>
                <ResultLink href={PATHS.category(c.slug)} onPick={onPick}>
                  {c.box ? <img src={c.box} alt="" className="img-edge h-10 w-[30px] shrink-0 rounded object-cover" /> : <span className="h-10 w-[30px] shrink-0 rounded bg-raised" />}
                  <span className="min-w-0 flex-1 truncate">{c.name}</span>
                  {c.viewers != null && <Viewers value={c.viewers} className="shrink-0 text-muted" />}
                </ResultLink>
              </li>
            ))}
          </Group>
        )}
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-4 bg-surface [-webkit-mask-image:linear-gradient(to_top,black,transparent)]" />
    </div>
  )
}

function Status({ channel: c }: { channel: Hit }) {
  if (c.viewers != null) return <LiveViewers login={c.login} viewers={c.viewers} />
  return <span className={cn('shrink-0 text-xs', isLive(c) ? 'font-medium text-live-hi' : 'text-muted')}>{t(isLive(c) ? 'live_now' : 'offline')}</span>
}

function LiveViewers({ login, viewers }: { login: string; viewers: number }) {
  return <Viewers value={useViewers(login, viewers)} className="shrink-0 text-muted" />
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="py-1">
      <h3 className="px-2.5 pb-1 pt-2 text-xs font-medium text-subtle">{title}</h3>
      <SharedLayoutBg as="ul">{children}</SharedLayoutBg>
    </section>
  )
}

function ResultLink({ href, onPick, children }: { href: string; onPick: () => void; children: ReactNode }) {
  return (
    <a href={href} onClick={onPick} className="flex items-center gap-3 rounded-lg px-2.5 py-1.5 text-sm">
      {children}
    </a>
  )
}
