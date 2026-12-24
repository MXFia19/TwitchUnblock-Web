// discord, github and ko-fi. each one can be hidden, on this device only
import { useSyncExternalStore } from 'react'
import { playerPrefs, subscribePrefs } from './engine'

export const LINKS = [
  { id: 'discord', name: 'Discord', url: 'https://discord.gg/cEsMRdxsVq' },
  { id: 'github', name: 'GitHub', url: 'https://github.com/TwitchUnblock' },
  { id: 'kofi', name: 'Ko-fi', url: 'https://ko-fi.com/mxfia19' },
]

const hidden = () => playerPrefs().prefs.hiddenHeader as string[]
export const useHiddenLinks = () => useSyncExternalStore(subscribePrefs, hidden)

export function toggleLink(id: string) {
  const { prefs, savePrefs } = playerPrefs()
  prefs.hiddenHeader = hidden().includes(id) ? hidden().filter((x) => x !== id) : [...hidden(), id]
  savePrefs()
}
