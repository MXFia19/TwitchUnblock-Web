import { useCallback, useId, useRef, useState, type MouseEvent } from 'react'
import { timeLabel, type ExtensionPanel } from '../engine'
import { lang, ui } from '../i18n'
import { cn } from '../lib/cn'
import { formatNumber, PERCENT, viewersShort } from '../lib/format'
import { useAsync } from '../lib/useAsync'
import { canDraw, loadWidget, type EmoteGroup, type Ranking, type Widget } from '../widgets'
import { Icon } from './Icon'
import { PillRadios } from './PillRadios'
import { SkeletonReveal } from './SkeletonReveal'

const CARD = 'overflow-hidden rounded-2xl bg-panel ring-1 ring-line'

export function ExtensionItem({ panel }: { panel: ExtensionPanel }) {
  return (
    <li className="absolute">
      <h3 className="mb-2 text-balance font-medium [overflow-wrap:anywhere]">{panel.name}</h3>
      {canDraw(panel) ? <Drawn panel={panel} /> : <Sample panel={panel} />}
    </li>
  )
}

function Drawn({ panel }: { panel: ExtensionPanel }) {
  const load = useCallback(() => loadWidget(panel), [panel])
  const widget = useAsync(load)
  return (
    <SkeletonReveal isLoading={widget.status === 'loading'} skeleton={<div className="t-skel-bar h-100 rounded-2xl bg-surface" />}>
      {widget.status === 'ready' && widget.data ? <Content widget={widget.data} /> : <Sample panel={panel} />}
    </SkeletonReveal>
  )
}

function Content({ widget }: { widget: Widget }) {
  if (widget.kind === 'emotes') return <Emotes groups={widget.groups} />
  if (widget.kind === 'hours') return <Hours days={widget.days} />
  return <Rankings rankings={widget.rankings} />
}

const rankingLabel = (id: Ranking['id']) => (id === 'cheers' ? 'Bits' : ui(`rank_${id}`))

