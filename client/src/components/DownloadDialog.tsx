import { useEffect, useRef } from 'react'
import { closeDownload, control, formatBytes, openDownload, useDownload, useDownloadWindow, type Download } from '../download'
import { formatClock } from '../engine'
import { t } from '../i18n'
import { cn } from '../lib/cn'
import { resizeToContent } from '../lib/surface'
import { Button, DownloadSetup } from './DownloadSetup'
import { Icon } from './Icon'

const TITLE_ID = 'download-title'

/** picks a part of a video, then follows its download. closing it does not stop anything */
export function DownloadDialog() {
  const { isOpen, source, id } = useDownloadWindow()
  const job = useDownload()
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (isOpen) dialog.current?.showModal()
    else dialog.current?.close()
  }, [isOpen])
  return (
    <dialog
      ref={dialog}
      aria-labelledby={TITLE_ID}
      onClose={closeDownload}
      // the backdrop belongs to the dialog itself
      onPointerDown={(e) => { if (e.target === e.currentTarget) closeDownload() }}
      className="t-dialog m-auto w-[min(480px,calc(100vw-24px))] overflow-hidden rounded-2xl bg-panel text-fg shadow-float ring-1 ring-line"
    >
      <div className="relative">
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-4 bg-panel [-webkit-mask-image:linear-gradient(to_bottom,black,transparent)]" />
        <div className="max-h-[calc(100dvh-24px)] overflow-y-auto overscroll-contain">
          <div ref={resizeToContent} className="t-resize overflow-hidden">
            <div className="p-5">
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <h2 id={TITLE_ID} className="text-balance text-lg font-medium">{t('dl_title')}</h2>
                  <p title={job?.name ?? source?.title} className="truncate text-sm text-muted">{job?.name ?? source?.title}</p>
                </div>
                <button type="button" onClick={closeDownload} aria-label={t('close')} className="press -mr-1.5 -mt-1 grid size-9 shrink-0 place-items-center rounded-lg text-muted hover:text-fg"><Icon name="x" /></button>
              </div>
              {job ? <Progress job={job} /> : source && <DownloadSetup key={id} source={source} />}
            </div>
          </div>
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-4 bg-panel [-webkit-mask-image:linear-gradient(to_top,black,transparent)]" />
      </div>
    </dialog>
  )
}

function Progress({ job }: { job: Download }) {
  return (
    <div className="mt-5">
      <div role="progressbar" aria-label={t('dl_title')} aria-valuenow={Math.round(job.ratio * 100)} className="h-1.5 overflow-hidden rounded-full bg-raised">
        <span
          className={cn('block h-full origin-left rounded-full bg-accent transition-transform duration-200 ease-out motion-reduce:transition-none rtl:origin-right', job.state === 'stopped' && 'bg-muted')}
          style={{ transform: `scaleX(${job.ratio})` }}
        />
      </div>
      <p className="mt-3 text-pretty text-sm font-medium tabular-nums">{stateText(job)}</p>
      {soundText(job) && <p className="mt-1 text-pretty text-sm tabular-nums text-muted">{soundText(job)}</p>}
      <div className="mt-5 grid gap-2"><Buttons job={job} /></div>
    </div>
  )
}

const times = (j: Download) => ({ d: formatClock(j.received), t: formatClock(j.length) })

function stateText(j: Download) {
  if (j.state === 'running') return `${Math.round(j.ratio * 100)} % · ${formatBytes(j.bytes)}`
  if (j.state === 'stopped') return [j.error && t('dl_too_big'), t('dl_stopped', times(j))].filter(Boolean).join(' ')
  if (j.state === 'saving') return t('dl_saving')
  if (j.state === 'done') return t(j.partial ? 'dl_done_part' : 'dl_done_notif', times(j))
  return t(j.state === 'cancelled' ? 'dl_cancelled' : 'dl_failed_msg')
}

/** what happened to the parts Twitch muted or deleted */
const soundText = (j: Download) => ([['dl_restored', j.restored], ['dl_muted', j.muted], ['dl_skipped', j.skipped]] as const)
  .filter(([, seconds]) => seconds > 0)
  .map(([key, seconds]) => t(key, { d: formatClock(seconds) }))
  .join(' · ')

function Buttons({ job }: { job: Download }) {
  if (job.state === 'saving') return null
  if (job.state === 'running') {
    return (
      <>
        {/* nothing to keep before the first piece */}
        <Button onClick={() => control('keep')} isDisabled={!job.bytes}>{t('dl_stop_keep')}</Button>
        <Button onClick={() => control('cancel')}>{t('cancel')}</Button>
      </>
    )
  }
  if (job.state === 'stopped') {
    return (
      <>
        {!job.error && <Button isMain onClick={() => control('resume')}>{t('dl_resume')}</Button>}
        <Button onClick={() => control('keep')}>{t('dl_keep', times(job))}</Button>
        <Button onClick={() => control('drop')}>{t('dl_discard')}</Button>
      </>
    )
  }
  return <Button onClick={() => openDownload()}>{t('dl_another')}</Button>
}
