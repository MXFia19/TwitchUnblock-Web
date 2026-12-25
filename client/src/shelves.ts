import { GQL_CLIENT_ID } from '../../public/assets/js/api.js'
import { acceptLanguage, cleanStream, createRecs } from '../../public/assets/js/recs.js'
import { lang } from '../../public/assets/js/i18n.js'
import { thumb } from '../../public/assets/js/util.js'
import type { Category, Stream } from './engine'
import { getCategoriesByIds, getCategoryStreams } from './twitch-lists'

export type Shelf = { id: string; title: string; streams: Stream[] }
/** rows of Twitch's own home, for someone without an account */
type Shelves = { live: Stream[]; categories: Category[]; collections: Shelf[] }

const CONTEXT = 'platform: "web", clientApp: "twilight", location: "home", referrerDomain: "", viewportHeight: 900, viewportWidth: 1400'
const QUERY = `query { shelves(itemsPerRow: 12, first: 12, platform: "web", requestID: "home", context: { ${CONTEXT} }) { edges { node {
  title { key localizedTitleTokens { node { __typename ... on BrowsableCollection { name { fallbackLocalizedTitle } } } } }
  content { edges { node { __typename
    ... on Stream { title viewersCount createdAt game { id displayName } freeformTags { name } broadcaster { login displayName profileImageURL(width: 70) } }
    ... on Game { id displayName slug viewersCount boxArtURL(width: 285, height: 380) } } } } } } } }`

type Edges<T> = { edges?: ({ node?: T | null } | null)[] | null } | null
type RawItem = {
  __typename?: string
  id?: string
  slug?: string
  displayName?: string
  boxArtURL?: string
  title?: string
  viewersCount?: number
  createdAt?: string
  game?: { id: string; displayName: string } | null
  freeformTags?: { name: string }[] | null
  broadcaster?: { login: string; displayName: string; profileImageURL: string } | null
}
type RawShelf = {
  title?: { key?: string; localizedTitleTokens?: ({ node?: { name?: { fallbackLocalizedTitle?: string } | null } | null } | null)[] | null } | null
  content?: Edges<RawItem>
}

const nodes = <T>(list?: Edges<T>) => (list?.edges ?? []).flatMap((e) => (e?.node ? [e.node] : []))

function toStream(raw: RawItem): Stream[] {
  const { broadcaster: b, game } = raw
  const s = cleanStream({
    login: b?.login, name: b?.displayName, avatar: b?.profileImageURL, title: raw.title, game: game?.displayName, gameId: game?.id,
    viewers: raw.viewersCount, startedAt: raw.createdAt, tags: raw.freeformTags?.map((x) => x.name),
  }) as Stream | null
  return s ? [{ ...s, thumb: thumb(s.thumb, 440, 248) }] : []
}

const toCategory = (g: RawItem): Category[] => (g.id && g.slug
  ? [{ id: g.id, name: g.displayName ?? '', slug: g.slug, box: g.boxArtURL ?? '', viewers: g.viewersCount ?? null }]
  : [])

// throws when the browser blocks the site's data
const storage = (() => { try { return localStorage } catch { return null } })()
// recs.ts reads the same id, but it waits for the extension
const { deviceId } = createRecs({ storage, connect: { onChange() {} }, lang })

export async function getShelves(language: string): Promise<Shelves> {
  const res = await fetch('https://gql.twitch.tv/gql', {
    method: 'POST',
    // text/plain and the device id: as recs.js, or Twitch answers with a list for nobody
    headers: { 'Client-Id': GQL_CLIENT_ID, 'Content-Type': 'text/plain;charset=UTF-8', 'Accept-Language': acceptLanguage(language), 'X-Device-Id': deviceId() },
    body: JSON.stringify({ query: QUERY }),
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const answer = (await res.json()) as { data?: { shelves?: Edges<RawShelf> } | null }
  const rows = nodes(answer.data?.shelves)
  if (!rows.length) throw new Error('shelves')
  const items = (key: string) => rows.filter((r) => r.title?.key === key).flatMap((r) => nodes(r.content))
  return {
    live: items('TopLiveChannelsYouMayLikeLoggedOut').flatMap(toStream),
    categories: items('TopGamesForYou').flatMap(toCategory),
    // only the collections bring a name in the reader's language
    collections: rows.flatMap((r): Shelf[] => {
      const title = r.title?.localizedTitleTokens?.find((x) => x?.node?.name)?.node?.name?.fallbackLocalizedTitle
      return title && r.title?.key ? [{ id: r.title.key, title, streams: nodes(r.content).flatMap(toStream) }] : []
    }),
  }
}

/** the liked categories, and the lives of the first ones */
export async function getLiked(ids: string[], rows: number, language: string) {
  const [categories, ...lives] = await Promise.all([
    ids.length ? getCategoriesByIds(ids) : [],
    ...ids.slice(0, rows).map((id) => getCategoryStreams(id, null, language).then((p) => p.items, () => [])),
  ])
  // the engine answers some failures with an empty list
  if (ids.length && !categories.length) throw new Error('liked')
  const byId = new Map(categories.map((c) => [c.id, c]))
  return {
    categories: ids.flatMap((id) => byId.get(id) ?? []),
    rows: lives.flatMap((streams, i) => { const category = byId.get(ids[i]); return category ? [{ category, streams }] : [] }),
  }
}
