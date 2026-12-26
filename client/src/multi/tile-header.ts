import { getChannelInfo, getVideoInfo, knownChannel } from '../engine'
import { getKickChannel, isKick } from '../kick'
import { initial } from '../lib/format'
import { ask } from '../lib/keep'

export type TileOwner = { name: string; avatar: string }
/** the tile, its header and its chat ask at the same time */
export const askKick = (login: string) => ask(`multi:${login}`, () => getKickChannel(login.slice(5)))

type Entry = { vod?: string; login?: string; channel?: string; name: string }

/** calls onOwner with what is already known, then with the rest */
export async function tileHeader(el: HTMLElement, entry: Entry, onOwner: (owner: TileOwner, title: string) => void) {
  const login = entry.login ?? entry.channel ?? ''
  const draw = (owner: TileOwner, title = '') => {
    drawPhoto(el.querySelector('.mt-photo')!, owner)
    setText(el.querySelector('.mt-name')!, owner.name)
    if (title) setText(el.querySelector('.mt-title')!, title)
    onOwner(owner, title)
  }
  const known = knownChannel(login)
  if (known) draw(known, entry.vod ? '' : known.stream?.title)
  else drawPhoto(el.querySelector('.mt-photo')!, { name: entry.name || login, avatar: '' })

  if (entry.vod) {
    const video = await getVideoInfo(entry.vod, login).catch(() => null)
    if (video) draw(video.channel, video.title)
    return
  }
  const channel = await (isKick(login) ? askKick(login) : getChannelInfo(login)).catch(() => null)
  if (channel) draw(channel, channel.stream?.title)
}

function setText(el: HTMLElement, text: string) {
  el.textContent = text
  el.title = text
}

// the initial stays underneath in case the photo fails
function drawPhoto(host: HTMLElement, { name, avatar }: TileOwner) {
  host.textContent = initial(name)
  if (!avatar) return
  const img = new Image()
  img.alt = ''
  img.onerror = () => img.remove()
  img.src = avatar
  host.append(img)
}
