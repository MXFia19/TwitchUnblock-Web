import { clipSlugFrom } from '../../../public/assets/js/api.js'
import { PATHS, routeOf } from '../router'

export function pastedPath(text: string): string | null {
  const s = text.trim()
  if (/^\d{8,20}$/.test(s)) return PATHS.video(s, '')
  const clip = clipSlugFrom(s)
  if (clip) return PATHS.clip(clip)
  const kick = /^(?:https?:\/\/)?(?:www\.|player\.)?kick\.com\/([\w-]+)/i.exec(s)?.[1]
  if (kick) return PATHS.channel(`kick/${kick.toLowerCase()}`)
  const path = /^(?:https?:\/\/)?(?:www\.|m\.)?twitch\.tv(\/\S+)$/i.exec(s)?.[1]
  if (!path) return null
  const url = new URL(path, location.origin)
  // "/.//host" becomes "//host", which is another site
  const isOurs = url.origin === location.origin && !url.pathname.startsWith('//')
  return isOurs && routeOf(url) ? url.pathname + url.search : null
}
