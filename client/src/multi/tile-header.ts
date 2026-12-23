// who each tile belongs to: the channel's photo and name, and what it is showing
import { getChannelInfo, getVideoInfo, knownChannel } from '../engine'
import { initial } from '../lib/format'

export type TileOwner = { name: string; avatar: string }
type Entry = { vod?: string; login?: string; channel?: string; name: string }

/** draws what is already known, then the rest. `onOwner` gets the channel and the title each time */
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
  const channel = await getChannelInfo(login).catch(() => null)
  if (channel) draw(channel, channel.stream?.title)
}

function setText(el: HTMLElement, text: string) {
  el.textContent = text
  el.title = text
}

/** the initial stays underneath in case the photo fails */
function drawPhoto(host: HTMLElement, { name, avatar }: TileOwner) {
  host.textContent = initial(name)
  if (!avatar) return
  const img = new Image()
  img.alt = ''
  img.onerror = () => img.remove()
  img.src = avatar
  host.append(img)
}
