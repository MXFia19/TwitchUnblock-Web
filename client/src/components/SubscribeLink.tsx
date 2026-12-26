import { ui } from '../i18n'
import { cn } from '../lib/cn'
import { Icon } from './Icon'
import { ACTION } from './WatchParts'

export function SubscribeLink({ login }: { login: string }) {
  return (
    <a href={`https://www.twitch.tv/subs/${login}`} target="_blank" rel="noopener noreferrer" aria-label={ui('subscribe')} title={ui('subscribe')} className={cn(ACTION, 'justify-center gap-2 @max-[44rem]:w-9 @max-[44rem]:px-0')}>
      <Icon name="star" className="size-[18px]" />
      <span className="@max-[44rem]:hidden">{ui('subscribe')}</span>
    </a>
  )
}
