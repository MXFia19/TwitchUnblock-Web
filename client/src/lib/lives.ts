import { getLiveStreams, type Page, type Stream, type StreamSort } from '../engine'
import { getKickLives } from '../kick'
import type { AnySite } from '../site'
import { mixPages, soon } from './mixPages'

type Load = (sort: StreamSort, cursor: unknown, language: string | null) => Promise<Page<Stream>>
export const LIVES: Record<AnySite, Load> = {
  twitch: getLiveStreams,
  kick: (sort, cursor, language) => getKickLives(sort, cursor, '', language),
  all: (sort, cursor, language) => mixPages<Stream>(
    [(c) => getLiveStreams(sort, c, language), (c) => soon(getKickLives(sort, c, '', language))],
    (a, b) => (sort === 'VIEWER_COUNT_ASC' ? a.viewers - b.viewers : b.viewers - a.viewers),
  )(cursor),
}

const inLanguage = (key: string, language: string | null) => (language ? `${key}:${language}` : key)
export const livesKey = (site: AnySite, sort: StreamSort, language: string | null) => inLanguage(site === 'twitch' ? `live:${sort}` : `${site}:live:${sort}`, language)
/** `name` is the slug, with kick: before Kick's */
export const categoryLivesKey = (name: string, language: string | null) => inLanguage(`lives:${name}`, language)
