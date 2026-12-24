import NumberFlow from '@number-flow/react'
import { closeDownload, control, formatBytes, openDownload, useDownload, useDownloadWindow, type Download } from '../download'
import { formatClock } from '../engine'
import { lang, t, ui } from '../i18n'
import { cn } from '../lib/cn'
import { PERCENT } from '../lib/format'
import { Dialog } from './Dialog'
import { Button, DownloadSetup } from './DownloadSetup'

/** picks a part of a video, then follows its download. closing it does not stop anything */
export function DownloadDialog() {
  const { isOpen, source, id } = useDownloadWindow()
  const job = useDownload()
  return (
    <Dialog isOpen={isOpen} onClose={closeDownload} title={t('dl_title')} subtitle={job?.name ?? source?.title}>
      {job ? <Progress job={job} /> : source && <DownloadSetup key={id} source={source} />}
    </Dialog>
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
  if (j.state === 'running') return <><NumberFlow key={lang()} value={Math.round(j.ratio * 100) / 100} locales={lang()} format={PERCENT} /> · {formatBytes(j.bytes)}</>
  if (j.state === 'stopped') return [j.error && ui('downloadTooBig'), t('dl_stopped', times(j))].filter(Boolean).join(' ')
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
