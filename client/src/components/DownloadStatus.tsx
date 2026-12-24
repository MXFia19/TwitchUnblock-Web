import { openDownload, useDownload } from '../download'
import { t } from '../i18n'
import { cn } from '../lib/cn'

const PENDING = ['running', 'stopped', 'saving']
const TURN = 2 * Math.PI * 9

/** the download in progress, from any page */
export function DownloadStatus() {
  const job = useDownload()
  if (!job || !PENDING.includes(job.state)) return null
  const label = `${t('dl_download')} · ${Math.round(job.ratio * 100)} %`
  return (
    <button type="button" onClick={() => openDownload()} aria-label={label} title={label} className="press download-status grid size-9 place-items-center rounded-full text-muted hover:text-fg">
      <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className="size-6">
        <circle cx="12" cy="12" r="9" className="stroke-line-strong" />
        <circle
          cx="12" cy="12" r="9" transform="rotate(-90 12 12)" strokeDasharray={TURN} strokeDashoffset={TURN * (1 - job.ratio)}
          className={cn('stroke-accent-hi transition-[stroke-dashoffset] duration-200 motion-reduce:transition-none', job.state === 'stopped' && 'stroke-live')}
        />
        <path d="M12 8v7.5M9 12.5l3 3 3-3" stroke="currentColor" />
      </svg>
    </button>
  )
}
