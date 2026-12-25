import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { Avatar } from '../components/Avatar'
import { PinButton } from '../components/CardButtons'
import { ChannelsArt } from '../components/ChannelsArt'
import { EmptyState } from '../components/EmptyState'
import { FilterField } from '../components/FilterField'
import { PillRadios } from '../components/PillRadios'
import { SiteBadge } from '../components/SiteMark'
import { SEARCH_FROM } from '../components/NotificationsDialog'
import { SortButton, type SortOption } from '../components/SortButton'
import { ON_TITLE, StreamGrid } from '../components/StreamGrid'
import type { Channel, Stream } from '../engine'
import { t, ui } from '../i18n'
import { isKick } from '../kick'
import { agoLabel, capitalize } from '../lib/format'
import { moveItems } from '../lib/moveItems'
import { setFollowSort, useFollowSort, type FollowSort } from '../lib/sortFollowed'
import type { Async } from '../lib/useAsync'
import { useKickSaved } from '../lists'
import { useForYou } from '../recs'
import { PATHS } from '../router'

const sorts = (): SortOption<FollowSort>[] => [
  { id: 'viewers', icon: 'users', label: ui('sortMost') },
  { id: 'watched', icon: 'chart-column', label: ui('sortWatched') },
  { id: 'recent', icon: 'clock', label: ui('sortRecent') },
  { id: 'name', icon: 'a-arrow-down', label: ui('sortName') },
]

type Site = 'all' | 'twitch' | 'kick'
const isFrom = (site: Site, login: string) => site === 'all' || isKick(login) === (site === 'kick')

type Props = {
  /** both sites, in order */
  channels: Async<Channel[]>
  twitch: Async<Channel[]>
  kick: { isLoading: boolean; hasFailed: boolean }
}

export function Following({ channels, twitch, kick }: Props) {
  const hasKick = useKickSaved().length > 0
  const [picked, setSite] = useState<Site>('all')
  const site = hasKick ? picked : 'all'
  const [search, setSearch] = useState('')
  const sort = useFollowSort()
  const forYou = useForYou(twitch)
  const everyone = channels.status === 'ready' ? channels.data : []
  const all = everyone.filter((c) => isFrom(site, c.login))
  const count = (id: Site) => everyone.filter((c) => c.stream && isFrom(id, c.login)).length
  const hasFailed = (site !== 'kick' && twitch.status === 'error') || (site !== 'twitch' && kick.hasFailed)
  const hasSearch = everyone.length >= SEARCH_FROM
  const q = hasSearch ? search.trim().toLowerCase() : ''
  const list = all.filter((c) => `${c.login} ${c.name}`.toLowerCase().includes(q))
  const live = list.flatMap((c): Stream[] => (c.stream ? [c.stream] : []))
  const offline = list.filter((c) => !c.stream)
  return (
    <div className="relative mx-auto flex max-w-[1600px] flex-col gap-10 px-4 pb-10 pt-4 md:px-14 md:pt-6">
      <section aria-labelledby="following-live">
        <div className="mb-6 flex min-h-10 items-center gap-3 max-sm:flex-wrap">
          <h1 id="following-live" className="flex-1 text-balance text-2xl font-medium">{t('home_followed')}</h1>
          {hasKick && (
            <div className="w-72 max-sm:order-1 max-sm:w-full">
              <PillRadios
                isSmall
                name="following-site"
                label={ui('channels')}
                options={[{ id: 'all', label: ui('allSites'), count: count('all') }, { id: 'twitch', label: 'Twitch', count: count('twitch') }, { id: 'kick', label: 'Kick', count: count('kick') }]}
                value={site}
                onChange={(id) => moveItems(() => setSite(id as Site))}
              />
            </div>
          )}
          {hasSearch && <FilterField value={search} onChange={(value) => moveItems(() => setSearch(value))} className="w-64 min-w-0 max-sm:order-1 max-sm:w-full" />}
          {everyone.length > 1 && <SortButton options={sorts()} value={sort} onPick={(next) => moveItems(() => setFollowSort(next))} />}
        </div>
        {hasFailed && <p className="mb-6 text-pretty text-sm text-muted">{ui('loadFailed')}</p>}
        {channels.status !== 'error' && (
          <StreamGrid
            isLoading={channels.status === 'loading' || (site === 'kick' && kick.isLoading)}
            hasSites={hasKick}
            streams={live}
            button={(s) => <PinButton login={s.login} name={s.name} className={ON_TITLE} />}
            empty={q
              ? !list.length && <p role="status" className="text-sm text-muted">{t('no_result')}</p>
              : !hasFailed && <EmptyState art={<ChannelsArt mark={all.length ? 'moon' : 'heart'} className="w-60 max-w-full" />} title={all.length ? t(site === 'all' ? 'no_live_followed' : 'no_live') : ui('noFollowed')} link={site === 'kick' ? undefined : { href: PATHS.explore, label: ui('exploreCategories') }} />}
          />
        )}
      </section>
      <AnimatePresence initial={false} mode="popLayout">
        {!q && site !== 'kick' && forYou.length > 0 && (
          <motion.section key="for-you" aria-labelledby="following-for-you" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
            <h2 id="following-for-you" className="mb-4 text-balance text-lg font-medium">{t('recs_for_you')}</h2>
            <StreamGrid isLoading={false} hasSites={hasKick} streams={forYou} empty={null} />
          </motion.section>
        )}
      </AnimatePresence>
      {offline.length > 0 && <OfflineList channels={offline} hasSites={hasKick} />}
    </div>
  )
}

function OfflineList({ channels, hasSites }: { channels: Channel[]; hasSites: boolean }) {
  return (
    <section aria-labelledby="following-offline">
      <h2 id="following-offline" className="mb-4 text-balance text-lg font-medium">{t('offline_channels')}</h2>
      <ul data-moves className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-6">
        {channels.map((c) => (
          <li key={c.login} className="group/item relative">
            <a href={PATHS.channel(c.login)} title={c.name} className="flex items-center gap-2 rounded-lg p-2 pr-8 transition-colors duration-150 hover:bg-surface max-md:pl-0">
              <span className="relative shrink-0">
                <Avatar src={c.avatar} name={c.name} isLazy className="size-9 text-sm opacity-60 grayscale" />
                {hasSites && <SiteBadge login={c.login} />}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm text-muted">{c.name}</span>
                {c.lastEnd && <span className="block text-xs text-subtle">{capitalize(agoLabel(c.lastEnd))}</span>}
              </span>
            </a>
            <PinButton login={c.login} name={c.name} className="inset-y-0 right-1.5 my-auto" />
          </li>
        ))}
      </ul>
    </section>
  )
}
