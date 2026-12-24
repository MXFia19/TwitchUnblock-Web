import { useState } from 'react'
import { claimDrop, useAnswer, useConnectDrawer, type Campaign, type Drop, type Inventory } from '../connect'
import { lang, t, ui } from '../i18n'
import { ConnectAnswer, ErrorNote, LongList } from './ConnectAnswer'
import { Icon } from './Icon'

/** the campaigns of the account that are not over */
export function ConnectDrops() {
  const { drops: stamp } = useConnectDrawer()
  const { data, error, reload } = useAnswer<Inventory>('drops.inventory', '{}', stamp)
  const [openedAt] = useState(Date.now)
  const campaigns = data?.campaigns.filter((c) => !c.endsAt || c.endsAt > openedAt) ?? []
  return (
    <ConnectAnswer error={error} isLoading={!data} onRetry={reload}>
      {campaigns.length ? (
        <LongList><ul className="grid gap-3">{campaigns.map((c) => <CampaignCard key={c.id} campaign={c} openedAt={openedAt} />)}</ul></LongList>
      ) : <p className="text-pretty py-6 text-center text-sm text-muted">{ui('noDrops')}</p>}
    </ConnectAnswer>
  )
}

const day = (ms: number) => new Date(ms).toLocaleDateString(lang(), { day: 'numeric', month: 'short' })

function CampaignCard({ campaign: c, openedAt }: { campaign: Campaign; openedAt: number }) {
  const isSoon = !c.started && c.startsAt !== null && c.startsAt > openedAt
  const when = isSoon ? t('dp_starts', { d: day(c.startsAt!) }) : c.endsAt ? t('drops_notice_ends', { d: day(c.endsAt) }) : ''
  return (
    <li className="rounded-xl bg-surface p-3 shadow-field">
      <div className="flex items-center gap-3">
        {c.gameBoxArt && <img src={c.gameBoxArt} alt="" loading="lazy" decoding="async" className="aspect-3/4 w-9 shrink-0 rounded-md object-cover outline -outline-offset-1 outline-line" />}
        <div className="min-w-0 flex-1">
          <h3 title={c.name} className="truncate text-sm font-medium">{c.name}</h3>
          <p className="truncate text-xs text-muted">{[c.gameName, when].filter(Boolean).join(' · ')}</p>
        </div>
      </div>
      {c.needsLink && (
        c.linkUrl
          ? <a href={c.linkUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1.5 py-1 text-xs font-medium text-accent-hi hover:text-fg"><Icon name="link" className="size-3.5" />{ui('linkGame')}</a>
          : <p className="mt-2 text-xs text-muted">{ui('linkGame')}</p>
      )}
      <ul className="mt-3 grid gap-3">
        {c.drops.toSorted((a, b) => a.requiredMinutes - b.requiredMinutes).map((d) => <DropRow key={d.id} drop={d} />)}
      </ul>
    </li>
  )
}

type Claim = 'idle' | 'busy' | 'done'

function DropRow({ drop: d }: { drop: Drop }) {
  const [claim, setClaim] = useState<Claim>('idle')
  const [error, setError] = useState('')
  const isClaimed = d.claimed || claim === 'done'
  const watched = Math.min(d.currentMinutes, d.requiredMinutes)
  const part = isClaimed || !d.requiredMinutes ? 1 : watched / d.requiredMinutes

  const send = () => {
    setClaim('busy')
    setError('')
    claimDrop(d).then(() => setClaim('done'), (e: Error) => { setClaim('idle'); setError(e.message) })
  }

  return (
    <li>
      <div className="flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-lg bg-raised text-muted">
          {d.imageUrl ? <img src={d.imageUrl} alt="" loading="lazy" decoding="async" className="size-full object-contain" /> : <Icon name="gift" className="size-[18px]" />}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-3 text-sm">
            <span title={d.name} className="truncate">{d.name}</span>
            {isClaimed && <span className="flex shrink-0 items-center gap-1 text-xs text-muted"><Icon name="check" className="size-3.5 text-accent-hi" />{t('drops_claimed_state')}</span>}
            {!isClaimed && !d.dropInstanceId && <span className="shrink-0 text-xs tabular-nums text-muted">{t('drops_progress', { c: watched, r: d.requiredMinutes })}</span>}
          </div>
          <span aria-hidden="true" className="mt-1.5 block h-1 overflow-hidden rounded-full bg-raised">
            <span className="block h-full origin-left rounded-full bg-accent-hi transition-transform duration-250 ease-out rtl:origin-right motion-reduce:transition-none" style={{ transform: `scaleX(${part})` }} />
          </span>
        </div>
        {!isClaimed && d.dropInstanceId && (
          <button type="button" onClick={send} disabled={claim === 'busy'} aria-label={`${t('drops_claim')}: ${d.name}`} className="press h-9 shrink-0 rounded-full bg-accent px-4 text-sm font-medium text-accent-fg shadow-depth hover:bg-accent-hover disabled:pointer-events-none disabled:opacity-50">{t('drops_claim')}</button>
        )}
      </div>
      {error && <div className="mt-2"><ErrorNote>{error}</ErrorNote></div>}
    </li>
  )
}
