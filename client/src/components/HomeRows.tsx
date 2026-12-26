import { useCallback, useState } from 'react'
import type { Category, Channel, Stream } from '../engine'
import { lang, ui } from '../i18n'
import { inTurns } from '../lib/inTurns'
import { soon } from '../lib/mixPages'
import { useAsync, type Async } from '../lib/useAsync'
import { firstOnKick } from '../lib/useTopCategories'
import { hasTag, useHiddenCategories, useHiddenChannels, useHiddenTags } from '../lists'
import { loadKickTopOf, useRecs, useRecsOn } from '../recs'
import { PATHS } from '../router'
import { getLiked, getShelves, type Shelf } from '../shelves'
import { getCategoriesByIds } from '../twitch-lists'
import { CategoryCard } from './CategoryGrid'
import { Rail, RAIL_CARD } from './Rail'
import { SkeletonReveal } from './SkeletonReveal'
import { CardSkeleton, StreamCard } from './StreamGrid'

const MAX_CARDS = 12
// a shorter row looks broken
const MIN_CARDS = 4
const CATEGORY_ROWS = 2
const COLLECTION_ROWS = 3
const COLLECTION_GAMES = 2
const NO_SHELVES: Shelf[] = []
const LIKED_CATEGORIES = 8
const MAX_CATEGORIES = 16
// its lives are the ones of the Just Chatting row
const JUST_CHATTING = { category: '509658', collection: 'just-chatting-irl-streams' }
const CATEGORY_CARD = 'w-32 snap-start sm:w-40'

type Props = { followed: Async<Channel[]>; /** what the carousel above shows, null until it is known */ above: Stream[] | null; /** the most watched, to fill the first row */ popular: Stream[]; /** Kick's most watched, null until it answers */ kick: Stream[] | null }

export function HomeRows(props: Props) {
  return useRecsOn() ? <Rows {...props} /> : null
}

function Rows(props: Props) {
  const rows = useRows(props)
  return (
    <SkeletonReveal isLoading={!rows} skeleton={<RowsSkeleton />}>
      <div className="flex flex-col gap-10">
        {rows?.likes && <StreamRow id="liked" title={ui('likedChannels')} streams={rows.likes} />}
        {rows?.byCategory.map(({ category: c, streams }) => (
          <StreamRow key={c.id} id={`category-${c.id}`} title={ui('categoryChannels', { name: c.name })} href={PATHS.category(c.slug)} streams={streams} />
        ))}
        {rows?.categories && (
          <section aria-labelledby="liked-categories">
            <Rail id="liked-categories" title={ui('likedCategories')} isMoving>
              {rows.categories.map((c) => <CategoryCard key={c.id} category={c} className={CATEGORY_CARD} />)}
            </Rail>
          </section>
        )}
        {rows?.collections.map((s) => <StreamRow key={s.id} id={s.id} title={s.title} streams={s.streams} />)}
      </div>
    </SkeletonReveal>
  )
}

export function StreamRow({ id, title, href, streams }: Shelf & { href?: string }) {
  return (
    <section aria-labelledby={id}>
      <Rail id={id} title={title} href={href} isMoving>
        {streams.map((s) => <StreamCard key={s.login} stream={s} className={RAIL_CARD} />)}
      </Rail>
    </section>
  )
}

