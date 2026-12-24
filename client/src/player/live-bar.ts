import { playerPrefs, subscribePrefs } from '../engine'

export const isLiveBarOn = () => playerPrefs().prefs.liveProgress === true

export function setLiveBar(isOn: boolean) {
  const { prefs, savePrefs } = playerPrefs()
  prefs.liveProgress = isOn
  savePrefs()
}

/** the engine already draws it when Twitch records the live: this shows it */
export function liveBar(root: HTMLElement) {
  const paint = () => root.classList.toggle('has-live-bar', isLiveBarOn())
  paint()
  subscribePrefs(paint)
}
