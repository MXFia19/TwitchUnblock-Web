import type { Schedule, ScheduledStream } from '../engine'
import { lang, t, ui } from '../i18n'
import { cn } from '../lib/cn'
import { upcomingStreams, vacationLabel, whenLabel } from '../lib/schedule'
import type { Async } from '../lib/useAsync'
import { PATHS } from '../router'
import { EmptyState } from './EmptyState'
import { Icon } from './Icon'
import { SkeletonReveal } from './SkeletonReveal'

const MAX_ROWS = 20
const PANEL = 'max-w-3xl divide-y divide-line overflow-hidden rounded-2xl bg-panel ring-1 ring-inset ring-line'

/** a channel's next streams, in this device's time zone */
export function ScheduleList({ login, schedule }: { login: string; schedule: Async<Schedule> }) {
  if (schedule.status === 'error') return <p className="text-pretty text-sm text-muted">{ui('loadFailed')}</p>
  return (
    <SkeletonReveal isLoading={schedule.status === 'loading'} skeleton={<ScheduleSkeleton />}>
      {schedule.status === 'ready' && <Streams login={login} schedule={schedule.data} />}
    </SkeletonReveal>
  )
}

function Streams({ login, schedule }: { login: string; schedule: Schedule }) {
  const streams = upcomingStreams(schedule).slice(0, MAX_ROWS)
  return (
    <>
      {schedule.vacation && (
        <p className="mb-4 flex max-w-3xl items-center gap-3 rounded-2xl bg-panel p-4 text-sm font-medium ring-1 ring-inset ring-line">
          <Icon name="sun" className="text-accent-hi" />
          {vacationLabel(schedule.vacation)}
        </p>
      )}
      {streams.length ? (
        <>
          <ol className={PANEL}>{streams.map((s) => <Row key={`${s.id}${s.start}`} stream={s} />)}</ol>
          <p className="mt-3 text-pretty text-sm text-muted">{t('sched_local_hint')}</p>
        </>
      ) : <EmptyState icon="calendar" title={t('sched_none')} link={{ href: PATHS.videos(login), label: t('see_vods') }} />}
    </>
  )
}

const TAG = 'shrink-0 rounded-md px-1.5 py-0.5 text-xs font-medium'

function Row({ stream: s }: { stream: ScheduledStream }) {
  const date = new Date(s.start)
  const title = s.title || s.category || t('sched_untitled')
  return (
    <li className="flex gap-4 p-4">
      <span aria-hidden="true" className="grid size-12 shrink-0 content-center justify-items-center rounded-xl bg-surface shadow-field">
        <span className="text-xs text-accent-hi">{new Intl.DateTimeFormat(lang(), { weekday: 'short' }).format(date)}</span>
        <span className="font-medium leading-5 tabular-nums">{date.getDate()}</span>
      </span>
      <div className="min-w-0 flex-1">
        <p className={cn('text-pretty text-sm font-medium [overflow-wrap:anywhere]', s.canceled && 'text-muted line-through')}>{title}</p>
        <p className={cn('mt-0.5 text-sm tabular-nums text-muted', s.canceled && 'line-through')}>
          <time dateTime={date.toISOString()}>{whenLabel(s)}</time>
        </p>
        {s.category && s.title && <p title={s.category} className="mt-0.5 truncate text-sm text-accent-hi">{s.category}</p>}
      </div>
      {s.canceled
        ? <span className={cn(TAG, 'h-fit bg-raised text-fg')}>{t('sched_canceled')}</span>
        : s.recurring && <span className={cn(TAG, 'h-fit bg-surface text-muted')}>{t('sched_weekly')}</span>}
    </li>
  )
}

const ScheduleSkeleton = () => (
  <div className={PANEL}>
    {Array.from({ length: 6 }, (_, i) => (
      <div key={i} className="flex gap-4 p-4">
        <span className="size-12 shrink-0 rounded-xl bg-surface" />
        <span className="flex-1 space-y-2 py-1">
          <span className="block h-4 w-3/5 rounded bg-surface" />
          <span className="block h-3.5 w-2/5 rounded bg-surface" />
        </span>
      </div>
    ))}
  </div>
)
