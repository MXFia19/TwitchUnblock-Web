import { Fragment, memo } from 'react'
import type { Channel } from '../engine'
import type { Async } from '../lib/useAsync'
import { cn } from '../lib/cn'
import { t, ui } from '../i18n'
import { viewersLabel, viewersShort } from '../lib/format'
import { PATHS } from '../router'
import { Avatar } from './Avatar'
import { Icon } from './Icon'

type Props = {
  channels: Async<Channel[]>
  isCollapsed: boolean
  onToggle: () => void
}

/** Lista de canales seguidos, como panel flotante separado de los bordes.
 *  Colapsada muestra solo las fotos. El ancho se anima con card resize
 *  (transitions.dev 01): las fotos quedan en la misma x en los dos anchos y
 *  el botón va pegado al borde derecho, así que nada salta mientras cambia. */
export function Sidebar({ channels, isCollapsed, onToggle }: Props) {
  const isLoading = channels.status === 'loading'
  return (
    <aside
      data-chrome
      aria-label={t('rail_title')}
      data-collapsed={isCollapsed}
      className={cn(
        'group/side',
        'mb-[max(0.75rem,env(safe-area-inset-bottom))] ml-[max(0.75rem,env(safe-area-inset-left))]',
        't-resize hidden shrink-0 flex-col overflow-hidden rounded-2xl bg-panel shadow-float ring-1 ring-line md:flex',
        isCollapsed ? 'w-[72px]' : 'w-[264px]',
      )}
    >
      <div className={cn('flex h-12 shrink-0 items-center', isCollapsed ? 'justify-end pr-[18px]' : 'justify-between pl-5 pr-3')}>
        {!isCollapsed && <h2 className="truncate text-sm font-semibold">{t('rail_title')}</h2>}
        <button
          type="button"
          onClick={onToggle}
          aria-label={isCollapsed ? ui('expandList') : ui('collapseList')}
          aria-expanded={!isCollapsed}
          className="press grid size-9 place-items-center rounded-lg text-muted transition-colors duration-150 hover:bg-surface hover:text-fg"
        >
          {/* icon swap (transitions.dev 09): los dos íconos viven en la misma celda. */}
          <span className="t-icon-swap" data-state={isCollapsed ? 'b' : 'a'}>
            <span className="t-icon grid" data-icon="a"><Icon name="panel-left-close" className="size-[18px]" /></span>
            <span className="t-icon grid" data-icon="b"><Icon name="panel-left-open" className="size-[18px]" /></span>
          </span>
        </button>
      </div>

      {/* skeleton reveal (transitions.dev 14): esqueleto y lista ocupan el mismo
          hueco y se cruzan al llegar los datos. */}
      <div className={cn('t-skel is-long relative min-h-0 flex-1', !isLoading && 'is-revealed')}>
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-4 bg-panel [-webkit-mask-image:linear-gradient(to_bottom,black,transparent)]" />
        <ul aria-hidden="true" className={cn('t-skel-skeleton overflow-hidden px-2', isLoading && 'is-pulsing')}>
          <SkeletonRows />
        </ul>
        <ul aria-busy={isLoading} className="t-skel-content overflow-y-auto overscroll-contain px-2 pb-4 [scrollbar-width:none]">
          {!isLoading && <SidebarBody channels={channels} />}
        </ul>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-4 bg-panel [-webkit-mask-image:linear-gradient(to_top,black,transparent)]" />
      </div>
    </aside>
  )
}

// Contraída o no se decide en CSS (`data-collapsed` del <aside>), no en React:
// así contraer no vuelve a pintar cientos de filas y el ancho empieza a
// animarse en el siguiente cuadro (antes tardaba ~150 ms con 567 canales).
const WHEN_COLLAPSED_HIDE = 'group-data-[collapsed=true]/side:hidden'

function SkeletonRows() {
  return Array.from({ length: 8 }, (_, i) => (
    <li key={i} className="flex items-center gap-3 px-3 py-2">
      <span className="size-8 shrink-0 rounded-full bg-surface" />
      <span className={cn('h-3 flex-1 rounded bg-surface', WHEN_COLLAPSED_HIDE)} />
    </li>
  ))
}

const SidebarBody = memo(function SidebarBody({ channels }: { channels: Async<Channel[]> }) {
  if (channels.status === 'loading') return null
  if (channels.status === 'error') {
    return <li className={cn('px-3 py-2 text-pretty text-sm text-muted', WHEN_COLLAPSED_HIDE)}>{ui('loadFailed')}</li>
  }
  if (!channels.data.length) {
    return <li className={cn('px-3 py-2 text-pretty text-sm text-muted', WHEN_COLLAPSED_HIDE)}>{t('offline_none')}</li>
  }
  // La lista llega con los canales en vivo primero: un rótulo marca dónde
  // empiezan los desconectados (contraída, solo una línea).
  const firstOffline = channels.data.findIndex((c) => !c.stream)
  return channels.data.map((c, i) => (
    <Fragment key={c.login}>
      {i === 0 && firstOffline !== 0 && <GroupLabel text={t('live_now')} />}
      {i === firstOffline && <GroupLabel text={t('offline_channels')} hasRule={i > 0} />}
      <ChannelRow channel={c} />
    </Fragment>
  ))
})

function GroupLabel({ text, hasRule = false }: { text: string; hasRule?: boolean }) {
  return (
    <li role="presentation" className={cn('px-3 pb-1 pt-2', hasRule && 'mt-2 border-t border-line pt-3')}>
      <span className={cn('text-xs font-medium text-subtle', WHEN_COLLAPSED_HIDE)}>{text}</span>
    </li>
  )
}

function ChannelRow({ channel: c }: { channel: Channel }) {
  const isLive = Boolean(c.stream)
  return (
    <li>
      <a
        href={PATHS.channel(c.login)}
        title={c.name}
        className={cn(
          'relative flex items-center gap-3 rounded-lg px-3 py-2 transition-colors duration-150 hover:bg-surface',
        )}
      >
        <span className="relative shrink-0">
          <Avatar src={c.avatar} name={c.name} isLazy className={cn('size-8 text-sm', !isLive && 'opacity-50 grayscale')} />
          {isLive && <span className="absolute -bottom-0.5 -right-0.5 hidden size-2.5 rounded-full bg-live ring-2 ring-panel group-data-[collapsed=true]/side:block" aria-hidden="true" />}
        </span>
        <span className="flex min-w-0 flex-1 items-center gap-3 group-data-[collapsed=true]/side:sr-only">
          <RowText channel={c} />
        </span>
      </a>
    </li>
  )
}

function RowText({ channel: c }: { channel: Channel }) {
  const s = c.stream
  return (
    <>
      <span className="min-w-0 flex-1">
        <span className={cn('block truncate text-sm font-medium', !s && 'text-muted')}>{c.name}</span>
        <span title={s?.game || undefined} className="block truncate text-xs text-subtle">{s ? s.game || t('live_now') : t('offline')}</span>
      </span>
      {s && (
        <span className="flex shrink-0 items-center gap-1.5 font-mono text-xs tabular-nums text-muted">
          <span className="size-2 rounded-full bg-live" aria-hidden="true" />
          <span aria-hidden="true">{viewersShort(s.viewers)}</span>
          <span className="sr-only">{viewersLabel(s.viewers)}</span>
        </span>
      )}
    </>
  )
}
