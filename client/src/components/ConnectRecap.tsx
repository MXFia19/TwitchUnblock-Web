import { useState, type ReactNode } from 'react'
import { closeConnect, useAnswer, useConnect } from '../connect'
import { lang, t } from '../i18n'
import { PATHS } from '../router'
import { Avatar } from './Avatar'
import { ConnectAnswer, LongList } from './ConnectAnswer'
import { RadioChips } from './RadioChips'

type Category = { id: string | null; name: string; displayName: string; boxArt: string | null }
type Recap = {
  year: number | null
  years: number[]
  recap: {
    viewer: {
      hoursWatched: number; daysWatched: number; chats: number; subsGifted: number; hypeTrains: number; clips: number
      channels: { login: string; name: string; avatar: string | null; hours: number }[]
      categories: Category[]
      emotes: { id: string; text: string; count: number }[]
    } | null
    creator: {
      hoursStreamed: number; streams: number; peakViewers: number; hoursWatchedByViewers: number; newFollowers: number
      newSubs: number; chatMessages: number; clips: number; hypeTrains: number; categories: Category[]
    } | null
  } | null
}

/** exact under 10, whole above */
const amount = (n: number) => n.toLocaleString(lang(), { maximumFractionDigits: n < 10 ? 1 : 0 })
const hasAny = (part: object | null | undefined) => Boolean(part) && Object.values(part!).some((v) => (Array.isArray(v) ? v.length > 0 : Boolean(v)))

/** Twitch's yearly recap: what this account watched, and what it streamed */
export function ConnectRecap() {
  const [year, setYear] = useState<number | null>(null)
  const { session } = useConnect()
  const { data, error, reload } = useAnswer<Recap>('recap.get', JSON.stringify({ year }), session?.login)
  const viewer = hasAny(data?.recap?.viewer) ? data!.recap!.viewer : null
  const creator = hasAny(data?.recap?.creator) ? data!.recap!.creator : null
  return (
    <ConnectAnswer error={error} isLoading={!data} onRetry={reload}>
      <LongList>
        <div className="grid gap-6">
          {data && data.years.length > 1 && (
            <RadioChips name="recap-year" label={t('rc_title')} isLabelHidden options={data.years.map((y) => ({ id: String(y), label: String(y) }))} value={String(year ?? data.year)} onChange={(y) => setYear(Number(y))} />
          )}
          {!viewer && !creator && <p className="text-pretty py-6 text-center text-sm text-muted">{data?.year ? t('rc_empty', { y: data.year }) : t('rc_none')}</p>}
          {viewer && (
            <>
              <Numbers rows={[['rc_hours', viewer.hoursWatched], ['rc_days', viewer.daysWatched], ['rc_chats', viewer.chats], ['rc_subs_gifted', viewer.subsGifted], ['rc_hype_trains', viewer.hypeTrains], ['rc_clips', viewer.clips]]} />
              {viewer.channels.length > 0 && (
                <Section title={t('rc_top_channels')}>
                  <ol className="grid gap-1">
                    {viewer.channels.map((c, i) => (
                      <li key={c.login}>
                        <a href={PATHS.channel(c.login)} onClick={closeConnect} className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-1.5 text-sm hover:bg-surface">
                          <span className="w-4 text-center tabular-nums text-muted">{i + 1}</span>
                          <Avatar src={c.avatar ?? ''} name={c.name} className="size-8" />
                          <span className="min-w-0 flex-1 truncate font-medium">{c.name}</span>
                          {c.hours > 0 && <span className="shrink-0 tabular-nums text-muted">{t('rc_hours_short', { n: amount(c.hours) })}</span>}
                        </a>
                      </li>
                    ))}
                  </ol>
                </Section>
              )}
              <Categories title={t('rc_top_categories')} rows={viewer.categories} />
              {viewer.emotes.length > 0 && (
                <Section title={t('rc_top_emotes')}>
                  <ul className="flex flex-wrap gap-4">
                    {viewer.emotes.map((e) => (
                      <li key={e.id} title={e.text} className="grid justify-items-center gap-1 text-xs tabular-nums text-muted">
                        <img src={`https://static-cdn.jtvnw.net/emoticons/v2/${e.id}/default/dark/2.0`} alt={e.text} loading="lazy" className="size-10 object-contain" />
                        {e.count > 0 && amount(e.count)}
                      </li>
                    ))}
                  </ul>
                </Section>
              )}
            </>
          )}
          {creator && (
            <Section title={t('rc_creator')}>
              <Numbers rows={[['rc_hours_streamed', creator.hoursStreamed], ['rc_streams', creator.streams], ['rc_peak', creator.peakViewers], ['rc_hours_viewers', creator.hoursWatchedByViewers], ['rc_new_followers', creator.newFollowers], ['rc_new_subs', creator.newSubs], ['rc_chat_messages', creator.chatMessages], ['rc_channel_clips', creator.clips], ['rc_hype_trains', creator.hypeTrains]]} />
            </Section>
          )}
          {creator && <Categories title={t('rc_top_streamed')} rows={creator.categories} />}
        </div>
      </LongList>
    </ConnectAnswer>
  )
}

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section>
    <h3 className="mb-3 text-sm font-medium">{title}</h3>
    {children}
  </section>
)

function Numbers({ rows }: { rows: [key: string, n: number][] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3">
      {rows.filter(([, n]) => n > 0).map(([key, n]) => (
        <div key={key} className="flex flex-col-reverse">
          <dt className="text-pretty text-xs text-muted">{t(key)}</dt>
          <dd className="text-2xl font-medium tabular-nums">{amount(n)}</dd>
        </div>
      ))}
    </dl>
  )
}

function Categories({ title, rows }: { title: string; rows: Category[] }) {
  if (!rows.length) return null
  return (
    <Section title={title}>
      <ul className="grid grid-cols-4 gap-3 sm:grid-cols-5">
        {rows.map((c) => (
          <li key={c.name} title={c.displayName} className="min-w-0">
            {c.boxArt && <img src={c.boxArt} alt="" loading="lazy" className="aspect-3/4 w-full rounded-lg object-cover outline -outline-offset-1 outline-white/10" />}
            <span className="mt-1.5 block truncate text-xs text-muted">{c.displayName}</span>
          </li>
        ))}
      </ul>
    </Section>
  )
}
