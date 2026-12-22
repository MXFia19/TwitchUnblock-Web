import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { mountChat } from '../chat/engine-chat'
import '../chat/chat-base.css'
import '../chat/chat-skin.css'
import {
  followedLogins, getChannelInfo, getLive, linksAvoiding, subscribeFollows, toggleFollow, type Channel, type LiveInfo, type LiveLinks,
} from '../engine'
import { t, ui } from '../i18n'
import type { Async } from '../lib/useAsync'
import { navigate, PATHS } from '../router'
import { getSession, subscribeSession } from '../session'
import { Avatar } from './Avatar'
import { ChannelAbout } from './ChannelAbout'
import { Spinner } from './Spinner'
import { Viewers } from './Viewers'
import { cn } from '../lib/cn'
import { mountPlayer, type EnginePlayer } from '../player/engine-player'
import '../player/player-base.css'
import '../player/player-skin.css'

type Phase =
  | { kind: 'loading' }
  | { kind: 'playing'; info: LiveInfo }
  | { kind: 'offline'; info: LiveInfo }
  | { kind: 'ended'; info: LiveInfo }
  | { kind: 'missing' }
  | { kind: 'error' }

type Props = { login: string; followed: Async<Channel[]> }

/** Cada cuánto se revisa si el canal sigue en vivo (como main.js). */
const INFO_EVERY_MS = 30_000

/** Lo que Esc cierra antes de salir del modo teatro. */
const OPEN_LAYER = ['.p-menu', '.emote-picker', '.user-card', '.bot-cmds', '.chat-suggest', '.chat-users', '.chat-info', '.chat-rewards']
  .map((s) => `${s}:not([hidden])`).join(', ')

const THEATRE_KEY = 'tu_theatre'
const storedTheatre = () => { try { return localStorage.getItem(THEATRE_KEY) === '1' } catch { return false } }

