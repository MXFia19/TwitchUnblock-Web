import { AnimatePresence, motion, MotionConfig } from 'motion/react'
import { useEffect, useId, useState, type ClipboardEvent, type FormEvent, type ReactNode } from 'react'
import { clearErrors, errorLines } from '../../../public/assets/js/errlog.js'
import { clearTrace, journalLines, scrub, setDetailed, traceCount } from '../../../public/assets/js/journal.js'
import { feedbackPhotoUrl } from '../../../public/assets/js/api.js'
import { playerPrefs } from '../engine'
import {
  addPhotos, closeFeedback, describe, isTooShort, isUnread, KINDS, MAX_LENGTH, MAX_PHOTOS, refreshThread, send, sendReply, setDraft, setReply, show, useFeedback,
  type Kind, type Message, type Report, type View,
} from '../feedback'
import type { IconName } from '../icons'
import { lang, t, ui } from '../i18n'
import { cn } from '../lib/cn'
import { hoverBackground } from '../lib/hoverBackground'
import { useSession } from '../session'
import { CopyButton } from './CopyButton'
import { Dialog } from './Dialog'
import { Button } from './DownloadSetup'
import { Icon } from './Icon'
import { PillRadios } from './PillRadios'
import { Toggle } from './Toggle'

/** the engine's texts start with an emoji */
const kindLabel = (kind: Kind) => t(`fb_${kind}`).replace(/^[^\p{L}]+/u, '')
const statusLabel = (status = 'new') => t(`fb_status_${status}`)
const when = (at: number) => new Date(at).toLocaleString(lang(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

const DEPTH: Record<View['name'], number> = { form: 0, mine: 1, log: 1, thread: 2 }

/** page side-by-side (08) */
const SLIDE = {
  from: (side: number) => ({ opacity: 0, x: 8 * side, filter: 'blur(3px)' }),
  shown: { opacity: 1, x: 0, filter: 'blur(0px)' },
  to: (side: number) => ({ opacity: 0, x: -8 * side, filter: 'blur(3px)' }),
}

/** the button that opened a page leaves with the old one */
const takeFocus = (page: HTMLElement | null) => { if (page?.closest('dialog')?.open) page.focus({ preventScroll: true }) }

/** problems and ideas for the author, the ones sent and their replies */
export function FeedbackDialog() {
  const { isOpen, opened, view, reports } = useFeedback()
  const [last, setLast] = useState({ view, side: 1 })
  // kept while rendering: the page that leaves needs it too
  if (last.view !== view) setLast({ view, side: DEPTH[view.name] < DEPTH[last.view.name] ? -1 : 1 })
  const thread = view.name === 'thread' ? reports.find((r) => r.id === view.id) : undefined
  const title = { form: t('feedback'), mine: t('fb_mine'), log: t('errlog_title'), thread: thread ? kindLabel(thread.kind) : t('fb_mine') }[view.name]
  const back = view.name === 'form' ? undefined : () => show({ name: view.name === 'thread' ? 'mine' : 'form' })
  return (
    <Dialog isDrawer isOpen={isOpen} onClose={closeFeedback} title={title} subtitle={view.name === 'form' ? t('feedback_sub') : thread && statusLabel(thread.status)} onBack={back}>
      {opened > 0 && (
        <MotionConfig reducedMotion="user" transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}>
          {/* a new key each time it opens: the first page does not slide */}
          <div key={opened} className="relative">
            <AnimatePresence initial={false} mode="popLayout" custom={last.side}>
              <motion.div
                key={view.name === 'thread' ? view.id : view.name}
                ref={takeFocus}
                tabIndex={-1}
                custom={last.side}
                variants={SLIDE}
                initial="from"
                animate="shown"
                exit="to"
                className="w-full pt-5 outline-none"
              >
                {view.name === 'form' && <Form />}
                {view.name === 'mine' && <Mine />}
                {view.name === 'log' && <Log />}
                {thread && <Thread key={thread.id} report={thread} />}
              </motion.div>
            </AnimatePresence>
          </div>
        </MotionConfig>
      )}
    </Dialog>
  )
}

const FIELD = 'block w-full cursor-text rounded-xl bg-surface px-3 text-sm text-fg shadow-field outline-none placeholder:text-subtle focus:shadow-field-focus pointer-coarse:text-base'
const LIST = 'relative isolate rounded-xl bg-surface p-1.5 shadow-field'

const lightRows = (list: HTMLElement | null) => (list ? hoverBackground(list, 'button', 'inset-x-1.5 rounded-lg bg-raised') : undefined)

/** what went wrong, next to the button */
function Note() {
  const { note } = useFeedback()
  return note ? <p role="alert" className="text-pretty rounded-lg bg-live/15 px-3 py-2 text-sm">{note}</p> : null
}

const ASK = {
  bug: { icon: 'bug', label: 'askBug', hint: 'askBugHint' },
  idea: { icon: 'lightbulb', label: 'askIdea', hint: 'askIdeaHint' },
  other: { icon: 'message-square', label: 'askOther', hint: 'askOtherHint' },
} as const

const LABEL = 'mb-1.5 block text-sm font-medium'

function submit(e: FormEvent<HTMLFormElement>, message: string) {
  e.preventDefault()
  if (isTooShort(message)) e.currentTarget.querySelector('textarea')?.focus()
  void send()
}

function Form() {
  const { draft, isBusy, reports } = useFeedback()
  const [last, setLast] = useState({ kind: draft.kind, side: 1 })
  if (last.kind !== draft.kind) setLast({ kind: draft.kind, side: KINDS.indexOf(draft.kind) < KINDS.indexOf(last.kind) ? -1 : 1 })
  const unread = reports.filter(isUnread).length
  return (
    <>
      <form onSubmit={(e) => submit(e, draft.message)} className="grid gap-5">
        <PillRadios name="feedback-kind" label={t('feedback_short')} options={KINDS.map((kind) => ({ id: kind, label: kindLabel(kind), icon: ASK[kind].icon }))} value={draft.kind} onChange={(kind) => setDraft({ kind: kind as Kind })} />
        <div className="relative">
          <AnimatePresence initial={false} mode="popLayout" custom={last.side}>
            <motion.div key={draft.kind} custom={last.side} variants={SLIDE} initial="from" animate="shown" exit="to" className="grid w-full gap-5">
              <Fields kind={draft.kind} />
            </motion.div>
          </AnimatePresence>
        </div>
        <Note />
        <Button isMain isSubmit isDisabled={isBusy}>{t('fb_send')}</Button>
      </form>
      <div ref={lightRows} className={cn(LIST, 'mt-4')}>
        <PageRow icon="inbox" label={t('fb_mine')} count={unread || reports.length} isNew={unread > 0} onOpen={() => show({ name: 'mine' })} />
        <PageRow icon="terminal" label={t('errlog_title')} count={errorLines().length} onOpen={() => show({ name: 'log' })} />
      </div>
    </>
  )
}

/** `kind` comes from outside: the one that leaves keeps its own question */
function Fields({ kind }: { kind: Kind }) {
  const { draft, attached, isShort } = useFeedback()
  const id = useId()
  const ask = ASK[kind]
  const session = useSession()
  const login = session.status === 'in' ? session.login : null
  return (
    <>
      <div>
        <label htmlFor={`${id}-message`} className={LABEL}>{ui(ask.label)}</label>
        <textarea
          id={`${id}-message`}
          value={draft.message}
          onChange={(e) => setDraft({ message: e.target.value })}
          onPaste={(e) => pastePhotos(e, 'draft')}
          rows={4}
          maxLength={MAX_LENGTH}
          aria-invalid={isShort}
          aria-describedby={`${id}-hint`}
          placeholder={t(`fb_ph_${kind}`)}
          className={cn(FIELD, 'resize-none py-2.5')}
        />
        <p id={`${id}-hint`} role={isShort ? 'alert' : undefined} className={cn('mb-3 mt-1.5 text-pretty text-xs text-muted', isShort && 'rounded-lg bg-live/15 px-3 py-2 text-sm text-fg')}>{isShort ? t('fb_short') : ui(ask.hint)}</p>
        <Photos where="draft" photos={draft.photos} />
      </div>
      {login && (
        <button type="button" role="switch" aria-checked={draft.isSigned} onClick={() => setDraft({ isSigned: !draft.isSigned })} className="flex w-full items-start gap-4 text-left">
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-medium">{t('fb_sign')}</span>
            <span className="mt-0.5 block text-pretty text-sm text-muted">{t('fb_sign_sub', { login })}</span>
          </span>
          <Toggle isOn={draft.isSigned} />
        </button>
      )}
      <div className={cn('grid gap-x-3 gap-y-5', !login && 'sm:grid-cols-2')}>
        {!login && (
          <label>
            <span className={LABEL}>{t('fb_name_ph')}</span>
            <input value={draft.name} onChange={(e) => setDraft({ name: e.target.value })} maxLength={30} autoComplete="nickname" className={cn(FIELD, 'h-10')} />
          </label>
        )}
        <div>
          <label htmlFor={`${id}-contact`} className={LABEL}>{t('fb_contact_ph')}</label>
          <input id={`${id}-contact`} aria-describedby={`${id}-contact-hint`} value={draft.contact} onChange={(e) => setDraft({ contact: e.target.value })} maxLength={100} autoComplete="off" className={cn(FIELD, 'h-10')} />
          <p id={`${id}-contact-hint`} className="mt-1.5 text-pretty text-xs text-muted">{ui('contactHint')}</p>
        </div>
      </div>
      {attached && <p className="wrap-anywhere text-pretty text-xs text-muted">{t('fb_info')} {describe(attached)}</p>}
    </>
  )
}

type PageRowProps = { icon: IconName; label: string; count: number; isNew?: boolean; onOpen: () => void }

function PageRow({ icon, label, count, isNew, onOpen }: PageRowProps) {
  return (
    <button type="button" onClick={onOpen} className="flex h-10 w-full items-center gap-3 rounded-lg px-2.5 text-left text-sm font-medium">
      <Icon name={icon} className="size-[18px] text-muted" />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {count > 0 && <span aria-label={isNew ? t('fb_unread', { n: count }) : undefined} className={cn('text-xs tabular-nums text-muted', isNew && 'grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1.5 font-medium text-accent-fg')}>{count}</span>}
      <Icon name="chevron-right" className="size-4 text-muted rtl:-scale-x-100" />
    </button>
  )
}

// ── screenshots ──

type Where = 'draft' | 'reply'

function pastePhotos(e: ClipboardEvent, where: Where) {
  const files = [...e.clipboardData.files]
  if (!files.some((f) => f.type.startsWith('image/'))) return
  e.preventDefault()
  void addPhotos(where, files)
}

function Photos({ where, photos, children }: { where: Where; photos: string[]; children?: ReactNode }) {
  const change = where === 'draft' ? setDraft : setReply
  return (
    <div className="grid gap-3">
      {photos.length > 0 && (
        <ul className="flex flex-wrap gap-3">
          {photos.map((photo, i) => (
            <li key={photo.slice(-60) + i} className="relative">
              <img src={photo} alt="" className="size-16 rounded-lg object-cover outline -outline-offset-1 outline-white/10" />
              <button type="button" onClick={() => change({ photos: photos.filter((_, n) => n !== i) })} aria-label={ui('removePhoto')} className="press absolute -right-2 -top-2 grid size-6 place-items-center rounded-full bg-raised text-fg shadow-field after:absolute after:-inset-2">
                <Icon name="x" className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex items-center justify-between gap-3">
        {photos.length < MAX_PHOTOS && (
          <label className="press flex h-9 cursor-pointer items-center gap-2 rounded-lg bg-surface px-3 text-sm font-medium shadow-field hover:bg-raised has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-fg">
            <Icon name="image" className="size-4 text-muted" />
            {t('fb_add_photos')}
            {/* emptied, so the same file can be picked again */}
            <input type="file" accept="image/*" multiple onChange={(e) => { void addPhotos(where, [...(e.target.files ?? [])]); e.target.value = '' }} className="sr-only" />
          </label>
        )}
        {children}
      </div>
    </div>
  )
}

// ── sent ──

function Mine() {
  const { reports } = useFeedback()
  const rows = reports.toSorted((a, b) => (b.updatedAt ?? b.at) - (a.updatedAt ?? a.at))
  return (
    <div className="grid gap-4">
      <Note />
      {!rows.length && (
        <>
          <p className="text-pretty text-sm text-muted">{t('fb_mine_empty')}</p>
          <Button onClick={() => show({ name: 'form' })}>{t('feedback')}</Button>
        </>
      )}
      {rows.length > 0 && (
        <Scroller>
          <ul ref={lightRows} className="relative isolate max-h-96 overflow-y-auto overscroll-contain p-1.5">
            {rows.map((r) => (
              <li key={r.id}>
                <button type="button" onClick={() => show({ name: 'thread', id: r.id })} className="block w-full rounded-lg px-2.5 py-2 text-left">
                  <span className="flex items-center gap-2 text-xs text-muted">
                    {isUnread(r) && <span role="img" aria-label={t('fb_unread', { n: 1 })} className="size-2 shrink-0 rounded-full bg-accent-hi" />}
                    <span className="truncate">{kindLabel(r.kind)} · {statusLabel(r.status)}</span>
                    <span className="ml-auto shrink-0 tabular-nums">{when(r.updatedAt ?? r.at)}</span>
                  </span>
                  <span className={cn('mt-0.5 line-clamp-2 wrap-anywhere text-sm', isUnread(r) && 'font-medium')}>{r.text}</span>
                </button>
              </li>
            ))}
          </ul>
        </Scroller>
      )}
    </div>
  )
}

const FADE = 'pointer-events-none absolute inset-x-0 z-10 h-4 bg-surface'

const Scroller = ({ children }: { children: ReactNode }) => (
  <div className="relative overflow-hidden rounded-xl bg-surface shadow-field">
    <div className={cn(FADE, 'top-0 [-webkit-mask-image:linear-gradient(to_bottom,black,transparent)]')} />
    {children}
    <div className={cn(FADE, 'bottom-0 [-webkit-mask-image:linear-gradient(to_top,black,transparent)]')} />
  </div>
)

const THREAD_EVERY_MS = 20_000
const toEnd = (list: HTMLElement | null) => { if (list) list.scrollTop = list.scrollHeight }

function Thread({ report: r }: { report: Report }) {
  const { isOpen, reply, isBusy } = useFeedback()
  useEffect(() => {
    if (!isOpen) return
    const ask = () => { if (!document.hidden) void refreshThread(r.id) }
    ask()
    const timer = setInterval(ask, THREAD_EVERY_MS)
    return () => clearInterval(timer)
  }, [isOpen, r.id])
  const messages: Message[] = r.thread?.length ? r.thread : [{ f: 'u', m: r.text, at: r.at }]
  const locked = r.closed ? 'fb_closed_note' : r.full ? 'fb_full_note' : null
  return (
    <div className="grid gap-4">
      <Scroller>
        {/* a new key per message, to end at the last one */}
        <ul key={messages.length} ref={toEnd} className="flex max-h-80 flex-col gap-2 overflow-y-auto overscroll-contain p-3">
          {messages.map((m, i) => <Bubble key={i} message={m} report={r} />)}
        </ul>
      </Scroller>
      {locked ? <p className="text-pretty text-sm text-muted">{t(locked)}</p> : (
        <form onSubmit={(e) => { e.preventDefault(); void sendReply(r) }} className="grid gap-3">
          <textarea value={reply.message} onChange={(e) => setReply({ message: e.target.value })} onPaste={(e) => pastePhotos(e, 'reply')} rows={2} maxLength={MAX_LENGTH} aria-label={t('fb_reply_ph')} placeholder={t('fb_reply_ph')} className={cn(FIELD, 'resize-none py-2.5')} />
          <Note />
          {Boolean(playerPrefs().prefs.detailedLog) && <p className="text-pretty text-xs text-muted">{t('fb_journal_reply')}</p>}
          <Photos where="reply" photos={reply.photos}>
            <span className="ml-auto w-28"><Button isMain isSubmit isDisabled={isBusy || (!reply.message.trim() && !reply.photos.length)}>{t('fb_reply_send')}</Button></span>
          </Photos>
        </form>
      )}
    </div>
  )
}

function Bubble({ message: m, report: r }: { message: Message; report: Report }) {
  if (m.s) return <li className="self-center text-pretty py-1 text-center text-xs text-muted">{t('fb_status_line', { s: statusLabel(m.s) })} · {when(m.at)}</li>
  const isMine = m.f !== 'a'
  return (
    <li className={cn('max-w-[85%] rounded-xl px-3 py-2 text-sm', isMine ? 'self-end bg-accent/25' : 'self-start bg-raised')}>
      {m.m && <p className="wrap-anywhere whitespace-pre-wrap text-pretty">{m.m}</p>}
      {m.ph?.length ? (
        <div className="my-1.5 flex flex-wrap gap-2">
          {m.ph.map((n) => {
            const src = feedbackPhotoUrl(r.id, n, r.token)
            return <a key={n} href={src} target="_blank" rel="noopener noreferrer"><img src={src} alt="" loading="lazy" className="size-20 rounded-lg object-cover outline -outline-offset-1 outline-white/10" /></a>
          })}
        </div>
      ) : null}
      <p className="mt-0.5 text-xs text-muted">{t(isMine ? 'fb_you' : 'fb_team')} · {when(m.at)}</p>
    </li>
  )
}

// ── error log ──

const readLog = () => ((traceCount() ? journalLines().reverse() : errorLines().map(scrub)) as string[])

function Log() {
  const { prefs, savePrefs } = playerPrefs()
  const [isDetailed, setIsDetailed] = useState(Boolean(prefs.detailedLog))
  const [lines, setLines] = useState(readLog)
  const [hasFailed, setHasFailed] = useState(false)

  const toggle = () => {
    prefs.detailedLog = !isDetailed
    savePrefs()
    setDetailed(!isDetailed, { announce: true })
    setIsDetailed(!isDetailed)
    setLines(readLog())
  }
  const clear = () => {
    clearErrors()
    clearTrace()
    setLines(readLog())
    setHasFailed(false)
  }

  return (
    <div className="grid gap-4">
      <p className="text-pretty text-sm text-muted">{t('errlog_sub')}</p>
      <button type="button" role="switch" aria-checked={isDetailed} onClick={toggle} className="flex w-full items-start gap-4 text-left">
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium">{t('logs_detailed')}</span>
          <span className="mt-0.5 block text-pretty text-sm text-muted">{t('logs_detailed_hint')}</span>
        </span>
        <Toggle isOn={isDetailed} />
      </button>
      {!lines.length && <p className="text-pretty text-sm text-muted">{t('errlog_empty')}</p>}
      {lines.length > 0 && (
        <>
          <Scroller>
            <pre tabIndex={0} className="wrap-anywhere max-h-64 overflow-y-auto overscroll-contain whitespace-pre-wrap p-3 text-xs text-muted">{lines.join('\n')}</pre>
          </Scroller>
          {hasFailed && <p role="status" className="text-pretty text-sm text-muted">{t('errlog_copy_failed')}</p>}
          <div className="flex gap-2">
            <CopyButton
              text={() => [navigator.userAgent, ...lines].join('\n')}
              label={t('errlog_copy')}
              done={t('errlog_copied')}
              onFail={() => setHasFailed(true)}
              className="size-10 bg-surface shadow-field hover:bg-raised"
            />
            <Button onClick={clear}>{t('errlog_clear')}</Button>
          </div>
        </>
      )}
    </div>
  )
}
