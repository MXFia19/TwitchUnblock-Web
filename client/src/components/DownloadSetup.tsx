import { useCallback, useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { qualityText } from '../../../public/assets/js/player.js'
import { canStream, estimateBytes, formatBytes, isTooBig, loadPlan, qualitiesOf, startDownload, type DownloadSource, type Plan } from '../download'
import { formatClock } from '../engine'
import { t } from '../i18n'
import { cn } from '../lib/cn'
import { clampRange, isInside, moveEnd, moveStart, parseClock, pickChapter, toChapters, type Chapter, type Range } from '../lib/downloadRange'
import { useAsync } from '../lib/useAsync'
import './download.css'

const TEN_MIN = 600

const pickQuality = (all: string[]) => all.find((q) => /^720p/i.test(q)) ?? all[0] ?? ''

/** quality and part to download */
export function DownloadSetup({ source: s }: { source: DownloadSource }) {
  const qualities = qualitiesOf(s.links)
  const [quality, setQuality] = useState(() => pickQuality(qualities))
  const plan = usePlan(s.links, quality)
  const [chosen, setChosen] = useState<Range>({ start: s.position >= 10 ? Math.floor(s.position) : 0, end: Infinity })
  // chapters add up only after picking one
  const [isByChapter, setIsByChapter] = useState(false)
  const [restore, setRestore] = useState(true)

  // the video's length shows the controls while the plan loads
  const duration = plan?.duration || s.length
  const range = clampRange(chosen, duration)
  const found = useAsync(useCallback(() => s.chapters, [s]))
  const chapters = toChapters(found.status === 'ready' ? found.data : [], duration)
  const size = estimateBytes(quality) * (range.end - range.start)
  const isOver = isTooBig(size)
  const hasMuted = plan?.segments.some((seg) => seg.original && seg.end > range.start && seg.start < range.end)

  const choose = (next: Range, isChapter = false) => {
    setChosen(next)
    setIsByChapter(isChapter)
  }
  const here = Math.floor(s.position)
  const presets = [
    { label: t('dl_all'), range: { start: 0, end: Infinity } },
    { label: t('dl_from_here'), range: { start: here, end: Infinity } },
    { label: t('dl_ten_min'), range: { start: here, end: here + TEN_MIN } },
  ]

  return (
    <div className="mt-5 grid gap-5">
      <fieldset>
        <Label as="legend">{t('quality')}</Label>
        <div className="flex flex-wrap gap-1.5">
          {qualities.map((q) => (
            <label key={q} className="press cursor-pointer rounded-lg bg-surface px-3 py-1.5 text-sm font-medium text-muted shadow-field hover:text-fg has-checked:bg-accent has-checked:text-accent-fg has-checked:shadow-depth has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-fg">
              <input type="radio" name="download-quality" value={q} checked={q === quality} onChange={() => setQuality(q)} className="sr-only" />
              {qualityText(q)}
            </label>
          ))}
        </div>
      </fieldset>

      {duration > 0 && (
        <>
          {chapters.length > 1 && (
            <Chapters chapters={chapters} range={range} onPick={(i) => choose(pickChapter(chapters, i, range, !isByChapter), true)} />
          )}
          <div>
            <div className="flex flex-wrap justify-between gap-3">
              <TimeField label={t('dl_start')} value={range.start} onChange={(v) => choose(moveStart(range, v, duration))} />
              <TimeField label={t('dl_end')} value={range.end} onChange={(v) => choose(moveEnd(range, v, duration))} />
            </div>
            <Slider range={range} duration={duration} onChange={choose} />
            <div className="mt-3 flex flex-wrap gap-1.5">
              {presets.map((p) => (
                <button key={p.label} type="button" onClick={() => choose(p.range)} className="press rounded-lg bg-surface px-2.5 py-1 text-xs font-medium text-muted shadow-field hover:text-fg">{p.label}</button>
              ))}
            </div>
          </div>
        </>
      )}

      {hasMuted && (
        <label className="flex cursor-pointer items-start gap-3">
          <input type="checkbox" checked={restore} onChange={(e) => setRestore(e.target.checked)} className="mt-0.5 size-4 shrink-0 cursor-pointer accent-accent" />
          <span>
            <span className="block text-sm font-medium">{t('dl_restore')}</span>
            <span className="mt-0.5 block text-pretty text-xs text-muted">{t('dl_restore_sub')}</span>
          </span>
        </label>
      )}

      <div>
        {(plan === null || isOver) && <p role="alert" className="mb-3 text-pretty rounded-lg bg-live/15 px-3 py-2 text-sm">{t(plan === null ? 'dl_error' : 'dl_too_big')}</p>}
        <Button
          isMain
          isDisabled={!plan || isOver}
          onClick={() => { if (plan) void startDownload({ plan, quality, ...range, restore, title: s.title, streamer: s.streamer }) }}
        >
          <span className="tabular-nums">{t('dl_download')}{duration > 0 && ` · ${t('dl_summary', { d: formatClock(range.end - range.start), s: formatBytes(size) })}`}</span>
        </Button>
        <p className="mt-3 text-pretty text-xs text-muted">{t(canStream ? 'dl_note_stream' : 'dl_note_memory')}</p>
      </div>
    </div>
  )
}

/** undefined while it loads, null when that quality cannot be read */
function usePlan(links: Record<string, string>, quality: string): Plan | null | undefined {
  const [plans, setPlans] = useState<Record<string, Plan | null>>({})
  const url = links[quality]
  useEffect(() => {
    if (!url || quality in plans) return
    let isCurrent = true
    void loadPlan(url).then((plan) => { if (isCurrent) setPlans((p) => ({ ...p, [quality]: plan && plan.duration >= 20 ? plan : null })) })
    return () => { isCurrent = false }
  }, [url, quality, plans])
  return url ? plans[quality] : null
}

const Label = ({ as: Tag = 'span', children }: { as?: 'span' | 'legend'; children: ReactNode }) => (
  <Tag className="mb-2 block text-sm text-muted">{children}</Tag>
)

type ChaptersProps = { chapters: Chapter[]; range: Range; onPick: (i: number) => void }

function Chapters({ chapters, range, onPick }: ChaptersProps) {
  return (
    <div>
      <Label>{t('chapters')}</Label>
      <div className="relative overflow-hidden rounded-xl bg-surface shadow-field">
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-2 bg-surface [-webkit-mask-image:linear-gradient(to_bottom,black,transparent)]" />
        <ul className="max-h-40 overflow-y-auto overscroll-contain p-1.5">
          {chapters.map((c, i) => {
            const isPicked = isInside(c, range)
            return (
              <li key={c.start}>
                <button type="button" aria-pressed={isPicked} onClick={() => onPick(i)} className={cn('flex w-full items-baseline gap-3 rounded-lg px-2.5 py-1.5 text-left text-sm text-muted transition-colors duration-150 hover:text-fg', isPicked && 'bg-accent/20 text-fg')}>
                  <span className="shrink-0 tabular-nums">{formatClock(c.start)}</span>
                  <span className="truncate">{c.title}</span>
                </button>
              </li>
            )
          })}
        </ul>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-2 bg-surface [-webkit-mask-image:linear-gradient(to_top,black,transparent)]" />
      </div>
      <p className="mt-2 text-pretty text-xs text-muted">{t('dl_chapters_sub')}</p>
    </div>
  )
}

const STEP = 'press grid h-9 cursor-pointer place-items-center px-2.5 text-xs font-medium text-muted hover:text-fg'

type TimeFieldProps = { label: string; value: number; onChange: (seconds: number) => void }

/** typed as 1:02:03, or a minute at a time */
function TimeField({ label, value, onChange }: TimeFieldProps) {
  const [draft, setDraft] = useState<string | null>(null)
  const commit = () => {
    const seconds = draft === null ? null : parseClock(draft)
    setDraft(null)
    if (seconds !== null) onChange(seconds)
  }
  return (
    <div>
      <Label>{label}</Label>
      <div className="flex items-center rounded-lg bg-surface shadow-field focus-within:shadow-field-focus">
        <button type="button" onClick={() => onChange(value - 60)} className={STEP}>−1 min</button>
        <input
          aria-label={label}
          value={draft ?? formatClock(value)}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => { if (e.key === 'Enter') commit() }}
          className="h-9 w-[4.5rem] cursor-text bg-transparent text-center text-sm font-medium tabular-nums outline-none"
        />
        <button type="button" onClick={() => onChange(value + 60)} className={STEP}>+1 min</button>
      </div>
    </div>
  )
}

