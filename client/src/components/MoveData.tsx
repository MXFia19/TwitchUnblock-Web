import { useState } from 'react'
import { otherSite, pull, push } from '../../../public/assets/js/move.js'
import { t, ui } from '../i18n'
import { cn } from '../lib/cn'
import { Button } from './DownloadSetup'

type State = 'idle' | 'moving' | 'done' | 'move_blocked' | 'move_failed'

/** time to read that it worked */
const RELOAD_MS = 900

const other = otherSite()

/** the site has two addresses and the browser keeps their data apart: brings it here or takes it there */
export function MoveData() {
  const [state, setState] = useState<State>('idle')
  if (!other) return null

  // the window opens during the click, or the browser blocks it
  const move = async (run: () => Promise<void>) => {
    setState('moving')
    try {
      await run()
      setState('done')
    } catch (e) {
      setState(e instanceof Error && e.message === 'blocked' ? 'move_blocked' : 'move_failed')
    }
  }
  const bring = () => move(async () => { await pull(); setTimeout(() => location.reload(), RELOAD_MS) })
  const take = () => move(async () => { location.href = (await push()).url })

  const isBusy = state === 'moving' || state === 'done'
  const isError = state === 'move_blocked' || state === 'move_failed'
  return (
    <section aria-labelledby="move-title" className="mt-5 border-t border-line pt-5">
      <h3 id="move-title" className="text-sm font-medium">{t('move_title')}</h3>
      <p className="mt-1 text-pretty text-sm text-muted wrap-anywhere">{ui('moveSub', { host: new URL(other).host })}</p>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <Button isDisabled={isBusy} onClick={bring}>{ui('moveBring')}</Button>
        <Button isDisabled={isBusy} onClick={take}>{ui('moveTake')}</Button>
      </div>
      {state !== 'idle' && (
        <p role={isError ? 'alert' : 'status'} className={cn('mt-3 text-pretty rounded-lg px-3 py-2 text-sm', isError ? 'bg-live/15' : 'bg-surface')}>
          {isError ? t(state) : ui(state === 'done' ? 'moveDone' : 'moving')}
        </p>
      )}
    </section>
  )
}
