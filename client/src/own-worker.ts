// a worker of your own, saved in the previous interface
import { CUSTOM_WORKER } from '../../public/assets/js/api.js'
import { playerPrefs } from './engine'

export const ownWorker = CUSTOM_WORKER

// the engine only reads it on load
export function removeOwnWorker() {
  const { prefs, savePrefs } = playerPrefs()
  Object.assign(prefs, { customWorker: null, customWorkerAll: false })
  savePrefs()
  location.reload()
}