type SliderProps = { range: Range; duration: number; onChange: (range: Range) => void }

function Slider({ range, duration, onChange }: SliderProps) {
  const input = (label: string, value: number, onInput: (v: number) => void, isOnTop: boolean) => (
    <input type="range" aria-label={label} aria-valuetext={formatClock(value)} min={0} max={Math.ceil(duration)} value={Math.round(value)} onChange={(e) => onInput(Number(e.target.value))} className={cn(isOnTop && 'z-10')} />
  )
  // both at the end: the start has to stay reachable
  const isStartOnTop = range.start > duration / 2
  return (
    <div className="dl-range mt-3" style={{ '--from': range.start / duration, '--to': range.end / duration } as CSSProperties}>
      <span />
      {input(t('dl_start'), range.start, (v) => onChange(moveStart(range, v, duration)), isStartOnTop)}
      {input(t('dl_end'), range.end, (v) => onChange(moveEnd(range, v, duration)), !isStartOnTop)}
    </div>
  )
}

type ButtonProps = { onClick: () => void; children: ReactNode; isMain?: boolean; isDisabled?: boolean }

export function Button({ onClick, children, isMain, isDisabled }: ButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={isDisabled}
      className={cn(
        'press h-10 w-full rounded-lg px-3 text-sm font-medium disabled:pointer-events-none disabled:opacity-50',
        isMain ? 'bg-accent text-accent-fg shadow-depth hover:bg-accent-hi' : 'bg-surface shadow-field hover:bg-raised',
      )}
    >
      {children}
    </button>
  )
}
