import { useCallback } from 'react'
import { getChannelAbout, type About, type TextPanel } from '../engine'
import { t, ui } from '../i18n'
import { hoursLabel, viewersShort } from '../lib/format'
import { masonry } from '../lib/masonry'
import { PanelText } from '../lib/panelText'
import { useAsync } from '../lib/useAsync'
import { socialIcon } from '../socialIcons'
import { useWatchedMinutes } from '../watch-time'
import { ExtensionItem } from './ExtensionItem'
import { Icon } from './Icon'
import { RollingText } from './RollingText'
import { SkeletonReveal } from './SkeletonReveal'

const isWeb = (url: string | null): url is string => /^https?:\/\//i.test(url ?? '')

export function ChannelAbout({ login, name }: { login: string | null; name: string }) {
  const load = useCallback(() => getChannelAbout(login!), [login])
  const about = useAsync(login ? load : null, { key: `about:${login}` })
  if (about.status === 'error' || (about.status === 'ready' && !about.data)) return null
  const data = about.status === 'ready' ? about.data : null
  return (
    <section aria-label={t('about_channel', { u: name })} className={SECTION}>
      <SkeletonReveal isLoading={!data} skeleton={<div className="t-skel-bar h-36 rounded-2xl bg-surface" />}>
        {data && (
          <>
            <Bio about={data} login={login!} name={name} />
            {data.panels.length > 0 && (
              <ul ref={masonry} className="relative mt-6">
                {data.panels.map((p) => (p.type === 'EXTENSION' ? <ExtensionItem key={p.id} panel={p} /> : <Panel key={p.id} panel={p} />))}
              </ul>
            )}
          </>
        )}
      </SkeletonReveal>
    </section>
  )
}

const SECTION = 'mx-auto max-w-[calc((100dvh-200px)*16/9)] px-4 pb-6 lg:px-0'

/** a channel from another site has no panels */
export function PlainAbout({ about, login, name }: { about: About; login: string; name: string }) {
  return <section aria-label={t('about_channel', { u: name })} className={SECTION}><Bio about={about} login={login} name={name} /></section>
}

function Bio({ about, login, name }: { about: About; login: string; name: string }) {
  const minutes = useWatchedMinutes(login)
  return (
    <div className="flex flex-col gap-x-8 gap-y-5 rounded-2xl bg-panel p-5 ring-1 ring-inset ring-line sm:flex-row">
      <div className="min-w-0 flex-1">
        <h2 className="text-balance font-medium">{t('about_channel', { u: name })}</h2>
        <p className="mt-1 flex flex-wrap items-baseline gap-x-4 text-sm text-muted">
          {about.followers != null && <span><span className="font-medium tabular-nums text-fg">{viewersShort(about.followers)}</span> {t('followers')}</span>}
          {minutes > 0 && <span title={ui('watchTimeNote')}><span className="font-medium tabular-nums text-fg"><RollingText text={hoursLabel(minutes)} /></span> {ui('watchTime')}</span>}
        </p>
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
      <a href={url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2.5 py-1.5 text-sm font-medium text-muted transition-colors duration-150 hover:text-fg">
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
