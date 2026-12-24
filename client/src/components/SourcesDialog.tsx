import { useId, useState, type FormEvent, type MouseEvent } from 'react'
import { sourceName } from '../../../public/assets/js/i18n.js'
import { t, ui } from '../i18n'
import { cn } from '../lib/cn'
import { hideCard } from '../lib/hideCard'
import { moveItems } from '../lib/moveItems'
import { ownWorker, removeOwnWorker } from '../own-worker'
import { addSource, closeSources, hasRoom, moveSource, ownAddress, removeSource, useSources, useSourcesOpen } from '../sources'
import { Dialog } from './Dialog'
import { Icon } from './Icon'
import { ACTION } from './WatchParts'

/** which source plays first, and which ones follow if it fails */
export function SourcesDialog() {
  const order = useSources()
  return (
    <Dialog isDrawer isOpen={useSourcesOpen()} onClose={closeSources} title={t('live_source')} subtitle={ui('sourcesSub')}>
      <ol data-moves className="mt-4 rounded-xl bg-surface p-1.5 shadow-field">
        {order.map((id, i) => (
          <li key={id} className="source-row flex h-11 items-center gap-3 pl-2.5 pr-1 text-sm">
            <span className="w-4 text-center tabular-nums text-muted">{i + 1}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{sourceName(id)}</span>
              <Address id={id} />
            </span>
            {ownAddress(id) && <RemoveButton id={id} />}
            <span className="flex">
              <MoveButton id={id} by={-1} isDisabled={i === 0} />
              <MoveButton id={id} by={1} isDisabled={i === order.length - 1} />
            </span>
          </li>
        ))}
      </ol>
      {hasRoom() && <AddSource />}
      {ownWorker && <OwnWorker address={ownWorker} />}
    </Dialog>
  )
}

function OwnWorker({ address }: { address: string }) {
  return (
    <section aria-label={t('expert_worker')} className="mt-5">
      <h3 className="text-sm font-medium">{t('expert_worker')}</h3>
      <div className="mt-2 flex h-11 items-center gap-3 rounded-xl bg-surface pl-4 pr-1.5 text-sm shadow-field">
        <span title={address} className="min-w-0 flex-1 truncate">{address.replace(/^https?:\/\//, '')}</span>
        <button type="button" onClick={removeOwnWorker} className="press h-8 shrink-0 rounded-full px-3 text-muted hover:bg-raised hover:text-fg">{ui('remove')}</button>
      </div>
    </section>
  )
}

function Address({ id }: { id: string }) {
  const text = ownAddress(id)?.replace('https://', '')
  return text && <span title={text} className="block truncate text-xs text-muted">{text}</span>
}

const BUTTON = 'press grid size-10 place-items-center rounded-full text-muted enabled:hover:bg-raised enabled:hover:text-fg disabled:opacity-30'

function RemoveButton({ id }: { id: string }) {
  return (
    <button type="button" onClick={(e) => void hideCard(e.currentTarget, () => removeSource(id))} aria-label={`${ui('removeSource')}: ${sourceName(id)}`} title={ui('removeSource')} className={cn(BUTTON, '-mr-3 shrink-0')}>
      <Icon name="x" className="size-[18px]" />
    </button>
  )
}

/** a luminous-ttv server of your own */
function AddSource() {
  const [text, setText] = useState('')
  const [isBad, setIsBad] = useState(false)
  const id = useId()
  const errorId = `${id}-error`
  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!text.trim()) return
    let isAdded = false
    moveItems(() => { isAdded = addSource(text) })
    setIsBad(!isAdded)
    if (isAdded) setText('')
  }
  return (
    <form onSubmit={onSubmit} noValidate className="mt-5">
      <label htmlFor={id} className="text-sm font-medium">{ui('ownSource')}</label>
      <div className="mt-2 flex gap-2">
        <input
          id={id}
          type="url"
          value={text}
          onChange={(e) => { setText(e.target.value); setIsBad(false) }}
          placeholder="https://…"
          maxLength={200}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          aria-invalid={isBad}
          aria-describedby={isBad ? errorId : undefined}
          className="h-10 min-w-0 flex-1 cursor-text rounded-full bg-surface px-4 text-sm shadow-field outline-none transition-shadow duration-150 placeholder:text-subtle focus:shadow-field-focus pointer-coarse:text-base"
        />
        <button type="submit" className={cn(ACTION, 'h-10')}>{ui('add')}</button>
      </div>
      {isBad && <p id={errorId} role="alert" className="mt-2 text-pretty rounded-lg bg-live/15 px-3 py-2 text-sm">{ui('badSource')}</p>}
    </form>
  )
}

function MoveButton({ id, by, isDisabled }: { id: string; by: 1 | -1; isDisabled: boolean }) {
  const move = ({ currentTarget: button }: MouseEvent<HTMLButtonElement>) => {
    moveItems(() => moveSource(id, by))
    // at the end of the list it turns off: the keys stay on the same source
    if (button.disabled) button.parentElement?.querySelector<HTMLElement>('button:enabled')?.focus()
  }
  return (
    <button
      type="button"
      disabled={isDisabled}
      onClick={move}
      aria-label={`${t(by < 0 ? 'src_up' : 'src_down')}: ${sourceName(id)}`}
      className={BUTTON}
    >
      <Icon name={by < 0 ? 'chevron-up' : 'chevron-down'} className="size-[18px]" />
    </button>
  )
}