function Rankings({ rankings }: { rankings: Ranking[] }) {
  const [shown, setShown] = useState(rankings[0].id)
  const name = useId()
  const at = rankings.findIndex((r) => r.id === shown)
  return (
    <div className={cn(CARD, 'p-3')}>
      {rankings.length > 1 && (
        <PillRadios name={name} label={ui('rankings')} isSmall options={rankings.map((r) => ({ id: r.id, label: rankingLabel(r.id) }))} value={shown} onChange={(id) => setShown(id as Ranking['id'])} />
      )}
      <div className="t-pages">
        {rankings.map((r, i) => (
          <div key={r.id} inert={i !== at} data-side={i < at ? 'before' : 'after'} className="px-1 pt-3">
            {(r.period || rankings.length === 1) && <p className="mb-1 text-xs text-muted">{[rankings.length === 1 && rankingLabel(r.id), r.period && ui(`period_${r.period}`)].filter(Boolean).join(' · ')}</p>}
            <ol>
              {r.rows.map((row, n) => (
                <li key={n} className="flex h-9 items-center gap-2 text-sm">
                  <span className="w-5 shrink-0 tabular-nums text-muted">{n + 1}</span>
                  {row.image && <img src={row.image} alt="" loading="lazy" decoding="async" className="size-6 shrink-0 object-contain" />}
                  <span title={row.name} className="min-w-0 flex-1 truncate">{row.name}</span>
                  <span title={formatNumber(row.value)} className="shrink-0 font-medium tabular-nums">{viewersShort(row.value)}</span>
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>
    </div>
  )
}

// a monday
const MONDAY = new Date(2024, 0, 1)
const dateOf = (day: number, hour: number) => new Date(MONDAY.getFullYear(), MONDAY.getMonth(), MONDAY.getDate() + day, hour)

const clock = () => new Date()

function Hours({ days }: { days: number[][] }) {
  const now = clock()
  const today = (now.getDay() + 6) % 7
  const most = Math.max(...days.flat())
  const short = new Intl.DateTimeFormat(lang(), { weekday: 'short' })
  const long = new Intl.DateTimeFormat(lang(), { weekday: 'long' })
  return (
    <div role="group" aria-label={ui('usualHours')} className={cn(CARD, 'p-4')}>
      <p className="mb-3 text-xs text-muted">{ui('usualHours')}</p>
      <div className="grid gap-y-0.5">
        {days.map((hours, day) => (
          <div key={day} className="flex items-center">
            <span className={cn('w-11 shrink-0 truncate text-xs text-muted', day === today && 'font-medium text-fg')}>{short.format(dateOf(day, 0))}</span>
            <div className="grid h-6 flex-1 grid-cols-24 gap-x-0.5">
              {hours.map((share, hour) => (
                <span
                  key={hour}
                  title={`${long.format(dateOf(day, hour))}, ${timeLabel(dateOf(day, hour).getTime())}: ${formatNumber(share, PERCENT)}`}
                  className={cn('rounded-xs', day === today && hour === now.getHours() && 'ring-2 ring-fg')}
                  style={{ background: `color-mix(in oklab, var(--color-accent) ${Math.round(share / most * 100)}%, var(--color-surface))` }}
                />
              ))}
            </div>
          </div>
        ))}
        <div aria-hidden="true" className="ms-11 grid grid-cols-4 whitespace-nowrap pt-1 text-xs tabular-nums text-muted">
          {[0, 6, 12, 18].map((hour) => <span key={hour}>{timeLabel(dateOf(0, hour).getTime()).replace(':00', '')}</span>)}
        </div>
      </div>
    </div>
  )
}

const FADE = 'pointer-events-none absolute inset-x-0 z-10 h-4 bg-panel'
const GROUPS = { bits: 'Bits', cheer: 'Cheermotes', bttv: 'BetterTTV', ffz: 'FrankerFaceZ' }

function groupTitle({ kind, tier }: EmoteGroup) {
  if (kind === 'tier') return ui('emotesTier', { n: String(tier) })
  return kind === 'follower' ? ui('emotesFollower') : GROUPS[kind]
}

function Emotes({ groups }: { groups: EmoteGroup[] }) {
  return (
    <div className={cn(CARD, 'relative')}>
      <div className={`${FADE} top-0 [-webkit-mask-image:linear-gradient(to_bottom,black,transparent)]`} />
      <div className="flex max-h-120 flex-col gap-5 overflow-y-auto p-4">
        {groups.map((g) => (
          <section key={g.kind + (g.tier ?? '')}>
            <h4 className="mb-3 text-xs text-muted">{groupTitle(g)}</h4>
            <ul className="grid grid-cols-[repeat(7,2rem)] justify-between gap-y-3 tv:grid-cols-[repeat(5,2rem)]">
              {g.emotes.map((e) => (
                <li key={e.id} title={e.name} className="grid size-8 place-items-center">
                  <img src={e.url} alt={e.name} loading="lazy" decoding="async" className="max-h-full max-w-full" />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <div className={`${FADE} bottom-0 [-webkit-mask-image:linear-gradient(to_top,black,transparent)]`} />
    </div>
  )
}

// what only works on Twitch: a sample picture and a link
// Twitch's own bar under the panel
const POPUP_BAR = 30

function Sample({ panel: p }: { panel: ExtensionPanel }) {
  const card = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(0)
  const picture = p.screenshots[failed]
  const hasIcon = p.icon && failed <= p.screenshots.length
  const next = () => setFailed(failed + 1)
  // Twitch refuses to load in a frame: a small window over the card is the closest to it
  const open = (e: MouseEvent) => {
    const isTouch = matchMedia('(pointer: coarse)').matches
    if (!card.current || isTouch || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    const { left, top, width } = card.current.getBoundingClientRect()
    const x = Math.round(window.screenX + left)
    const y = Math.round(window.screenY + window.outerHeight - window.innerHeight + Math.max(0, top))
    window.open(p.url, '_blank', `popup,noopener,noreferrer,width=${Math.round(width)},height=${p.height + POPUP_BAR},left=${x},top=${y}`)
  }
  const link = { href: p.url, target: '_blank', rel: 'noopener noreferrer', onClick: open }
  return (
    <div ref={card} className={CARD}>
      {/* the button below is the same link, with a name */}
      <a {...link} aria-hidden="true" tabIndex={-1} className="block bg-surface">
        {picture
          // 4:3, the size Twitch asks authors for
          ? <img key={picture} src={picture} alt="" width={1024} height={768} loading="lazy" decoding="async" onError={next} className="w-full" />
          : <span className="flex h-36 items-center justify-center">
              {hasIcon ? <img src={p.icon} alt="" decoding="async" onError={next} className="img-edge size-16 rounded-xl" /> : <Icon name="grid-2x2" className="size-10 text-muted" />}
            </span>}
      </a>
      <div className="p-4">
        {p.summary && <p className="mb-3 line-clamp-2 text-pretty text-sm">{p.summary}</p>}
        {picture && <p className="mb-3 text-pretty text-xs text-muted">{ui('extensionSample')}</p>}
        <a {...link} className="press flex h-9 items-center justify-center rounded-full bg-surface text-sm font-medium shadow-field hover:bg-raised">
          {ui('openPanel')}
        </a>
      </div>
    </div>
  )
}
