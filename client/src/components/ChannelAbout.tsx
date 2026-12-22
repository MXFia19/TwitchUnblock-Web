import { useCallback } from 'react'
import { getChannelAbout, type About } from '../engine'
import { t } from '../i18n'
import { viewersShort } from '../lib/format'
import { PanelText } from '../lib/panelText'
import { useAsync } from '../lib/useAsync'
import { SkeletonReveal } from './SkeletonReveal'

const isWeb = (url: string | null): url is string => /^https?:\/\//i.test(url ?? '')

/** what Twitch lists under the player: bio, followers, links and panels */
export function ChannelAbout({ login, name }: { login: string; name: string }) {
  const about = useAsync(useCallback(() => getChannelAbout(login), [login]))
  if (about.status === 'error' || (about.status === 'ready' && !about.data)) return null
  const data = about.status === 'ready' ? about.data : null
  return (
    <section aria-label={t('about_channel', { u: name })} className="mx-auto max-w-[calc((100dvh-200px)*16/9)] px-4 pb-6 lg:px-0">
      <SkeletonReveal isLoading={!data} skeleton={<div className="t-skel-bar h-36 rounded-2xl bg-surface" />}>
        {data && (
          <>
            <Bio about={data} name={name} />
            {data.panels.length > 0 && (
              <ul className="mt-4 columns-[240px] gap-4">
                {data.panels.map((p) => <Panel key={p.id} panel={p} />)}
              </ul>
            )}
          </>
        )}
      </SkeletonReveal>
    </section>
  )
}

function Bio({ about, name }: { about: About; name: string }) {
  return (
    <div className="rounded-2xl bg-panel p-5 ring-1 ring-inset ring-line">
      <h2 className="text-balance font-medium">{t('about_channel', { u: name })}</h2>
      {about.followers != null && (
        <p className="mt-1 text-sm text-muted"><span className="font-medium tabular-nums text-fg">{viewersShort(about.followers)}</span> {t('followers')}</p>
      )}
      <p className="mt-3 max-w-prose text-pretty text-sm text-muted [overflow-wrap:anywhere]">
        {about.description ? <PanelText text={about.description} /> : t('about_empty')}
      </p>
      {about.socials.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-2">
          {about.socials.map((s) => (
            <li key={s.url}>
              <a href={s.url} target="_blank" rel="noopener noreferrer" className="press inline-flex h-8 max-w-60 items-center rounded-lg bg-surface px-3 text-sm font-medium shadow-field hover:bg-raised">
                <span className="truncate">{s.title || s.name}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function Panel({ panel: p }: { panel: About['panels'][number] }) {
  const image = p.imageURL && <img src={p.imageURL} alt={p.title ?? ''} loading="lazy" decoding="async" className="w-full rounded-lg" />
  return (
    <li className="mb-4 break-inside-avoid rounded-2xl bg-panel p-3 ring-1 ring-inset ring-line">
      {image && (isWeb(p.linkURL) ? <a href={p.linkURL} target="_blank" rel="noopener noreferrer" className="block">{image}</a> : image)}
      {p.title && <h3 className="mt-3 px-1 text-balance text-sm font-medium first:mt-1">{p.title}</h3>}
      {p.description && <p className="mt-2 px-1 pb-1 text-sm text-muted [overflow-wrap:anywhere]"><PanelText text={p.description} /></p>}
    </li>
  )
}
