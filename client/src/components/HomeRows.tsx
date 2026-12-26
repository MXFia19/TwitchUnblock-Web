import { useCallback, useState } from 'react'
import type { Category, Channel, Stream } from '../engine'
import { lang, ui } from '../i18n'
import { useAsync, type Async } from '../lib/useAsync'
import { hasTag, useHiddenCategories, useHiddenChannels, useHiddenTags } from '../lists'
import { useRecs, useRecsOn } from '../recs'
import { PATHS } from '../router'
import { getLiked, getShelves, type Shelf } from '../shelves'
import { CategoryCard } from './CategoryGrid'
import { Rail, RAIL_CARD } from './Rail'
import { SkeletonReveal } from './SkeletonReveal'
import { CardSkeleton, StreamCard } from './StreamGrid'

const MAX_CARDS = 12
// a shorter row looks broken
const MIN_CARDS = 4
const CATEGORY_ROWS = 2
const COLLECTION_ROWS = 3
const LIKED_CATEGORIES = 8
const MAX_CATEGORIES = 16
// its lives are the ones of the Just Chatting row
const JUST_CHATTING = { category: '509658', collection: 'just-chatting-irl-streams' }
const CATEGORY_CARD = 'w-32 snap-start sm:w-40'

type Props = { followed: Async<Channel[]>; /** what the carousel above shows, null until it is known */ above: Stream[] | null; /** the most watched, to fill the first row */ popular: Stream[] }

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

function useRows({ followed, above, popular }: Props) {
  // the rows on screen stay when the language changes: only the titles do
  const [language] = useState(lang)
  const load = useCallback(() => getShelves(language), [language])
  const shelves = useAsync(load, { key: `shelves:${language}` })
  const { forYou } = useRecs(followed, null)
  const isVisible = useVisible()
  const isReady = above !== null && followed.status !== 'loading' && shelves.status !== 'loading'

  // read once, or the rows would change under the pointer as channels go live
  const [liked, setLiked] = useState<string | null>(null)
  if (isReady && liked === null) {
    const live = followed.status === 'ready' ? followed.data.flatMap((c) => c.stream ?? []) : []
    const common = shelves.status === 'ready' ? shelves.data.categories.map((c) => c.id) : []
    setLiked([...new Set([...byCount(live), ...byCount(forYou), ...common])].slice(0, LIKED_CATEGORIES).join())
  }
  const loadLiked = useCallback(() => getLiked(liked ? liked.split(',') : [], CATEGORY_ROWS, language.split('-')[0]), [liked, language])
  const mine = useAsync(liked === null ? null : loadLiked, { key: `liked:${language}:${liked}` })
  if (!isReady || mine.status === 'loading') return null

  const seen = new Set(above.map((s) => s.login))
  // each live only in the first row that has it
  const take = (streams: Stream[]) => {
    const row = streams.filter((s, i) => !seen.has(s.login) && isVisible(s) && streams.findIndex((x) => x.login === s.login) === i).slice(0, MAX_CARDS)
    if (row.length < MIN_CARDS) return null
    for (const s of row) seen.add(s.login)
    return row
  }
  const twitch = shelves.status === 'ready' ? shelves.data : { live: [], categories: [], collections: [] }
  const own = mine.status === 'ready' ? mine.data : { rows: [], categories: [] }
  const withStreams = <T extends { streams: Stream[] }>(row: T): T[] => { const streams = take(row.streams); return streams ? [{ ...row, streams }] : [] }

  // Twitch names them in the site's language, the engine in the browser's
  const names = new Map(twitch.categories.map((c) => [c.id, c.name]))
  const named = ({ category: c, streams }: (typeof own.rows)[number]) => {
    const name = names.get(c.id) ?? c.name
    return { category: { ...c, name }, streams: streams.map((s) => ({ ...s, game: name })) }
  }

  const likes = take([...forYou, ...twitch.live, ...popular])
  const byCategory = own.rows.filter((r) => isVisible(r.category)).map(named).flatMap(withStreams)
  const hasChatting = byCategory.some((r) => r.category.id === JUST_CHATTING.category)
  const categories = [...new Map([...own.categories, ...twitch.categories].map((c) => [c.id, c])).values()].filter(isVisible).slice(0, MAX_CATEGORIES)
  return {
    likes,
    byCategory,
    categories: categories.length >= MIN_CARDS ? categories : null,
    collections: twitch.collections.filter((s) => !(hasChatting && s.id === JUST_CHATTING.collection)).flatMap(withStreams).slice(0, COLLECTION_ROWS),
  }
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