function useRows({ followed, above, popular, kick }: Props) {
  // the rows on screen stay when the language changes: only the titles do
  const [language] = useState(lang)
  const load = useCallback(() => getShelves(language), [language])
  const shelves = useAsync(load, { key: `shelves:${language}` })
  const { forYou } = useRecs(followed, null)
  const isVisible = useVisible()
  const isReady = above !== null && kick !== null && followed.status !== 'loading' && shelves.status !== 'loading'

  // read once, or the rows would change under the pointer as channels go live
  const [liked, setLiked] = useState<string | null>(null)
  if (isReady && liked === null) {
    const live = followed.status === 'ready' ? followed.data.flatMap((c) => c.stream ?? []) : []
    const common = shelves.status === 'ready' ? shelves.data.categories.map((c) => c.id) : []
    setLiked([...new Set([...byCount(live), ...byCount(forYou), ...common])].slice(0, LIKED_CATEGORIES).join())
  }
  // off, or it did not answer: not worth waiting again
  const hasKick = Boolean(kick?.length)
  const collections = shelves.status === 'ready' ? shelves.data.collections : NO_SHELVES
  const loadLiked = useCallback(async () => {
    const code = language.split('-')[0]
    const found = await getLiked(liked ? liked.split(',') : [], CATEGORY_ROWS, code)
    if (!hasKick) return { ...found, kick: {}, kickCategories: [] }
    const onKick = (c: Category) => soon(loadKickTopOf(c.slug, code)).catch(() => [])
    const [kickCategories, rows, shared] = await Promise.all([
      soon(firstOnKick()).then((p) => p.items, () => []),
      Promise.all(found.rows.map(async (r) => [r.category.id, await onKick(r.category)] as const)),
      soon(kickOfCollections(collections, found.rows.map((r) => r.category.id), onKick)).catch(() => []),
    ])
    return { ...found, kick: Object.fromEntries<Stream[]>([...rows, ...shared]), kickCategories }
  }, [liked, language, hasKick, collections])
  const mine = useAsync(liked === null ? null : loadLiked, { key: `liked:${hasKick ? 'all' : 'twitch'}:${language}:${liked}` })
  if (!isReady || mine.status === 'loading') return null

  const seen = new Set(above.map((s) => s.login))
  // each live only in the first row that has it
  const fresh = (streams: Stream[]) => streams.filter((s, i) => !seen.has(s.login) && isVisible(s) && streams.findIndex((x) => x.login === s.login) === i)
  const take = (streams: Stream[], onKick: Stream[]) => {
    const row = inTurns(fresh(streams), fresh(onKick)).slice(0, MAX_CARDS)
    if (row.length < MIN_CARDS) return null
    for (const s of row) seen.add(s.login)
    return row
  }
  const twitch = shelves.status === 'ready' ? shelves.data : { live: [], categories: [], collections: [] }
  const own = mine.status === 'ready' ? mine.data : { rows: [], categories: [], kick: {} as Record<string, Stream[]>, kickCategories: [] }
  const withStreams = <T extends { streams: Stream[]; onKick: Stream[] }>(row: T): T[] => { const streams = take(row.streams, row.onKick); return streams ? [{ ...row, streams }] : [] }

  // Twitch names them in the site's language, the engine in the browser's
  const names = new Map(twitch.categories.map((c) => [c.id, c.name]))
  const named = ({ category: c, streams }: (typeof own.rows)[number]) => {
    const name = names.get(c.id) ?? c.name
    const inName = (list: Stream[]) => list.map((s) => ({ ...s, game: name }))
    return { category: { ...c, name }, streams: inName(streams), onKick: inName(own.kick[c.id] ?? []) }
  }

  const likes = take([...forYou, ...twitch.live, ...popular], kick)
  const byCategory = own.rows.map(named).filter((r) => isVisible(r.category)).flatMap(withStreams)
  const hasChatting = byCategory.some((r) => r.category.id === JUST_CHATTING.category)
  const onTwitch = [...new Map([...own.categories, ...twitch.categories].map((c) => [c.id, c])).values()].filter(isVisible)
  // the same ones first, then its most watched
  const isShared = (c: Category) => onTwitch.some((x) => x.slug === c.slug)
  const onKick = own.kickCategories.filter(isVisible).toSorted((a, b) => Number(isShared(b)) - Number(isShared(a)))
  const categories = inTurns(onTwitch, onKick).slice(0, MAX_CATEGORIES)
  return {
    likes,
    byCategory,
    categories: categories.length >= MIN_CARDS ? categories : null,
    collections: twitch.collections.filter((s) => !(hasChatting && s.id === JUST_CHATTING.collection)).map((s) => ({ ...s, onKick: own.kick[s.id] ?? [] })).flatMap(withStreams).slice(0, COLLECTION_ROWS),
  }
}

/** Kick has no collections: its lives of their most common games */
async function kickOfCollections(all: Shelf[], shown: string[], onKick: (c: Category) => Promise<Stream[]>) {
  const collections = all.filter((s) => !(s.id === JUST_CHATTING.collection && shown.includes(JUST_CHATTING.category))).slice(0, COLLECTION_ROWS)
  const games = collections.map((s) => byCount(s.streams).slice(0, COLLECTION_GAMES))
  const ids = [...new Set(games.flat())]
  const categories = ids.length ? await getCategoriesByIds(ids) : []
  return Promise.all(collections.map(async (s, i) => {
    const lives = await Promise.all(categories.filter((c) => games[i].includes(c.id)).map(onKick))
    return [s.id, lives.reduce<Stream[]>(inTurns, [])] as const
  }))
}

/** the categories of these lives, the most common first */
function byCount(streams: Stream[]) {
  const counts = new Map<string, number>()
  for (const { gameId } of streams) if (gameId) counts.set(gameId, (counts.get(gameId) ?? 0) + 1)
  return [...counts].sort((a, b) => b[1] - a[1]).map(([id]) => id)
}

function useVisible() {
  const channels = useHiddenChannels()
  const categories = useHiddenCategories()
  const tags = useHiddenTags()
  const isHidden = (id: string) => categories.some((c) => c.id === id)
  return (x: Stream | Category) => ('login' in x
    ? !channels.some((c) => c.login === x.login) && !isHidden(x.gameId) && !hasTag(x, tags)
    : !isHidden(x.id))
}

function RowsSkeleton() {
  return (
    <div className="flex flex-col gap-10">
      {['likes', 'first', 'second'].map((row) => (
        <div key={row} className="overflow-hidden px-4 md:px-14">
          <span className="flex h-9 items-center"><span className="h-5 w-64 rounded bg-surface" /></span>
          <ul className="flex w-max gap-4 pb-1 pt-3">
            {Array.from({ length: MAX_CARDS / 2 }, (_, i) => <CardSkeleton key={i} className={RAIL_CARD} />)}
          </ul>
        </div>
      ))}
    </div>
  )
}
