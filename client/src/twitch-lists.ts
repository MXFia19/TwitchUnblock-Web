// the lists home starts with. apart from engine.ts, whose player and chat take longer to arrive
import * as api from '../../public/assets/js/api.js'
import type { Category, Channel, Page, Stream, StreamSort } from './engine'
import { noteEnd, noteViewers } from './lib/viewers'

export function noteLive(channels: Channel[]) {
  for (const c of channels) if (!c.stream) noteEnd(c.login)
  noteViewers(channels.flatMap(({ login, stream }) => (stream ? { login, viewers: stream.viewers } : [])))
}

export async function getChannels(logins: string[]) {
  const channels = (await api.getChannelsByLogins(logins)) as Channel[]
  noteLive(channels)
  return channels
}

export async function getTopStreams(language: string | null): Promise<Stream[]> {
  const page = (await api.getTopStreams(language)) as { items?: Stream[] }
  return page.items ?? []
}

export async function getLiveStreams(sort: StreamSort, cursor: unknown = null, language: string | null = null): Promise<Page<Stream>> {
  const page = (await api.getTopStreams(language as null, cursor as null, [], sort)) as { items?: Stream[]; cursor?: unknown }
  return { items: page.items ?? [], cursor: page.cursor ?? null }
}

export async function getTopCategories(cursor: unknown = null): Promise<Page<Category>> {
  const page = (await api.getTopCategories(cursor as null)) as { items?: Category[]; cursor?: unknown }
  return { items: page.items ?? [], cursor: page.cursor ?? null }
}

export const getCategoryBySlug = (slug: string) => api.getCategoryBySlug(slug) as Promise<Category | null>

export const getCategoriesByIds = (ids: string[]) => api.getCategoriesByIds(ids) as Promise<Category[]>

/** the ones an account follows on Twitch, which are public */
export const getFollowedCategories = (login: string) => api.getUserFollowedCategories(login) as Promise<Category[]>

export async function getCategoryStreams(id: string, cursor: unknown = null, language: string | null = null): Promise<Page<Stream>> {
  const page = (await api.getCategoryStreams(id, cursor as null, language as null)) as { items?: Stream[]; cursor?: unknown }
  return { items: page.items ?? [], cursor: page.cursor ?? null }
}
