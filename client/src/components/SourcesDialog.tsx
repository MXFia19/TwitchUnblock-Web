import type { MouseEvent } from 'react'
import { sourceName } from '../../../public/assets/js/i18n.js'
import { t, ui } from '../i18n'
import { moveItems } from '../lib/moveItems'
import { closeSources, moveSource, useSources, useSourcesOpen } from '../sources'
import { Dialog } from './Dialog'
import { Icon } from './Icon'

/** which source plays first, and which ones follow if it fails */
export function SourcesDialog() {
  const order = useSources()
  return (
    <Dialog isDrawer isOpen={useSourcesOpen()} onClose={closeSources} title={t('live_source')} subtitle={ui('sourcesSub')}>
      <ol data-moves className="mt-4 rounded-xl bg-surface p-1.5 shadow-field">
        {order.map((id, i) => (
          <li key={id} className="flex h-11 items-center gap-3 pl-2.5 pr-1 text-sm">
            <span className="w-4 text-center tabular-nums text-muted">{i + 1}</span>
            <span className="min-w-0 flex-1 truncate font-medium">{sourceName(id)}</span>
            <span className="flex">
              <MoveButton id={id} by={-1} isDisabled={i === 0} />
              <MoveButton id={id} by={1} isDisabled={i === order.length - 1} />
            </span>
          </li>
        ))}
      </ol>
    </Dialog>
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
      className="press grid size-10 place-items-center rounded-lg text-muted enabled:hover:bg-raised enabled:hover:text-fg disabled:opacity-30"
    >
      <Icon name={by < 0 ? 'chevron-up' : 'chevron-down'} className="size-[18px]" />
    </button>
  )
}
