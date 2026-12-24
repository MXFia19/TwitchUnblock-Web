import NumberFlow from '@number-flow/react'
import { AnimatePresence, motion, MotionConfig, type Transition } from 'motion/react'
import { useEffect, useId, useReducer, type ReactNode } from 'react'
import { openConnect } from '../connect'
import { openFeedback, type Kind } from '../feedback'
import type { IconName } from '../icons'
import { lang, t, ui } from '../i18n'
import { cn } from '../lib/cn'
import { changeVote, closeNews, isOver, pick, reportKinds, useNews, vote, type Announcement, type Poll } from '../news'
import { seeRecap, useRecapYear } from '../recap'
import { Icon } from './Icon'
import { RollingText } from './RollingText'

// transitions.dev: smooth out
const MOVE: Transition = { duration: 0.25, ease: [0.22, 1, 0.36, 1] }
const FOLD = { initial: { height: 0, opacity: 0 }, animate: { height: 'auto', opacity: 1 }, exit: { height: 0, opacity: 0 }, className: 'overflow-hidden' }

const MAIN = 'bg-accent text-accent-fg shadow-depth hover:bg-accent-hover'
const OTHER = 'bg-surface shadow-field hover:bg-raised'
const BUTTON = 'press inline-flex h-9 items-center gap-2 rounded-full px-4 text-sm font-medium disabled:pointer-events-none disabled:opacity-50'

export function News() {
  const { announcement, poll, closed } = useNews()
  const recapYear = useRecapYear()
  return (
    <MotionConfig reducedMotion="user" transition={MOVE}>
      <AnimatePresence initial={false}>
        {recapYear && <motion.div key="recap" {...FOLD}><RecapCard year={recapYear} /></motion.div>}
        {announcement && !isHelpCall(announcement) && !isOver(announcement) && !closed.includes(announcement.id) && (
          <motion.div key={announcement.id} {...FOLD}><AnnouncementCard announcement={announcement} /></motion.div>
        )}
        {poll && !closed.includes(poll.id) && (
          <motion.div key={poll.id} {...FOLD}><PollCard poll={poll} /></motion.div>
        )}
      </AnimatePresence>
      <HelpCard />
    </MotionConfig>
  )
}

type CardProps = { icon: IconName; label: string; title: string; /** none: it stays */ onClose?: () => void; children: ReactNode }

function Card({ icon, label, title, onClose, children }: CardProps) {
  const id = useId()
  return (
    <div className="px-4 pb-4 md:px-14">
      <section aria-labelledby={id} className="grid grid-cols-[auto_1fr_auto] gap-x-3 rounded-2xl bg-panel p-4">
        <span className="grid h-9 w-6 place-items-center text-accent-hi"><Icon name={icon} /></span>
        <h2 id={id} dir={direction()} className="self-center py-1.5 text-pretty font-medium wrap-anywhere">{title || label}</h2>
        {onClose && (
          <button type="button" title={t('close')} aria-label={`${t('close')}: ${title || label}`} onClick={onClose} className="press grid size-9 place-items-center rounded-full text-muted hover:bg-surface hover:text-fg">
            <Icon name="x" className="size-4.5" />
          </button>
        )}
        <div className="col-span-full min-w-0 sm:col-span-1 sm:col-start-2">{children}</div>
      </section>
    </div>
  )
}

const RecapCard = ({ year }: { year: number }) => (
  <Card icon="chart-column" label="" title={t('rc_ready_title', { y: year })} onClose={() => seeRecap(year)}>
    <button type="button" onClick={() => openConnect('recap')} className={cn(BUTTON, MAIN, 'mt-1')}>{t('rc_ready_btn')}</button>
  </Card>
)

// not auto in Arabic: the text starts with a Latin name
const direction = () => (lang() === 'ar' ? 'rtl' : 'auto')

// the worker sends this call in English only and for a few days: ours stays
const isHelpCall = (a: Announcement) => a.action === 'feedback' && /^Help (me|us) improve TwitchUnblock$/.test(a.title) && /every report counts/i.test(a.message)

function AnnouncementCard({ announcement: a }: { announcement: Announcement }) {
  const kinds = reportKinds(a)
  return (
    <Card icon="megaphone" label="TwitchUnblock" title={a.title} onClose={() => closeNews('announcement', a.id)}>
      {a.message && <Message text={a.message} />}
      {(kinds.length > 0 || a.link) && (
        <div className="mt-3 flex flex-wrap gap-2">
          <ReportButtons kinds={kinds} />
          {a.link && <a href={a.link} target="_blank" rel="noopener" className={cn(BUTTON, kinds.length ? OTHER : MAIN)}>{t('announcement_open')}</a>}
        </div>
      )}
    </Card>
  )
}

const HelpCard = () => (
  <Card icon="megaphone" label="" title={ui('helpTitle')}>
    <Message text={ui('helpText')} />
    <div className="mt-3 flex flex-wrap gap-2"><ReportButtons kinds={['bug', 'idea']} /></div>
  </Card>
)

const Message = ({ text }: { text: string }) => <p dir={direction()} className="max-w-prose whitespace-pre-line text-pretty text-sm text-muted wrap-anywhere">{text}</p>

