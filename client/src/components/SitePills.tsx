import { ui } from '../i18n'
import { PillRadios } from './PillRadios'
import { SiteIcon } from './SiteMark'

type Props<T extends string> = { name: string; ids: readonly T[]; value: T; onPick: (site: T) => void; count?: (site: T) => number }

export function SitePills<T extends 'all' | 'twitch' | 'kick'>({ name, ids, value, onPick, count }: Props<T>) {
  const options = ids.map((id) => ({
    id,
    label: id === 'all' ? ui('allSites') : id === 'kick' ? 'Kick' : 'Twitch',
    mark: id !== 'all' && <SiteIcon site={id === 'kick' ? 'kick' : 'twitch'} className="size-3.5" />,
    count: count?.(id),
  }))
  return <PillRadios isSmall isSite name={name} label={ui('site')} options={options} value={value} onChange={(id) => onPick(id as T)} />
}
