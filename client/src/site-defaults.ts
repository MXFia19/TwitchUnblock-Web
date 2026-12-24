// a self-hosted site picks the settings its visitors start with: SITE_DEFAULTS, in config.js
import * as api from '../../public/assets/js/api.js'
import { setLang } from '../../public/assets/js/i18n.js'
import { store } from '../../public/assets/js/store.js'
import { SETTINGS } from './backup'
import { bool, list, pins } from './settings-sync'

type Defaults = Record<string, unknown> & { tour?: boolean }

const given = (window as { TU_CONFIG?: { defaultPrefs?: unknown } }).TU_CONFIG?.defaultPrefs
export const siteDefaults: Defaults = given && typeof given === 'object' && !Array.isArray(given) ? given as Defaults : {}

const address = (v: unknown): string | null => api.customSourceBase(v)

/** the ones of a backup, and what only the owner of the site decides */
const ALLOWED: typeof SETTINGS = {
  ...SETTINGS,
  pinned: pins,
  shareUsage: bool,
  vodProgress: bool,
  hideAccount: bool,
  channelPreview: bool,
  bgAudioOnly: bool,
  chatSize: (v) => (Number.isFinite(v) ? Math.min(20, Math.max(12, Math.round(v as number))) : undefined),
  liveSourceOrder: list(24, (id) => (/^[a-z][a-z0-9]{1,11}$/.test(id) ? id : null)),
  customSource: (v) => address(v) ?? undefined,
  customSources: (v) => (Array.isArray(v) ? v.slice(0, 4).map(address) : undefined),
}

/** only for what this browser never saved: each one's choice wins. before the first render */
export function applySiteDefaults() {
  store.applyDefaults(siteDefaults, ALLOWED)
  if (store.prefs.lang) setLang(store.prefs.lang)
}
