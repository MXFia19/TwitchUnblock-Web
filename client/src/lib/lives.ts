import { getLiveStreams, type Page, type Stream, type StreamSort } from '../engine'
import { getKickLives } from '../kick'
import type { AnySite } from '../site'
import { mixPages, soon } from './mixPages'

type Load = (sort: StreamSort, cursor: unknown) => Promise<Page<Stream>>
export const LIVES: Record<AnySite, Load> = {
  twitch: getLiveStreams,
  kick: getKickLives,
  all: (sort, cursor) => mixPages<Stream>(
    [(c) => getLiveStreams(sort, c), (c) => soon(getKickLives(sort, c))],
    (a, b) => (sort === 'VIEWER_COUNT_ASC' ? a.viewers - b.viewers : b.viewers - a.viewers),
  )(cursor),
}

export const livesKey = (site: AnySite, sort: StreamSort) => (site === 'twitch' ? `live:${sort}` : `${site}:live:${sort}`)
