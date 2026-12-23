// what goes wrong, kept in this browser only. a report carries it. the lines are in French, like
// the engine's: the author reads them
import { captureGlobalErrors, logError } from '../../public/assets/js/errlog.js'
import { installFetchTrace, setDetailed, setWatchContext, startWatch } from '../../public/assets/js/journal.js'
import { relayHosts } from '../../public/assets/js/api.js'
import { playerPrefs } from './engine'
import { playerReport } from './player/engine-player'
import { routeOf } from './router'

export { logError }

/** what is on screen: "live login", "vod login 123". null outside the player */
export function watching() {
  const route = routeOf(new URL(location.href))
  if (route?.page === 'channel') return `live ${route.login}`
  if (route?.page === 'video') return ['vod', route.login, route.id].filter(Boolean).join(' ')
  if (route?.page === 'clip') return ['clip', route.login, route.slug].filter(Boolean).join(' ')
  return null
}

/** pass `state` when it was read earlier: it changes once playback stops */
export const logPlaybackStop = (state = playerReport()) => logError('lecteur', `${watching() ?? '?'} : la lecture s'est arrêtée (${state ?? '?'})`)

export function startJournal() {
  captureGlobalErrors()
  setDetailed(playerPrefs().prefs.detailedLog)
  installFetchTrace()
  setWatchContext(() => {
    const state = playerReport()
    return state && `${watching() ?? '?'} · ${state}`
  })
  startWatch()
  addEventListener('tu-relays-blocked', () => logError('lecteur', `relais bloqués sur cet appareil (${relayHosts().join(', ')}) : lecture par les Workers`))
}
