import { useCallback } from 'react'
import { getChannelAbout, type About, type ExtensionPanel, type TextPanel } from '../engine'
import { t } from '../i18n'
import { viewersShort } from '../lib/format'
import { masonry } from '../lib/masonry'
import { PanelText } from '../lib/panelText'
import { useAsync } from '../lib/useAsync'
import { socialIcon } from '../socialIcons'
import { Icon } from './Icon'
import { SkeletonReveal } from './SkeletonReveal'

const isWeb = (url: string | null): url is string => /^https?:\/\//i.test(url ?? '')

/** what Twitch lists under the player: bio, followers, links and panels. null login: not known yet */
export function ChannelAbout({ login, name }: { login: string | null; name: string }) {
  const load = useCallback(() => getChannelAbout(login!), [login])
  const about = useAsync(login ? load : null)
  if (about.status === 'error' || (about.status === 'ready' && !about.data)) return null
  const data = about.status === 'ready' ? about.data : null
  return (
    <section aria-label={t('about_channel', { u: name })} className="mx-auto max-w-[calc((100dvh-200px)*16/9)] px-4 pb-6 lg:px-0">
      <SkeletonReveal isLoading={!data} skeleton={<div className="t-skel-bar h-36 rounded-2xl bg-surface" />}>
        {data && (
          <>
            <Bio about={data} name={name} />
            {data.panels.length > 0 && (
              <ul ref={masonry} className="relative mt-6">
                {data.panels.map((p) => p.type === 'EXTENSION' ? <ExtensionCard key={p.id} panel={p} /> : <Panel key={p.id} panel={p} />)}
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
    <div className="flex flex-col gap-x-8 gap-y-5 rounded-2xl bg-panel p-5 ring-1 ring-inset ring-line sm:flex-row">
      <div className="min-w-0 flex-1">
        <h2 className="text-balance font-medium">{t('about_channel', { u: name })}</h2>
        {about.followers != null && (
          <p className="mt-1 text-sm text-muted"><span className="font-medium tabular-nums text-fg">{viewersShort(about.followers)}</span> {t('followers')}</p>
        )}
        <p className="mt-3 max-w-prose text-pretty text-sm text-muted [overflow-wrap:anywhere]">
          {about.description ? <PanelText text={about.description} /> : t('about_empty')}
        </p>
      </div>
      {about.socials.length > 0 && (
        <ul className="-my-1.5 shrink-0 sm:w-40">
          {about.socials.map((s) => <SocialLink key={s.url} url={s.url} label={s.title || s.name} />)}
        </ul>
      )}
    </div>
  )
}

function SocialLink({ url, label }: { url: string; label: string }) {
  const icon = socialIcon(url)
  return (
    <li>
      <a href={url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2.5 py-1.5 text-sm font-medium text-muted transition-colors duration-150 hover:text-fg focus-visible:text-fg">
        {icon
          ? <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4 shrink-0" dangerouslySetInnerHTML={{ __html: icon }} />
          : <Icon name="globe" className="size-4" />}
        <span title={label} className="truncate">{label}</span>
      </a>
    </li>
  )
}

function Panel({ panel: p }: { panel: TextPanel }) {
  const image = p.imageURL && <img src={p.imageURL} alt={p.title ?? ''} decoding="async" className="w-full" />
  return (
    <li className="absolute">
      {p.title && <h3 className="mb-2 text-balance font-medium [overflow-wrap:anywhere]">{p.title}</h3>}
      {image && (isWeb(p.linkURL) ? <a href={p.linkURL} target="_blank" rel="noopener noreferrer" className="block">{image}</a> : image)}
      {p.description && <p className="mt-3 text-sm text-muted first:mt-0 [overflow-wrap:anywhere]"><PanelText text={p.description} /></p>}
    </li>
  )
}

/** Twitch only lets its own site embed extensions, so this opens it there */
function ExtensionCard({ panel: p }: { panel: ExtensionPanel }) {
  return (
    <li className="absolute rounded-2xl bg-panel p-4 ring-1 ring-inset ring-line">
      <div className="flex items-center gap-3">
        {p.icon && <img src={p.icon} alt="" loading="lazy" decoding="async" className="img-edge size-10 shrink-0 rounded-lg" />}
        <h3 title={p.name} className="min-w-0 truncate text-sm font-medium">{p.name}</h3>
      </div>
      {p.summary && <p className="mt-3 line-clamp-3 text-pretty text-sm text-muted">{p.summary}</p>}
      <a href={p.url} target="_blank" rel="noopener noreferrer" className="press mt-4 flex h-9 items-center justify-center rounded-lg bg-surface text-sm font-medium shadow-field hover:bg-raised">
        {t('clip_open_twitch')}
      </a>
    </li>
  )
}
