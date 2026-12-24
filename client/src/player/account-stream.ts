// the live through the Connect extension, with the account or the user's own proxies
import * as api from '../../../public/assets/js/api.js'
import { ACCOUNT_MIN_VERSION, canProxy, compareVersions, extBrowser } from '../../../public/assets/js/connect.js'
import { browserCodecs, buildHq, HqLive, hqCanAsk } from '../../../public/assets/js/hq.js'
import { qualityText, segmentProxyOn } from '../../../public/assets/js/player.js'
import { t } from '../../../public/assets/js/i18n.js'
import { connect, connectReady } from '../connect'
import { getLive, playerPrefs, toast, type LiveLinks } from '../engine'
import { logError } from '../journal'
import { noticeOnce } from './ad-backup'
import type { EnginePlayer } from './engine-player'

type Variants = Parameters<typeof buildHq>[0]
type Master = { variants: Variants; account?: { adFree?: boolean } }
type Answer = Partial<Master> & { error?: string }
// its JSDoc misses two of the callbacks it calls
type LiveOptions = ConstructorParameters<typeof HqLive>[0] & { onResume: () => void; log: (m: string) => void }
type Ask = { deadline: number; result: Promise<Answer> }

const ACCOUNT_WAIT_MS = 6000
const PROXY_WAIT_MS = 8000
const LAST_RESORT_MS = 10_000
// the extension may still be starting
const READY_WAIT_MS = 2500

const codeOf = (e: unknown) => (e as { code?: string } | null)?.code || 'error'
const hasLinks = (l: LiveLinks | null | undefined) => Object.keys(l?.links ?? {}).length > 0
const wantsAdFree = () => playerPrefs().prefs.subAdFree !== false
const wantsHigher = () => playerPrefs().prefs.higherQualities === true
const extension = () => connect.state() as Parameters<typeof hqCanAsk>[0]

const within = (ms: number, work: Promise<Answer>): Ask => ({
  deadline: Date.now() + ms,
  result: Promise.race([
    work.catch((e) => ({ error: codeOf(e) })),
    new Promise<Answer>((resolve) => { setTimeout(() => resolve({ error: 'timeout' }), ms) }),
  ]),
})

const askMaster = async (login: string) => connect.request<Master>('hq.master', { channel: login, codecs: await browserCodecs() })

function askAccount(login: string): Ask | null {
  // the account's segments never go through the relay
  if ((!wantsHigher() && !wantsAdFree()) || segmentProxyOn()) return null
  return within(ACCOUNT_WAIT_MS, (async () => {
    await connectReady(READY_WAIT_MS)
    const state = extension()
    // older versions do not say whether the account has ads
    const isUseful = wantsHigher() || compareVersions(state?.version, ACCOUNT_MIN_VERSION) >= 0
    return hqCanAsk(state) && isUseful ? askMaster(login) : { error: 'none' }
  })())
}

function askProxies(login: string, before: string | null): Ask & { slot: () => string | null } {
  let slot: string | null = null
  const ask = within(PROXY_WAIT_MS, (async () => {
    await connectReady(READY_WAIT_MS)
    if (!canProxy(extension())) return { error: 'none' }
    const order: string[] = api.liveSourceOrder()
    const limit = before ? order.indexOf(before) : -1
    const failed: string[] = []
    for (const id of order.filter((x, i) => api.isProxySource(x) && (limit < 0 || i < limit))) {
      try {
        const master = await connect.request<Master>('proxy.master', { channel: login, slot: api.proxySlotOf(id) })
        slot = id
        return master
      } catch (e) {
        failed.push(`${id} ${codeOf(e)}`)
        if (codeOf(e) === 'offline') break
      }
    }
    return { error: failed.join(' · ') || 'none' }
  })())
  return { ...ask, slot: () => slot }
}

