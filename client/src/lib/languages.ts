import { useSyncExternalStore } from 'react'
import { playerPrefs, subscribePrefs } from '../engine'
import { lang } from '../i18n'
import { capitalize, languageIn } from './format'

/** the ones Twitch can filter by */
export const LANGUAGES = ['ar', 'bg', 'ca', 'cs', 'da', 'de', 'el', 'en', 'es', 'fi', 'fr', 'hi', 'hu', 'id', 'it', 'ja', 'ko', 'ms', 'nl', 'no', 'pl', 'pt', 'ro', 'ru', 'sk', 'sv', 'th', 'tl', 'tr', 'uk', 'vi', 'zh', 'zh_hk']
const ALIASES: Record<string, string> = { nb: 'no', nn: 'no', fil: 'tl' }

export const validLanguage = (v: unknown) => LANGUAGES.find((l) => l === v) ?? null

export const languageName = (code: string) => capitalize(languageIn(lang(), code))

function deviceLanguage() {
  const codes = navigator.languages.map((tag) => tag.toLowerCase().split('-')[0])
  return codes.map((c) => validLanguage(ALIASES[c] ?? c)).find(Boolean) ?? 'en'
}

/** the device's first, then by name */
export function languageOptions() {
  const mine = deviceLanguage()
  const { compare } = new Intl.Collator(lang())
  const rest = LANGUAGES.filter((c) => c !== mine).map((id) => ({ id, label: languageName(id) }))
  return [{ id: mine, label: languageName(mine) }, ...rest.toSorted((a, b) => compare(a.label, b.label))]
}

const picked = () => validLanguage(playerPrefs().prefs.catLang)
/** the one the lives are in, null for all */
export const useLiveLanguage = () => useSyncExternalStore(subscribePrefs, picked)
export const liveLanguage = picked

export function setLiveLanguage(code: string | null) {
  const { prefs, savePrefs } = playerPrefs()
  prefs.catLang = code
  savePrefs()
}
