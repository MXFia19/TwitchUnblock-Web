import { isIOS, playerPrefs, subscribePrefs } from '../engine'
import { parseUrl } from '../lib/parseUrl'
import type { EngineChat } from './engine-chat'

type Internals = EngineChat & { stick: boolean; scrollToBottom: () => void }

// any other site could be the sender's own, and would see who is watching
const HOSTS = new Set([
  'i.imgur.com', 'i.redd.it', 'preview.redd.it', 'pbs.twimg.com',
  'cdn.discordapp.com', 'media.discordapp.net',
  'media.tenor.com', 'media1.tenor.com', 'c.tenor.com',
  'i.giphy.com', 'media.giphy.com', 'media0.giphy.com', 'media1.giphy.com', 'media2.giphy.com', 'media3.giphy.com', 'media4.giphy.com',
  'i.ibb.co', 'i.postimg.cc', 'i.gyazo.com', 'cdn.7tv.app',
])
const IMAGE = /\.(png|jpe?g|gif|webp|avif)$/i
const FORMAT = /^(png|jpe?g|webp)$/i
// Safari keeps every frame of an animated image in memory
const MAX_IMAGES = isIOS ? 6 : 20

export function imageUrl(href: string) {
  const url = parseUrl(href)
  if (!url || !/^https?:$/.test(url.protocol) || url.port || !HOSTS.has(url.hostname)) return null
  // X keeps the type out of the name
  const isImage = IMAGE.test(url.pathname) || (url.hostname === 'pbs.twimg.com' && FORMAT.test(url.searchParams.get('format') ?? ''))
  if (!isImage) return null
  url.protocol = 'https:'
  return url.href
}

function addImage(row: HTMLElement) {
  if (row.querySelector(':scope > .link-img')) return false
  for (const link of row.querySelectorAll<HTMLAnchorElement>(':scope > .msg-body a[href]')) {
    const src = imageUrl(link.href)
    if (!src) continue
    const box = document.createElement('a')
    box.className = 'link-img'
    Object.assign(box, { href: link.href, target: '_blank', rel: link.rel, tabIndex: -1, ariaHidden: 'true' })
    const img = document.createElement('img')
    Object.assign(img, { alt: '', loading: 'lazy', decoding: 'async', referrerPolicy: 'no-referrer' })
    img.onload = () => box.classList.add('is-loaded')
    img.onerror = () => box.remove()
    img.src = src
    box.append(img)
    row.append(box)
    return true
  }
  return false
}

/** image links from known sites show their image under the message */
export function linkImages(list: HTMLElement, view: EngineChat) {
  const chat = view as Internals
  const isOn = () => playerPrefs().prefs.chatImages === true
  let wasOn = false

  const add = (rows: Iterable<Node>) => {
    let hasNew = false
    for (const row of rows) if (row instanceof HTMLElement && addImage(row)) hasNew = true
    if (!hasNew || !chat.stick) return
    const boxes = list.querySelectorAll('.link-img')
    for (let i = 0; i < boxes.length - MAX_IMAGES; i++) boxes[i].remove()
    chat.scrollToBottom()
  }

  const paint = () => {
    if (isOn() === wasOn) return
    wasOn = isOn()
    if (wasOn) return add(list.children)
    for (const box of list.querySelectorAll('.link-img')) box.remove()
    if (chat.stick) chat.scrollToBottom()
  }
  paint()
  subscribePrefs(paint)

  new MutationObserver((records) => {
    if (wasOn) add(records.flatMap((r) => [...r.addedNodes]))
  }).observe(list, { childList: true })
}
