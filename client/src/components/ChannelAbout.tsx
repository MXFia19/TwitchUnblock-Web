import { useCallback, useState } from 'react'
import { getChannelAbout, type About, type EmoteGroup, type ExtensionPanel, type TextPanel } from '../engine'
import { t, ui } from '../i18n'
import { hoursLabel, viewersShort } from '../lib/format'
import { masonry } from '../lib/masonry'
import { PanelText } from '../lib/panelText'
import { useAsync } from '../lib/useAsync'
import { socialIcon } from '../socialIcons'
import { useWatchedMinutes } from '../watch-time'
import { Icon } from './Icon'
import { RollingText } from './RollingText'
import { SkeletonReveal } from './SkeletonReveal'

const isWeb = (url: string | null): url is string => /^https?:\/\//i.test(url ?? '')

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
            <Bio about={data} login={login!} name={name} />
            {data.panels.length > 0 && (
              <ul ref={masonry} className="relative mt-6">
                {data.panels.map((p) => {
                  if (p.type !== 'EXTENSION') return <Panel key={p.id} panel={p} />
                  return p.emotes.length > 0 ? <EmotesPanel key={p.id} name={p.name} groups={p.emotes} /> : <ExtensionCard key={p.id} panel={p} />
                })}
              </ul>
            )}
          </>
        )}
      </SkeletonReveal>
    </section>
  )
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

const FADE = 'pointer-events-none absolute inset-x-0 z-10 h-4 bg-panel'

function groupTitle({ kind, tier }: EmoteGroup) {
  if (kind === 'tier') return ui('emotesTier', { n: String(tier) })
  return kind === 'follower' ? ui('emotesFollower') : 'Bits'
}

// the Emotes Showcase extension, drawn from Twitch's public data
function EmotesPanel({ name, groups }: { name: string; groups: EmoteGroup[] }) {
  return (
    <li className="absolute">
      <h3 className="mb-2 text-balance font-medium [overflow-wrap:anywhere]">{name}</h3>
      <div className="relative overflow-hidden rounded-2xl bg-panel ring-1 ring-line">
        <div className={`${FADE} top-0 [-webkit-mask-image:linear-gradient(to_bottom,black,transparent)]`} />
        <div className="flex max-h-120 flex-col gap-5 overflow-y-auto p-4">
          {groups.map((g) => (
            <section key={g.kind + g.tier}>
              <h4 className="mb-3 text-xs text-muted">{groupTitle(g)}</h4>
              <ul className="grid grid-cols-[repeat(7,2rem)] justify-between gap-y-3">
                {g.emotes.map((e) => (
                  <li key={e.id} title={e.token} className="grid size-8 place-items-center">
                    <img src={`https://static-cdn.jtvnw.net/emoticons/v2/${e.id}/default/dark/2.0`} alt={e.token} loading="lazy" decoding="async" className="max-h-full max-w-full" />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <div className={`${FADE} bottom-0 [-webkit-mask-image:linear-gradient(to_top,black,transparent)]`} />
      </div>
    </li>
  )
}

// Twitch only lets its own site embed extensions, so this shows a sample picture
function ExtensionCard({ panel: p }: { panel: ExtensionPanel }) {
  const [failed, setFailed] = useState(0)
  const picture = p.screenshots[failed]
  const hasIcon = p.icon && failed <= p.screenshots.length
  const next = () => setFailed(failed + 1)
  const link = { href: p.url, target: '_blank', rel: 'noopener noreferrer' }
  return (
    <li className="absolute">
      <h3 className="mb-2 text-balance font-medium [overflow-wrap:anywhere]">{p.name}</h3>
      <div className="overflow-hidden rounded-2xl bg-panel ring-1 ring-line">
        {/* the button below is the same link, with a name */}
        <a {...link} aria-hidden="true" tabIndex={-1} className="block bg-surface">
          {picture
            // 4:3, the size Twitch asks authors for
            ? <img key={picture} src={picture} alt="" width={1024} height={768} loading="lazy" decoding="async" onError={next} className="w-full" />
            : <span className="flex h-36 items-center justify-center">
                {hasIcon ? <img src={p.icon} alt="" decoding="async" onError={next} className="img-edge size-16 rounded-xl" /> : <Icon name="grid-2x2" className="size-10 text-muted" />}
              </span>}
        </a>
        <div className="p-4">
          {p.summary && <p className="mb-3 line-clamp-2 text-pretty text-sm">{p.summary}</p>}
          {picture && <p className="mb-3 text-pretty text-xs text-muted">{ui('extensionSample')}</p>}
          <a {...link} className="press flex h-9 items-center justify-center rounded-full bg-surface text-sm font-medium shadow-field hover:bg-raised">
            {t('clip_open_twitch')}
          </a>
        </div>
      </div>
    </li>
  )
}