const ReportButtons = ({ kinds }: { kinds: Kind[] }) => kinds.map((kind, i) => (
  <button key={kind} type="button" onClick={() => openFeedback(kind)} className={cn(BUTTON, i ? OTHER : MAIN)}>
    <Icon name={kind === 'idea' ? 'lightbulb' : 'bug'} className="size-4" />
    {t(`announcement_${kind}`)}
  </button>
))

function PollCard({ poll }: { poll: Poll }) {
  const { mine, results, picks, isEditing, isSending, pollNote } = useNews()
  const hasEnded = poll.ended || isOver(poll)
  const shown = results && (hasEnded || (mine?.length && !isEditing)) ? results : null
  const picked = picks ?? mine ?? []
  const hint = shown ? t(shown.voters === 1 ? 'poll_voter' : 'poll_voters', { n: shown.voters }) : t(poll.multi ? 'poll_multi_hint' : 'poll_single_hint')
  return (
    <Card icon="chart-column" label={t('poll_title')} title={poll.question} onClose={() => closeNews('poll', poll.id)}>
      <ul className="mt-1 grid grid-cols-[repeat(auto-fit,minmax(min(15rem,100%),1fr))] gap-2">
        {poll.options.map((option, i) => (
          <li key={i}>
            <Option
              label={option}
              isPicked={picked.includes(i)}
              isLocked={Boolean(shown) || isSending}
              share={shown && (shown.voters ? (shown.counts[i] ?? 0) / shown.voters : 0)}
              onPick={() => pick(i)}
            />
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm tabular-nums text-muted">
        {hint} · {hasEnded ? t('poll_ended') : <TimeLeft until={poll.until} />}
        {shown && !hasEnded && (
          <> · <button type="button" onClick={changeVote} className="relative cursor-pointer text-accent-hi before:absolute before:-inset-x-1 before:-inset-y-3 hover:text-fg">{t('poll_change')}</button></>
        )}
      </p>
      <AnimatePresence initial={false}>
        {poll.multi && !shown && (
          // room for the shadow, which the fold would clip
          <motion.div {...FOLD} className="-mx-1 overflow-hidden px-1">
            <button type="button" disabled={!picked.length || isSending} onClick={() => void vote(picked)} className={cn(BUTTON, MAIN, 'mb-2 mt-3')}>{t('poll_vote')}</button>
          </motion.div>
        )}
      </AnimatePresence>
      <Note text={pollNote} />
    </Card>
  )
}

// share: 0 to 1, null while voting
type OptionProps = { label: string; isPicked: boolean; isLocked: boolean; share: number | null; onPick: () => void }

// aria-disabled instead of disabled, so the keyboard stays on it
function Option({ label, isPicked, isLocked, share, onPick }: OptionProps) {
  return (
    <button
      type="button"
      aria-pressed={isPicked}
      aria-disabled={isLocked}
      onClick={() => { if (!isLocked) onPick() }}
      className={cn(
        'relative isolate flex min-h-10 w-full items-center gap-2 overflow-hidden rounded-3xl bg-surface px-4 py-2 text-left text-sm shadow-field transition-colors duration-150',
        isLocked ? 'cursor-default' : 'press hover:bg-raised',
      )}
    >
      <span
        aria-hidden="true"
        className={cn('absolute inset-0 -z-10 origin-left transition-transform duration-500 ease-out-strong motion-reduce:transition-none rtl:origin-right', isPicked ? 'bg-accent/45' : 'bg-raised')}
        style={{ transform: `scaleX(${share ?? 0})` }}
      />
      <span className="min-w-0 flex-1 wrap-anywhere">{label}</span>
      <span aria-hidden={share === null} className={cn('tabular-nums text-muted transition-opacity duration-200', share === null && 'opacity-0')}>
        <NumberFlow value={share ?? 0} locales={lang()} format={{ style: 'percent', maximumFractionDigits: 0 }} />
      </span>
      <span className="t-check"><Icon name="check" className="size-5 rounded-full bg-accent p-0.5 text-accent-fg" /></span>
    </button>
  )
}

function Note({ text }: { text: string }) {
  return (
    <AnimatePresence initial={false}>
      {text && (
        <motion.div {...FOLD}>
          <p role="alert" className="mt-3 w-fit text-pretty rounded-lg bg-live/15 px-3 py-2 text-sm">{text}</p>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function TimeLeft({ until }: { until: number }) {
  const [, tick] = useReducer((n: number) => n + 1, 0)
  useEffect(() => {
    const timer = setInterval(tick, 10_000)
    return () => clearInterval(timer)
  }, [])
  return <RollingText text={t('poll_until', { time: timeLeft(until) })} />
}

function timeLeft(until: number) {
  const minutes = Math.max(1, Math.round((until - Date.now()) / 60_000))
  const [value, unit] = minutes < 60 ? [minutes, 'minute'] : minutes < 48 * 60 ? [Math.round(minutes / 60), 'hour'] : [Math.round(minutes / 1440), 'day']
  return new Intl.NumberFormat(lang(), { style: 'unit', unit, unitDisplay: 'short' }).format(value)
}
