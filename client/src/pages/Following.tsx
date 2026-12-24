import { AnimatePresence, motion } from 'motion/react'
import { Avatar } from '../components/Avatar'
import { PinButton } from '../components/CardButtons'
import { ChannelsArt } from '../components/ChannelsArt'
import { EmptyState } from '../components/EmptyState'
import { ON_TITLE, StreamGrid } from '../components/StreamGrid'
import type { Channel, Stream } from '../engine'
import { t, ui } from '../i18n'
import { agoLabel, capitalize } from '../lib/format'
import type { Async } from '../lib/useAsync'
import { useForYou } from '../recs'
import { PATHS } from '../router'

export function Following({ channels }: { channels: Async<Channel[]> }) {
  const list = channels.status === 'ready' ? channels.data : []
  const live = list.flatMap((c): Stream[] => (c.stream ? [c.stream] : []))
  const offline = list.filter((c) => !c.stream)
  const forYou = useForYou(channels)
  return (
    <div className="mx-auto flex max-w-[1600px] flex-col gap-10 px-4 pb-10 pt-4 md:px-14 md:pt-6">
      <section aria-labelledby="following-live">
        <h1 id="following-live" className="mb-6 text-balance text-2xl font-medium">{t('home_followed')}</h1>
        {channels.status === 'error' ? (
          <p className="text-pretty text-sm text-muted">{ui('loadFailed')}</p>
        ) : (
          <StreamGrid
            isLoading={channels.status === 'loading'}
            streams={live}
            button={(s) => <PinButton login={s.login} name={s.name} className={ON_TITLE} />}
            empty={<EmptyState art={<ChannelsArt mark={list.length ? 'moon' : 'heart'} className="w-60 max-w-full" />} title={list.length ? t('no_live_followed') : ui('noFollowed')} link={{ href: PATHS.explore, label: ui('exploreCategories') }} />}
          />
        )}
      </section>
      <AnimatePresence initial={false}>
        {forYou.length > 0 && (
          <motion.section key="for-you" aria-labelledby="following-for-you" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
            <h2 id="following-for-you" className="mb-4 text-balance text-lg font-medium">{t('recs_for_you')}</h2>
            <StreamGrid isLoading={false} streams={forYou} empty={null} />
          </motion.section>
        )}
      </AnimatePresence>
      {offline.length > 0 && <OfflineList channels={offline} />}
    </div>
  )
}

function OfflineList({ channels }: { channels: Channel[] }) {
  return (
    <section aria-labelledby="following-offline">
      <h2 id="following-offline" className="mb-4 text-balance text-lg font-medium">{t('offline_channels')}</h2>
      <ul data-moves className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-6">
        {channels.map((c) => (
          <li key={c.login} className="group/item relative">
            <a href={PATHS.channel(c.login)} title={c.name} className="flex items-center gap-2 rounded-lg p-2 pr-8 transition-colors duration-150 hover:bg-surface max-md:pl-0">
              <Avatar src={c.avatar} name={c.name} isLazy className="size-9 text-sm opacity-60 grayscale" />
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
