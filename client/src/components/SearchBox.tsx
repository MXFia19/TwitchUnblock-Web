import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { searchCategories, searchChannels, type Category, type ChannelHit } from '../engine'
import { t, ui } from '../i18n'
import { cn } from '../lib/cn'
import { viewersShort } from '../lib/format'
import { pastedPath } from '../lib/pastedPath'
import { popoverDropdown, resizeToContent } from '../lib/surface'
import { navigate, PATHS } from '../router'
import { Avatar } from './Avatar'
import { Icon } from './Icon'
import { SharedLayoutBg } from './SharedLayoutBg'
import { Spinner } from './Spinner'

const RESULTS_ID = 'search-results'
const MAX_CATEGORIES = 5

type Results = { q: string; channels: ChannelHit[]; categories: Category[] } | null

/** results are plain links in a native popover, so Tab, Enter and Esc just work */
export function SearchBox() {
  const [q, setQ] = useState('')
  const [results, setResults] = useState<Results>(null)
  const box = useRef<HTMLLabelElement>(null)
  const pop = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const query = q.trim()
  const isOpen = query.length >= 2
  const pasted = pastedPath(query)
  const isStale = isOpen && !pasted && results?.q !== query

  // one search per pause, not per letter
  useEffect(() => {
    if (query.length < 2 || pasted) return
    let isCurrent = true
    const timer = setTimeout(() => {
      Promise.all([searchChannels(query).catch(() => []), searchCategories(query).catch(() => [])])
        .then(([channels, categories]) => isCurrent && setResults({ q: query, channels, categories }))
    }, 250)
    return () => { isCurrent = false; clearTimeout(timer) }
  }, [query, pasted])

  const open = () => {
    const el = pop.current
    const r = box.current?.getBoundingClientRect()
    if (!el || !r || el.matches(':popover-open')) return
    Object.assign(el.style, { top: `${r.bottom + 8}px`, left: `${r.left}px`, width: `${r.width}px` })
    el.showPopover()
  }
  const close = () => pop.current?.matches(':popover-open') && pop.current.hidePopover()
  const pick = () => { close(); setQ('') }
  const clear = () => { pick(); input.current?.focus() }

  const onType = (value: string) => {
    setQ(value)
    if (value.trim().length < 2) return void close()
    // a new search starts clean. refining one keeps the results until the new ones land
    if (!isOpen) setResults(null)
    open()
  }

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); pop.current?.querySelector<HTMLAnchorElement>('a')?.focus() }
    if (e.key !== 'Enter' || !isOpen || isStale) return
    const first = pop.current?.querySelector<HTMLAnchorElement>('a')
    if (!first) return
    navigate(first.href)
    pick()
  }

  return (
    <>
      <label ref={box} data-tour="search" className="flex h-10 min-w-0 flex-1 cursor-text items-center gap-2 rounded-full bg-surface pl-4 pr-3 text-sm text-subtle shadow-field transition-shadow duration-150 focus-within:shadow-field-focus">
        <span className="sr-only">{t('search')}</span>
        {/* placeholder=" " lets :placeholder-shown tell when it is empty */}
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
            onFocus={() => isOpen && open()}
            onKeyDown={onKeyDown}
            className="peer min-w-0 flex-1 cursor-text bg-transparent text-fg outline-none [&::-webkit-search-cancel-button]:hidden"
          />
          <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 hidden max-w-full items-center truncate peer-placeholder-shown:flex">
            <span className="sm:hidden">{t('search')}</span>
            <span className="truncate max-sm:hidden">{ui('searchPlaceholder')}</span>
          </span>
        </span>
        {/* always mounted, so it can fade out too */}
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
        data-origin="top-center"
        className="t-dropdown fixed inset-auto m-0 overflow-hidden rounded-xl border border-line-strong bg-surface p-0 text-fg shadow-float"
      >
        <div ref={resizeToContent} className="t-resize overflow-hidden">
          <div aria-busy={isStale}>
            {pasted ? <PastedLink href={pasted} onPick={pick} /> : <SearchResults results={results} isStale={isStale} onPick={pick} />}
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

function SearchResults({ results, isStale, onPick }: { results: Results; isStale: boolean; onPick: () => void }) {
  if (!results) {
    return <p role="status" className="grid h-16 place-items-center"><Spinner /><span className="sr-only">{t('loading')}</span></p>
  }
  const categories = results.categories.slice(0, MAX_CATEGORIES)
  if (!results.channels.length && !categories.length) {
    return <p className="text-pretty px-4 py-3 text-sm text-muted" role="status">{t('no_result')}</p>
  }
  return (
    <div className={cn('relative transition-opacity duration-150', isStale && 'opacity-60')}>
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-4 bg-surface [-webkit-mask-image:linear-gradient(to_bottom,black,transparent)]" />
      <div className="max-h-[min(70dvh,480px)] overflow-y-auto overscroll-contain p-1.5">
        {results.channels.length > 0 && (
          <Group title={ui('channels')}>
            {results.channels.map((c) => (
              <li key={c.login}>
                <ResultLink href={PATHS.channel(c.login)} onPick={onPick}>
                  <Avatar src={c.avatar} name={c.name} className="size-8 text-sm" />
                  <span className="min-w-0 flex-1 truncate">{c.name}</span>
                  <span className="shrink-0 text-xs tabular-nums text-muted">
                    {c.viewers == null ? t('offline') : <><span className="mr-1.5 inline-block size-2 rounded-full bg-live" aria-hidden="true" />{viewersShort(c.viewers)}</>}
                  </span>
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

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="py-1">
      <h3 className="px-2.5 pb-1 pt-2 text-xs font-medium text-subtle">{title}</h3>
      <SharedLayoutBg as="ul">{children}</SharedLayoutBg>
    </section>
  )
}

function ResultLink({ href, onPick, children }: { href: string; onPick: () => void; children: React.ReactNode }) {
  return (
    <a href={href} onClick={onPick} className="flex items-center gap-3 rounded-lg px-2.5 py-1.5 text-sm">
      {children}
    </a>
  )
}
