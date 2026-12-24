// during an ad break the stream goes on from another source, and comes back after it (adbackup.js)
import { AdBackup, fetchPlaylist } from '../../../public/assets/js/adbackup.js'
import * as api from '../../../public/assets/js/api.js'
import { sourceName, t } from '../../../public/assets/js/i18n.js'
import { qualityText } from '../../../public/assets/js/player.js'
import { playerPrefs, toast, type LiveLinks } from '../engine'
import { read, write } from '../lib/storage'
import type { EnginePlayer } from './engine-player'

const SEEN_KEY = 'tu_seen_notices'

/** once per browser: after that, people know what it does */
export function noticeOnce(text: string, key: string) {
  const seen = read<string[]>(SEEN_KEY, [])
  if (seen.includes(key)) return
  toast(text)
  write(SEEN_KEY, [...seen, key].slice(-50))
}

/** the notice names a quality, and "Auto" is not one: the best it can reach */
function qualityName(player: EnginePlayer, key: string) {
  if (key !== 'Auto') return qualityText(key)
  return qualityText(Object.keys(player.links).find((k) => k !== 'Auto' && k !== 'audio_only') ?? key)
}

/** `current` is the usual source. its links can change along the way. off while another stream plays */
export function dodgeAds(player: EnginePlayer, login: string, current: LiveLinks, isOff: () => boolean) {
  const backup = new AdBackup({
    player,
    // a copy: it compares the links to know whether they changed
    main: () => ({ ...current }),
    fetchAlternate: () => api.alternateLive(login, current.source),
    fetchBackup: () => api.autoplayLive(login),
    // the relay's pass may have expired since the stream opened
    playlist: (url: string) => fetchPlaylist(api.withProxyToken(url)),
    enabled: () => !isOff() && playerPrefs().prefs.adBackup !== false,
    onSource: (id: string | null) => player.setLiveSource(id),
    sourceText: sourceName,
    qualityText: (key: string) => qualityName(player, key),
    notify: noticeOnce,
    t,
  })
  const onPlay = () => void backup.onPlay()
  player.video.addEventListener('play', onPlay)
  return {
    onAdState: (left: number) => backup.onAdState(left),
    /** the other source is playing */
    isAway: () => Boolean(backup.onBackup),
    /** true when the other source was playing and the usual one takes over */
    onFatal: () => backup.onFatal(),
    /** another source was chosen. returns the quality it had before the break */
    drop: () => backup.drop() as string | null,
    stop: () => {
      player.video.removeEventListener('play', onPlay)
      backup.destroy()
    },
  }
}
