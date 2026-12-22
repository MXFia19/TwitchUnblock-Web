import { Fragment, memo } from 'react'
import type { Channel } from '../engine'
import type { Async } from '../lib/useAsync'
import { cn } from '../lib/cn'
import { hoverBackground } from '../lib/hoverBackground'
import { t, ui, useLang } from '../i18n'
import { PATHS } from '../router'
import { Avatar } from './Avatar'
import { Viewers } from './Viewers'

type Props = {
  channels: Async<Channel[]>
  isCollapsed: boolean
  onToggle: () => void
}

/** Lista de canales seguidos, como panel flotante separado de los bordes.
 *  Colapsada muestra solo las fotos. Lo único que cambia es el ancho (card
 *  resize, transitions.dev 01), que recorta el texto: filas y rótulos miden lo
 *  mismo en los dos estados, así que las fotos no se mueven. */
export function Sidebar({ channels, isCollapsed, onToggle }: Props) {
  const isLoading = channels.status === 'loading'
  return (
    <aside
      data-chrome
      aria-label={t('rail_title')}
      data-collapsed={isCollapsed}
      data-tip-side={isCollapsed ? 'right' : undefined}
      className={cn(
        'group/side',
        'mb-[max(0.75rem,env(safe-area-inset-bottom))] ml-[max(0.75rem,env(safe-area-inset-left))]',
        't-resize hidden shrink-0 flex-col overflow-hidden rounded-2xl bg-panel shadow-float ring-1 ring-line md:flex',
        isCollapsed ? 'w-[72px]' : 'w-[264px]',
      )}
    >
      <div className="relative flex h-12 shrink-0 items-center overflow-hidden">
        <h2 className={cn('whitespace-nowrap pl-5 text-sm font-semibold', FADES_OUT)}>{t('rail_title')}</h2>
        {/* 6 px a la izquierda al colapsar: queda centrado sobre las fotos. */}
        <span className="absolute right-3 transition-transform duration-[var(--resize-dur)] ease-[var(--resize-ease)] motion-reduce:transition-none group-data-[collapsed=true]/side:-translate-x-1.5">
          <button
            type="button"
            onClick={onToggle}
            aria-label={isCollapsed ? ui('expandList') : ui('collapseList')}
            title={isCollapsed ? ui('expandList') : ui('collapseList')}
            aria-expanded={!isCollapsed}
            className="grid size-9 place-items-center rounded-lg text-muted transition-colors duration-150 hover:bg-surface hover:text-fg"
          >
            <PanelIcon />
          </button>
        </span>
      </div>

      {/* skeleton reveal (transitions.dev 14): esqueleto y lista ocupan el mismo
          hueco y se cruzan al llegar los datos. */}
      <div className={cn('t-skel is-long relative min-h-0 flex-1', !isLoading && 'is-revealed')}>
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-4 bg-panel [-webkit-mask-image:linear-gradient(to_bottom,black,transparent)]" />
        <ul aria-hidden="true" className={cn('t-skel-skeleton overflow-hidden px-2 pt-1', isLoading && 'is-pulsing')}>
          <SkeletonRows />
        </ul>
        <ul ref={slideBackground} aria-busy={isLoading} className="t-skel-content isolate overflow-y-auto overscroll-contain px-2 pb-4 pt-1 [scrollbar-width:none]">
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
const FADES_OUT = 'transition-opacity duration-150 group-data-[collapsed=true]/side:opacity-0'
const slideBackground = (list: HTMLUListElement | null) => (list ? hoverBackground(list, 'a', 'inset-x-2 rounded-lg bg-surface') : undefined)
/** El texto conserva su ancho y la fila lo recorta: no se reacomoda al animar. */
const ROW = 'relative flex h-13 items-center gap-3 overflow-hidden rounded-lg px-3'
const ROW_TEXT = 'w-[180px] shrink-0'

/** Los íconos Keyline panel-left-close y panel-left-open solo difieren en la
 *  flecha, que es la misma en espejo: se voltea y pasa por una línea recta. */
function PanelIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" className="size-[18px]">
      <path strokeWidth="1.75" d="M6 3H18C19.6569 3 21 4.34315 21 6V18C21 19.6569 19.6569 21 18 21H6C4.34315 21 3 19.6569 3 18V6C3 4.34315 4.34315 3 6 3ZM9 3V21" />
      {/* Grosor en px de pantalla (1.75 × 18/24): no se adelgaza al voltear. */}
      <path strokeWidth="1.3125" vectorEffect="non-scaling-stroke" d="M16 9L13 12L16 15" className="origin-[14.5px_12px] transition-transform duration-[var(--resize-dur)] ease-in-out motion-reduce:transition-none group-data-[collapsed=true]/side:-scale-x-100" />
    </svg>
  )
}

/** Filas para llenar la barra en cualquier ventana: las que caben en la
 *  pantalla entera; las que sobran se recortan. */
const ROW_PX = 52
const SKELETON_ROWS = Math.ceil(Math.max(screen.height, innerHeight) / ROW_PX)

/** Mismas medidas que ChannelRow: foto, nombre, categoría y espectadores. */
function SkeletonRows() {
  return Array.from({ length: SKELETON_ROWS }, (_, i) => (
    <li key={i} className={ROW}>
      <span className="size-8 shrink-0 rounded-full bg-raised" />
      <span className={cn('flex items-center gap-3', ROW_TEXT)}>
        <span className="flex-1">
          <span className="block h-5 py-1"><span className="block h-full w-3/4 rounded bg-raised" /></span>
          <span className="block h-4 py-1"><span className="block h-full w-1/2 rounded bg-raised" /></span>
        </span>
        <span className="h-2 w-9 rounded bg-raised" />
      </span>
    </li>
  ))
}

const SidebarBody = memo(function SidebarBody({ channels }: { channels: Async<Channel[]> }) {
  useLang()
  if (channels.status === 'loading') return null
  if (channels.status === 'error') {
    return <li className={cn('px-3 py-2 text-pretty text-sm text-muted', WHEN_COLLAPSED_HIDE)}>{ui('loadFailed')}</li>
  }
  if (!channels.data.length) {
    return <li className={cn('px-3 py-2 text-pretty text-sm text-muted', WHEN_COLLAPSED_HIDE)}>{t('offline_none')}</li>
  }
  // La lista llega con los canales en vivo primero: un rótulo marca dónde
  // empiezan los desconectados.
  const firstOffline = channels.data.findIndex((c) => !c.stream)
  return channels.data.map((c, i) => (
    <Fragment key={c.login}>
      {i === firstOffline && <OfflineLabel />}
      <ChannelRow channel={c} />
    </Fragment>
  ))
})

/** Colapsada se desvanece pero conserva su alto. */
function OfflineLabel() {
  return (
    <li role="presentation" className="overflow-hidden whitespace-nowrap px-3 pb-1 pt-4 text-xs font-medium text-subtle">
      <span className={FADES_OUT}>{t('offline_channels')}</span>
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
        className={ROW}
      >
        <span className="relative shrink-0">
          <Avatar src={c.avatar} name={c.name} isLazy className={cn('size-8 text-sm', !isLive && 'opacity-50 grayscale')} />
          {isLive && <span className="absolute -bottom-0.5 -right-0.5 hidden size-2.5 rounded-full bg-live ring-2 ring-panel group-data-[collapsed=true]/side:block" aria-hidden="true" />}
        </span>
        <span className={cn('flex items-center gap-3', ROW_TEXT)}>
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
        <Viewers value={s.viewers} className="shrink-0 text-muted" />
      )}
    </>
  )
}
