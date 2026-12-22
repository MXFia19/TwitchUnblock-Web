// Puente con el motor de TwitchUnblock-Web (../public/assets/js). La UI nueva
// solo habla con este archivo: si el motor cambia una firma, se arregla aquí.
import { initLang } from '../../public/assets/js/i18n.js'
import { store as rawStore } from '../../public/assets/js/store.js'

export type Stream = {
  login: string
  name: string
  avatar: string
  title: string
  game: string
  gameId: string
  viewers: number
  thumb: string
  startedAt: string | null
  tags: string[]
}

export type Channel = {
  login: string
  name: string
  avatar: string
  lastEnd: string | null
  stream: Stream | null
}

export type Category = {
  id: string
  name: string
  slug: string
  box: string
  viewers: number | null
}

type Store = {
  prefs: { localFollows?: string[] } & Record<string, unknown>
  savePrefs: () => void
  /** Token de Twitch guardado en localStorage ('twitch_token'); lo usan las
   *  llamadas a Helix del motor. */
  token: string | null
}
const store = rawStore as unknown as Store

// Antes del primer render: el idioma elegido, o el del dispositivo.
initLang(store.prefs.lang as string)