/** `current` is the usual source: it plays during ads and takes over if this one fails */
export function accountStream(player: EnginePlayer, login: string, current: LiveLinks, isCurrent: () => boolean) {
  let live: HqLive | null = null
  let created: HqLive | null = null
  let account: Ask | null = null
  let isHigherOffered: boolean | null = null
  // a new choice drops what was still being asked
  let turn = 0
  let isLatest = isCurrent
  const startTurn = () => {
    const mine = ++turn
    isLatest = () => isCurrent() && mine === turn
    return isLatest
  }
  const leave = () => {
    created?.destroy()
    created = live = null
  }

  const play = async (o: { master: Master; opts: { any: boolean; maxHeight: number }; source?: string; again: () => Promise<Master>; deadline: number }) => {
    const isWanted = isLatest
    const codecs = await browserCodecs()
    const hq = buildHq(o.master.variants, codecs, o.opts)
    if (!hq || !isWanted()) return false
    const options: LiveOptions = {
      hq,
      source: o.source,
      adFree: { ...current },
      player,
      playlist: (id: string) => connect.request<{ playlist: string }>('hq.playlist', { id }).then((d) => d.playlist),
      renew: () => o.again().then((m) => buildHq(m.variants, codecs, o.opts)),
      // by a late ad break those links may have expired
      refreshAdFree: () => getLive(login).then((l) => {
        if (!hasLinks(l) || !isCurrent()) return null
        return { ...Object.assign(current, { variants: {} }, l) }
      }),
      notify: (text: string, key?: string) => (key ? noticeOnce(text, key) : toast(text)),
      t,
      qualityText,
      onSettle: () => { live = null },
      onResume: () => { live = next },
      log: (m: string) => logError('lecteur', m),
    }
    const next = new HqLive(options)
    if (!(await next.prepare({ timeoutMs: Math.max(1500, o.deadline - Date.now()) })) || !isWanted()) {
      next.destroy()
      return false
    }
    leave()
    live = created = next
    return true
  }

  const playAccount = async (isAdFreeOnly: boolean) => {
    const got = await account?.result
    if (!account || !got?.variants) return false
    isHigherOffered = buildHq(got.variants, await browserCodecs()) !== null
    const isAdFree = wantsAdFree() && got.account?.adFree === true
    if (!isAdFree && (isAdFreeOnly || !wantsHigher())) return false
    const opts = { any: isAdFree, maxHeight: wantsHigher() ? 0 : 1080 }
    const isPlaying = await play({ master: got as Master, opts, again: () => askMaster(login), deadline: account.deadline })
    if (isPlaying && isAdFree) noticeOnce(t('hq_account_adfree'), 'hq_account_adfree')
    return isPlaying
  }

  const playProxy = async (ask: ReturnType<typeof askProxies>) => {
    const got = await ask.result
    const id = ask.slot()
    if (!got.variants || !id) {
      if (got.error && got.error !== 'none') logError('direct', `Mon proxy : ${got.error}`)
      return false
    }
    const again = () => connect.request<Master>('proxy.master', { channel: login, slot: api.proxySlotOf(id) })
    return play({ master: got as Master, opts: { any: true, maxHeight: 0 }, source: id, again, deadline: ask.deadline })
  }

  const playLastResort = async () => {
    await connectReady(READY_WAIT_MS)
    if (!hqCanAsk(extension())) return false
    const ask = within(LAST_RESORT_MS, askMaster(login))
    const got = await ask.result
    if (!got.variants) return false
    const opts = { any: true, maxHeight: wantsHigher() ? 0 : 1080 }
    const isPlaying = await play({ master: got as Master, opts, again: () => askMaster(login), deadline: ask.deadline })
    if (isPlaying) toast(t(got.account?.adFree ? 'hq_account_adfree' : 'live_account_fallback'))
    return isPlaying
  }

  const onPlay = () => void live?.onPlay()
  player.video.addEventListener('play', onPlay)

  return {
    get live() { return live },
    isHigherOffered: () => isHigherOffered,
    ask: () => { account = askAccount(login) },
    async choose() {
      startTurn()
      const isAlone = !hasLinks(current)
      // in Chrome a proxy also catches the account's playlists: the account goes first
      const isFirefox = extBrowser(extension()) === 'firefox'
      const proxies = isFirefox ? askProxies(login, current.source ?? null) : null
      if (await playAccount(true)) return
      if (!isCurrent() || (await playProxy(proxies ?? askProxies(login, current.source ?? null)))) return
      if (!isCurrent()) return
      if (isAlone) await playLastResort()
      else await playAccount(false)
    },
    /** false when the usual source plays, or a later choice does */
    async restart(isProxyWanted: boolean) {
      const isWanted = startTurn()
      const isProxied = isProxyWanted && (await playProxy(askProxies(login, null)))
      if (isWanted() && !isProxied) leave()
      return isProxied
    },
    update: () => {
      live?.updateAdFree({ ...current })
      return live !== null
    },
    /** true when the usual source takes over */
    onFatal: () => {
      if (!live) return false
      if (live.onFatal()) return true
      // hq.js stays put when the usual source is Twitch, which has ads too: better than nothing
      if (!hasLinks(current)) return false
      leave()
      player.swapLinks(current.links, current.variants)
      player.setLiveSource(current.source)
      return true
    },
    stop: () => {
      player.video.removeEventListener('play', onPlay)
      leave()
    },
  }
}