/** Página de un directo: el Player y el chat del motor en nuestro marco. */
export function Watch({ login, followed }: Props) {
  const frame = useRef<HTMLDivElement>(null)
  const playerHost = useRef<HTMLDivElement>(null)
  const chatHost = useRef<HTMLElement>(null)
  const isChatOpenRef = useRef(true)
  const [phase, setPhase] = useState<Phase>({ kind: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const [isChatOpen, setIsChatOpen] = useState(true)
  const [isTheatre, setIsTheatre] = useState(storedTheatre)

  const setChat = (open: boolean | ((v: boolean) => boolean)) =>
    setIsChatOpen((v) => (isChatOpenRef.current = typeof open === 'function' ? open(v) : open))

  useEffect(() => {
    if (!frame.current || !playerHost.current || !chatHost.current) return
    return mountLive(
      { frame: frame.current, player: playerHost.current, chat: chatHost.current },
      login,
      { setPhase, isChatOpen: () => isChatOpenRef.current, setChat, toggleTheatre: () => setIsTheatre((v) => !v) },
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps -- setChat y toggleTheatre solo usan setters estables
  }, [login, attempt])

  // El teatro se recuerda entre visitas; vive en <html> mientras esta página
  // esté abierta, para que la barra de arriba y la lateral se oculten (CSS).
  useEffect(() => {
    try { localStorage.setItem(THEATRE_KEY, isTheatre ? '1' : '0') } catch { /* sin almacenamiento */ }
    if (!isTheatre) return
    document.documentElement.setAttribute('data-theatre', '')
    // En captura: Esc cierra primero el menú o la ficha que esté abierta, y el
    // motor los cierra antes de que el evento llegue hasta aquí.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || document.fullscreenElement || document.querySelector(OPEN_LAYER)) return
      if (e.target instanceof Element && e.target.closest('input, textarea')) return
      setIsTheatre(false)
    }
    window.addEventListener('keydown', onKey, true)
    return () => {
      document.documentElement.removeAttribute('data-theatre')
      window.removeEventListener('keydown', onKey, true)
    }
  }, [isTheatre])

  const retry = () => {
    setPhase({ kind: 'loading' })
    setAttempt((n) => n + 1)
  }

  // Mismo margen que la barra lateral: 12 px a los bordes y entre paneles.
  return (
    <div className={cn('flex h-full flex-col lg:flex-row lg:gap-3 lg:p-3 lg:pt-0', isTheatre && 'lg:gap-0 lg:p-0')}>
      <div className={cn('lg:min-w-0 lg:flex-1 lg:overflow-y-auto', isChatOpen ? 'shrink-0' : 'max-lg:min-h-0 max-lg:flex-1 max-lg:overflow-y-auto')}>
        <div
          ref={frame}
          className={cn(
            'relative mx-auto aspect-video w-full overflow-hidden bg-black lg:max-w-[calc((100dvh-200px)*16/9)] lg:rounded-2xl lg:shadow-float lg:ring-1 lg:ring-line',
            isTheatre && 'lg:aspect-auto lg:h-full lg:max-w-none lg:rounded-none lg:shadow-none lg:ring-0',
          )}
        >
          <div ref={playerHost} className="contents" />
          <Overlay phase={phase} login={login} onRetry={retry} />
        </div>
        {'info' in phase && (
          <div className={cn(isTheatre && 'lg:hidden')}>
            <ChannelHeader info={phase.info} followed={followed} />
            {/* on phones the chat takes this space: it shows once the chat is closed */}
            <div className={cn(isChatOpen && 'max-lg:hidden')}><ChannelAbout key={phase.info.login} login={phase.info.login} name={phase.info.name} /></div>
          </div>
        )}
      </div>
      <aside
        ref={chatHost}
        hidden={!isChatOpen}
        aria-label="Chat"
        className={cn(
          'flex min-h-0 flex-1 flex-col overflow-hidden border-t border-line bg-panel lg:w-[340px] lg:flex-none lg:rounded-2xl lg:border-t-0 lg:shadow-float lg:ring-1 lg:ring-line',
          isTheatre && 'lg:rounded-none lg:border-l lg:shadow-none lg:ring-0',
        )}
      />
    </div>
  )
}

type Hosts = { frame: HTMLElement; player: HTMLElement; chat: HTMLElement }
type Callbacks = {
  setPhase: (p: Phase) => void
  isChatOpen: () => boolean
  setChat: (open: boolean | ((v: boolean) => boolean)) => void
  toggleTheatre: () => void
}

/** Pone reproductor y chat en esta página, abre el canal y devuelve la limpieza. */
function mountLive(hosts: Hosts, login: string, cb: Callbacks): () => void {
  let isCurrent = true
  const current: LiveLinks = { links: {} }
  let infoTimer = 0
  const { player, release: releasePlayer } = mountPlayer(hosts.player, {
    fullscreenTarget: hosts.frame,
    onError: () => void onPlaybackError(),
    onWorkerDown: (base) => {
      const next = linksAvoiding(base, current.links)
      if (!next) return false
      current.links = next
      player.swapLinks(next, current.variants)
      return true
    },
    isChatOpen: cb.isChatOpen,
    onToggleChat: () => cb.setChat((v) => !v),
    onTheatre: cb.toggleTheatre,
  })
  const { chat, release: releaseChat } = mountChat(hosts.chat, {
    getDelay: () => player.chatDelay(),
    isPlaying: () => isCurrent && !player.video.paused,
    onHide: () => cb.setChat(false),
    onOpenChannel: (l) => { navigate(PATHS.channel(l)) },
  })
  // Al entrar o salir de la cuenta el chat se reconecta; la foto sola no cuenta.
  const sessionKey = () => { const s = getSession(); return `${s.token}|${s.login}|${s.canChat}` }
  let lastKey = sessionKey()
  const stopSession = subscribeSession(() => {
    const key = sessionKey()
    if (key === lastKey) return
    lastKey = key
    chat.sessionChanged()
  })

  const endLive = (info: LiveInfo) => {
    clearInterval(infoTimer)
    player.stop()
    cb.setPhase({ kind: 'ended', info })
  }
  // El video deja de llegar por un fallo o porque el directo terminó: solo
  // Twitch lo sabe.
  const onPlaybackError = async () => {
    const info = await getChannelInfo(login).catch(() => null)
    if (!isCurrent) return
    if (info && !info.stream) return endLive(info)
    clearInterval(infoTimer)
    cb.setPhase({ kind: 'error' })
  }
  // Dos lecturas seguidas sin directo: una sola puede ser un corte breve.
  let misses = 0
  const refreshInfo = async () => {
    if (document.hidden) return
    const info = await getChannelInfo(login).catch(() => null)
    if (!isCurrent || !info) return
    if (info.stream) { misses = 0; return cb.setPhase({ kind: 'playing', info }) }
    if (++misses >= 2) endLive(info)
  }

  startLive(login, player, current, () => isCurrent).then((p) => {
    if (!isCurrent || !p) return
    cb.setPhase(p)
    if (p.kind === 'playing') infoTimer = window.setInterval(refreshInfo, INFO_EVERY_MS)
    if (p.kind === 'playing') chat.openLive({ channel: login, channelId: p.info.id })
    if (p.kind === 'offline') chat.openOffline(login, p.info.id)
  })
  return () => {
    isCurrent = false
    clearInterval(infoTimer)
    stopSession()
    releasePlayer()
    releaseChat()
  }
}

/** Busca el canal y sus enlaces; deja los enlaces en `current` para poder
 *  cambiar de fuente si un relay se cae. null si la página ya se cerró: el
 *  reproductor puede estar en manos de otro canal. */
async function startLive(login: string, player: EnginePlayer, current: LiveLinks, isCurrent: () => boolean): Promise<Phase | null> {
  try {
    const info = await getChannelInfo(login)
    if (!info) return { kind: 'missing' }
    if (!info.stream) return { kind: 'offline', info }
    const live = await getLive(login)
    if (!isCurrent()) return null
    if (!live?.links || !Object.keys(live.links).length) return { kind: 'error' }
    Object.assign(current, live)
    player.setHeading({ name: info.name, title: info.stream.title, game: info.stream.game, avatar: info.avatar })
    player.load({ links: live.links, variants: live.variants, kind: 'live' })
    return { kind: 'playing', info }
  } catch {
    return { kind: 'error' }
  }
}

function Overlay({ phase, login, onRetry }: { phase: Phase; login: string; onRetry: () => void }) {
  if (phase.kind === 'playing') return null
  if (phase.kind === 'loading') {
    return (
      <div className="absolute inset-0 grid place-items-center" role="status">
        <Spinner className="size-10" />
        <span className="sr-only">{t('loading_live')}</span>
      </div>
    )
  }
  const copy = {
    offline: { title: ui('offlineTitle', { c: 'info' in phase ? phase.info.name : login }), body: t('chat_offline_hint') },
    ended: { title: t('live_ended'), body: t('chat_offline_hint') },
    missing: { title: t('not_found'), body: login },
    error: { title: t('err_live'), body: t('err_live_sources') },
  }[phase.kind]
  return (
    <div className="absolute inset-0 grid place-items-center bg-panel p-6 text-center">
      <div className="max-w-sm">
        <h2 className="text-balance font-medium">{copy.title}</h2>
        <p className="mt-2 text-pretty text-sm text-muted">{copy.body}</p>
        {phase.kind === 'error'
          ? <button type="button" onClick={onRetry} className="press mt-5 rounded-lg bg-accent px-3 py-1.5 text-sm font-medium shadow-depth text-accent-fg hover:bg-accent-hi">{ui('retry')}</button>
          : <a href={phase.kind === 'missing' ? PATHS.home : `/${login}/videos`} className="press mt-5 inline-flex rounded-lg bg-fg px-3 py-1.5 text-sm font-medium text-bg">{phase.kind === 'missing' ? ui('backHome') : t('see_vods')}</a>}
      </div>
    </div>
  )
}

function ChannelHeader({ info, followed }: { info: LiveInfo; followed: Async<Channel[]> }) {
  const s = info.stream
  return (
    <header className="mx-auto flex max-w-[calc((100dvh-200px)*16/9)] flex-wrap gap-3 px-4 py-3 sm:flex-nowrap lg:px-0 lg:py-4">
      <Avatar src={info.avatar} name={info.name} className="size-12 text-lg" />
      <div className="min-w-0 flex-1">
        <h1 title={info.name} className="truncate font-medium">{info.name}</h1>
        {s?.title && <p title={s.title} className="line-clamp-2 text-pretty text-sm text-muted [overflow-wrap:anywhere]">{s.title}</p>}
        {s && (
          <p className="mt-1 flex flex-wrap items-center gap-x-3 text-sm">
            {s.game && <span className="text-accent-hi">{s.game}</span>}
            <Viewers value={s.viewers} className="text-muted" />
          </p>
        )}
      </div>
      <div className="flex shrink-0 items-start gap-2 max-sm:w-full">
        <a href={`/${info.login}/videos`} className={ACTION}>VODs</a>
        <a href={`/${info.login}/clips`} className={ACTION}>{t('clips')}</a>
        <FollowButton key={info.login} login={info.login} followed={followed} />
      </div>
    </header>
  )
}

const ACTION = 'press inline-flex h-9 items-center rounded-lg bg-surface px-3 text-sm font-medium shadow-field hover:bg-raised'

/** Seguir en este dispositivo, sin cuenta. Los que ya sigues con tu cuenta de
 *  Twitch no llevan botón: eso solo se cambia en Twitch. */
function FollowButton({ login, followed }: { login: string; followed: Async<Channel[]> }) {
  const isLocal = useSyncExternalStore(subscribeFollows, followedLogins).includes(login)
  // Recién quitado de aquí, la lista tarda en enterarse: el botón se queda.
  const [isTouched, setIsTouched] = useState(false)
  const isOnTwitch = !isLocal && !isTouched && followed.status === 'ready' && followed.data.some((c) => c.login === login)
  if (isOnTwitch) return null
  return (
    <button type="button" aria-pressed={isLocal} onClick={() => { setIsTouched(true); toggleFollow(login) }} className={cn(ACTION, !isLocal && 'bg-accent text-accent-fg shadow-depth hover:bg-accent-hi')}>
      {isLocal ? t('following') : t('follow')}
    </button>
  )
}
