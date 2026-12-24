import { useLayoutEffect, useRef } from 'react'
import { formatDuration, type Collection, type Video } from '../engine'
import { t } from '../i18n'
import { cn } from '../lib/cn'
import { dateLabel } from '../lib/format'
import type { Async } from '../lib/useAsync'
import { PATHS } from '../router'
import { Icon } from './Icon'
import { SkeletonReveal } from './SkeletonReveal'
import { PILL } from './VideoGrid'

type Props = { collection: Async<Collection | null>; videoId: string }

/** under the player: the collection it plays from, at the current video */
export function CollectionQueue({ collection, videoId }: Props) {
  if (collection.status === 'error' || (collection.status === 'ready' && !collection.data)) return null
  const data = collection.status === 'ready' ? collection.data : null
  return (
    <div className="mx-auto max-w-[calc((100dvh-200px)*16/9)] px-4 pb-4 lg:px-0">
      <SkeletonReveal isLoading={!data} skeleton={<div className="h-80 rounded-2xl bg-surface" />}>
        {data && <Queue collection={data} videoId={videoId} />}
      </SkeletonReveal>
    </div>
  )
}

function Queue({ collection: c, videoId }: { collection: Collection; videoId: string }) {
  const list = useRef<HTMLUListElement>(null)
  const index = c.videos.findIndex((v) => v.id === videoId)
  useLayoutEffect(() => {
    const row = list.current?.children[index]
    // not scrollIntoView: it would move the page too
    if (list.current && row instanceof HTMLElement) list.current.scrollTop = row.offsetTop - row.offsetHeight
  }, [index])
  return (
    <section aria-label={c.title} className="overflow-hidden rounded-2xl bg-panel ring-1 ring-inset ring-line">
      <header className="flex items-center gap-3 px-4 pb-2 pt-4">
        <Icon name="list-video" className="text-muted" />
        <h2 title={c.title} className="min-w-0 flex-1 truncate font-medium">{c.title}</h2>
        <span className="shrink-0 text-sm tabular-nums text-muted">{index < 0 ? c.total : `${index + 1} / ${c.total}`}</span>
      </header>
      <div className="relative">
        <div className="pointer-events-none absolute inset-x-px top-0 z-10 h-4 bg-panel [-webkit-mask-image:linear-gradient(to_bottom,black,transparent)]" />
        <ul ref={list} className="relative max-h-72 overflow-y-auto overscroll-contain px-2 py-2">
          {c.videos.map((v) => <Row key={v.id} video={v} collection={c.id} isCurrent={v.id === videoId} />)}
        </ul>
        <div className="pointer-events-none absolute inset-x-px bottom-px z-10 h-4 rounded-b-2xl bg-panel [-webkit-mask-image:linear-gradient(to_top,black,transparent)]" />
      </div>
    </section>
  )
}

function Row({ video: v, collection, isCurrent }: { video: Video; collection: string; isCurrent: boolean }) {
  return (
    <li>
      <a
        href={PATHS.inCollection(v.id, collection)}
        aria-current={isCurrent || undefined}
        className={cn('flex gap-3 rounded-xl p-2 transition-colors duration-150 hover:bg-surface focus-visible:-outline-offset-2', isCurrent && 'bg-surface')}
      >
        <span className="relative aspect-video w-28 shrink-0 overflow-hidden rounded-lg bg-raised">
          {v.thumb && <img src={v.thumb} alt="" loading="lazy" decoding="async" className="img-edge size-full rounded-lg object-cover" />}
          {isCurrent
            ? <span className="absolute inset-0 grid place-items-center bg-black/60 text-white"><Icon name="play-fill" /></span>
            : v.length > 0 && <span className={`${PILL} bottom-1 left-1`}>{formatDuration(v.length)}</span>}
        </span>
        <span className="min-w-0 flex-1 self-center">
          <span title={v.title} className={cn('line-clamp-2 text-sm font-medium [overflow-wrap:anywhere]', isCurrent && 'text-accent-hi')}>{v.title || t('vods')}</span>
          <span className="block truncate text-xs text-muted">{dateLabel(v.date)}</span>
        </span>
      </a>
    </li>
  )
}
