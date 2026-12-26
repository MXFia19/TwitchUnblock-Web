// a small file of its own (vite.config.ts): asks for what the first screen shows while the rest arrives
import { initLang } from '../../public/assets/js/i18n.js'
import { store } from '../../public/assets/js/store.js'
import { askFollowed, followedKey, knownFollows, withLocal } from './followed'
import { recall } from './lib/keep'
import { getShelves } from './shelves'
import { getTopCategories, getTopStreams } from './twitch-lists'

const { prefs, token } = store as { prefs: { lang?: string; localFollows?: string[]; showTwitch?: boolean; showKick?: boolean }; token: string | null }
const defaults = (window as { TU_CONFIG?: { defaultPrefs?: { lang?: string } } }).TU_CONFIG?.defaultPrefs

const answers: Record<string, Promise<unknown>> = {}
window.unblockFirst = answers
function first(key: string, load: () => Promise<unknown>) {
  if (recall(key) !== undefined) return
  answers[key] = load()
  answers[key].catch(() => {})
}

const lang = initLang((prefs.lang || defaults?.lang) as string) as string
const follows = withLocal(token ? knownFollows() : [], prefs.localFollows ?? [])
if (follows.length) first(followedKey(follows, Boolean(token)), () => askFollowed(follows, Boolean(token)))

const isTwitchOn = prefs.showTwitch !== false || prefs.showKick === false
if (isTwitchOn && location.pathname === '/' && !location.search) {
  first(`top:${lang}`, () => getTopStreams(lang.split('-')[0]))
  first('categories', () => getTopCategories(null))
  first(`shelves:${lang}`, () => getShelves(lang))
}
