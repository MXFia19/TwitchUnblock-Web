import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createRecs } from '../../public/assets/js/recs.js'
import { thumb } from '../../public/assets/js/util.js'
import { connect, wasHere } from './connect'
import { getTopStreams, playerPrefs, subscribePrefs, type Channel, type Stream } from './engine'
import { lang } from './i18n'
import { getKickTop, getKickTopOf, kickLogin } from './kick'
import { askOnce, keep, recall } from './lib/keep'
import { moveItems } from './lib/moveItems'
import { useAsync, type Async } from './lib/useAsync'
import { hasTag, useHiddenCategories, useHiddenChannels, useHiddenTags, useKickSaved } from './lists'
import { useShownSites } from './site'

// the engine keeps each list 5 or 10 minutes, so most checks ask nothing
const CHECK_EVERY_MS = 60_000

// the engine waits for the extension: only worth it for whoever had it last time
const isWaiting = () => connect.state().availability === 'idle' || connect.state().availability === 'detecting'
const accountList = { ...connect, state: () => (isWaiting() && !wasHere() ? { availability: 'absent' } : connect.state()) }

// throws when the browser blocks the site's data
const storage = (() => { try { return localStorage } catch { return null } })()

const listeners = new Set<() => void>()
const engine = createRecs({
  storage,
  connect: accountList,
  lang,
  onUpdate: () => { for (const fn of listeners) fn() },
})

type Recs = { /** the channel similar is about */ login: string; similar: Stream[]; forYou: Stream[] }
const NONE: Recs = { login: '', similar: [], forYou: [] }
// whole rows of 1, 2, 3 and 4 cards
const CARDS = 12

const isOn = () => playerPrefs().prefs.showRecommendations !== false

export const useRecsOn = () => useSyncExternalStore(subscribePrefs, isOn)

export function useRecs(followed: Async<Channel[]>, login: string | null, isShown = true): Recs {
  const isTwitchShown = useShownSites() !== 'kick'
  const isAsked = useRecsOn() && isTwitchShown && isShown && followed.status === 'ready'
  const [recs, setRecs] = useState<Recs>(() => ({ ...NONE, forYou: recall('recs') ?? [] }))
  useEffect(() => {
    if (!isAsked) return
    const read = (isAnswer: boolean) => {
      const forYou = engine.forYou() as Stream[] | null
      if (forYou) keep('recs', forYou)
      const similar = login ? (engine.similar(login) as Stream[] | null) : []
      setRecs((was) => ({
        forYou: forYou ?? was.forYou,
        // the previous list stays until the new one arrives, so they swap in place
        ...(similar || isAnswer ? { login: login ?? '', similar: similar ?? [] } : { login: was.login, similar: was.similar }),
      }))
    }
    read(false)
    const answered = () => moveItems(() => read(true))
    listeners.add(answered)
    const timer = setInterval(() => { if (!document.hidden) read(false) }, CHECK_EVERY_MS)
    return () => { listeners.delete(answered); clearInterval(timer) }
  }, [isAsked, login])

  const channels = useHiddenChannels()
  const categories = useHiddenCategories()
  const tags = useHiddenTags()
  if (!isAsked) return NONE
  const out = new Set([...channels.map((c) => c.login), ...categories.map((c) => c.id)])
  const isVisible = (s: Stream) => !out.has(s.login) && !out.has(s.gameId) && !hasTag(s, tags)
  const sized = (s: Stream) => ({ ...s, thumb: thumb(s.thumb, 440, 248) })
  const isFollowed = new Set(followed.data.map((c) => c.login))
  // keeps the channel on screen, or its row would vanish under the pointer
  const forYou = recs.forYou.filter((s) => isVisible(s) && !isFollowed.has(s.login)).map(sized)
  const above = new Set([login, ...forYou.map((s) => s.login)])
  return { login: recs.login, similar: recs.similar.filter((s) => isVisible(s) && !above.has(s.login)), forYou }
}

const KICK_ROWS = 5
const KICK_ONLY_ROWS = 12
const inEnglish = new Intl.DisplayNames(['en'], { type: 'language' })
export const kickTopKey = (language: string) => `recs:kick:${language}`
export const loadKickTop = (language: string) => getKickTop(inEnglish.of(language) ?? '')
export const loadKickTopOf = (slug: string, language: string) => askOnce(`recs:kick:${language}:${slug}`, () => getKickTopOf(slug, inEnglish.of(language) ?? ''))

/** Kick recommends nothing without an account: its most watched, in the language first */
export function useKickForYou(isShown: boolean): Stream[] {
  const sites = useShownSites()
  const isAsked = useRecsOn() && sites !== 'twitch' && isShown
  const [language] = useState(() => lang().split('-')[0])
  const key = kickTopKey(language)
  const [top, setTop] = useState<Stream[]>(() => recall(key) ?? [])
  const shown = useRef(top)
  useEffect(() => {
    if (!isAsked) return
    let isCurrent = true
    const read = () => askOnce(key, () => loadKickTop(language)).then((list) => {
      if (!isCurrent || list === shown.current) return
      shown.current = list
      moveItems(() => setTop(list))
    }, () => {})
    void read()
    const timer = setInterval(() => { if (!document.hidden) void read() }, CHECK_EVERY_MS)
    return () => { isCurrent = false; clearInterval(timer) }
  }, [isAsked, key, language])

  const followed = useKickSaved()
  const channels = useHiddenChannels()
  const tags = useHiddenTags()
  if (!isAsked) return []
  const out = new Set([...followed.map((c) => kickLogin(c.slug)), ...channels.map((c) => c.login)])
  return top.filter((s) => !out.has(s.login) && !hasTag(s, tags)).slice(0, sites === 'kick' ? KICK_ONLY_ROWS : KICK_ROWS)
}

/** Twitch recommends 10 at most, so the most watched in the language fill the rows */
export function useForYou(followed: Async<Channel[]>): Stream[] {
  const { forYou } = useRecs(followed, null)
  const hasSome = forYou.length > 0
  // fixed, so the cards on screen stay when the language changes
  const [language] = useState(lang)
  const load = useCallback(() => getTopStreams(language.split('-')[0]), [language])
  const top = useAsync(hasSome ? load : null, { key: `top:${language}` })
  const channels = useHiddenChannels()
  const categories = useHiddenCategories()
  const tags = useHiddenTags()
  // together, so the cards below do not move twice
  if (!hasSome || top.status === 'loading') return []
  const out = new Set([...(followed.status === 'ready' ? followed.data : []), ...channels, ...forYou].map((c) => c.login))
  const more = (top.status === 'ready' ? top.data : []).filter((s) => !out.has(s.login) && !categories.some((c) => c.id === s.gameId) && !hasTag(s, tags))
  return [...forYou, ...more].slice(0, CARDS)
}
