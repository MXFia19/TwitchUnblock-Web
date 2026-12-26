// why the live does not play as high as the channel streams it
import { getStreamFormat } from '../../../public/assets/js/api.js'
import { browserCodecs, hqMissing } from '../../../public/assets/js/hq.js'
import { segmentProxyOn } from '../../../public/assets/js/player.js'
import { canInstall, connect } from '../connect'
import { playerPrefs, type LiveLinks } from '../engine'
import { ui } from '../i18n'

type Missing = { reason: string; action: string | null; q: string; codec: string }

/** `label` is the missing quality, `action` the engine's name for its fix */
export type QualityNote = { label?: string; text: string; action?: string | null }

const TEXTS = {
  relay: 'hqRelay', ext: 'hqExt', ext_old: 'hqExtOld', ext_login: 'hqLogin', codec: 'hqCodec',
  setting: 'hqSetting', not_offered: 'hqNotOffered', reload: 'hqReload',
} as const

const isSourceOnly = (links: LiveLinks['links']) =>
  Object.keys(links ?? {}).filter((k) => !/^(auto|audio_only|audio)$/i.test(k)).length === 1

/** `isOffered` is null when the account never answered */
export async function qualityNote(login: string, links: LiveLinks['links'], isOffered: () => boolean | null): Promise<QualityNote | null> {
  const [format, codecs] = await Promise.all([getStreamFormat(login).catch(() => null), browserCodecs()])
  const missing = () => {
    const m = hqMissing({ format, hq: true, relay: segmentProxyOn(), conn: connect.state(), codecs, got: null }) as Missing | null
    if (m?.reason !== 'not_offered') return m
    if (!playerPrefs().prefs.higherQualities) return { ...m, reason: 'setting', action: 'player' }
    // the engine's relay action also starts the live over
    return isOffered() === false ? m : { ...m, reason: 'reload', action: 'relay' }
  }
  const first = missing()
  if (!first) return isSourceOnly(links) ? { get text() { return ui('sourceOnly') } } : null
  // getters: the setting, the extension or the language may change between openings
  return {
    label: `${first.q} (Source)`,
    get text() {
      const m = missing() ?? first
      return ui(TEXTS[m.reason as keyof typeof TEXTS], { codec: m.codec })
    },
    get action() {
      const action = missing()?.action ?? null
      return action === 'connect' && !canInstall ? null : action
    },
  }
}
