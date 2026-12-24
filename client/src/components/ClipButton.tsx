import { useState } from 'react'
import { connect, connectError, useActingLogin, type ConnectError } from '../connect'
import { toast } from '../engine'
import { t, ui } from '../i18n'
import { cn } from '../lib/cn'
import { frameTime } from '../player/engine-player'
import { CopyButton } from './CopyButton'
import { Dialog } from './Dialog'
import { Icon } from './Icon'
import { Spinner } from './Spinner'
import { ACTION } from './WatchParts'

type Clip = { slug: string; url: string }

function clipError(e: ConnectError) {
  if (e.code === 'offline') return t('clip_err_offline')
  if (e.code === 'rate_limited') return t('clip_err_rate')
  if (e.code === 'twitch' && e.detail === 'CLIPS_DISABLED') return t('clip_err_disabled')
  return connectError(e, true)
}

/** clips what is on screen, with the extension */
export function ClipButton({ login }: { login: string }) {
  const me = useActingLogin()
  const [isBusy, setIsBusy] = useState(false)
  const [clip, setClip] = useState<Clip | null>(null)
  const [isOpen, setIsOpen] = useState(false)
  if (!me) return null

  const make = () => {
    if (isBusy) return
    setIsBusy(true)
    connect.request<Clip>('clips.create', { channel: login, at: frameTime() })
      .then((c) => { setClip(c); setIsOpen(true) }, (e: ConnectError) => toast(clipError(e), 'error'))
      .finally(() => setIsBusy(false))
  }

  return (
    <>
      <button type="button" onClick={make} aria-label={ui('makeClip')} title={ui('makeClip')} aria-disabled={isBusy} className={cn(ACTION, 'w-9 justify-center px-0')}>
        {isBusy ? <Spinner className="size-4" /> : <Icon name="scissors" className="size-[18px]" />}
      </button>
      <Dialog isOpen={isOpen} onClose={() => setIsOpen(false)} title={t('clip_made_title')}>
        {clip && (
          <div className="mt-5 grid gap-2">
            <div className="flex items-center gap-1 rounded-full bg-surface pl-4 pr-1 shadow-field">
              <input readOnly value={clip.url} aria-label={t('clip_made_title')} onFocus={(e) => e.target.select()} className="h-10 min-w-0 flex-1 cursor-text bg-transparent text-sm text-muted outline-none pointer-coarse:text-base" />
              <CopyButton text={() => clip.url} label={t('clip_copy')} done={t('copied')} onFail={() => toast(t('errlog_copy_failed'), 'error')} className="size-8 text-muted hover:bg-raised hover:text-fg" />
            </div>
            {/* tu=0: the extension leaves this one on Twitch */}
            <a href={`${clip.url}?tu=0`} target="_blank" rel="noopener noreferrer" className={cn(ACTION, 'h-10 justify-center')}>{t('clip_open_twitch')}</a>
          </div>
        )}
      </Dialog>
    </>
  )
}
