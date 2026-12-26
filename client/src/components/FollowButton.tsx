import { useState, useSyncExternalStore, type ReactNode } from 'react'
import { connect, connectError, followsChanged, useAnswer, useFollowingLogin } from '../connect'
import { followedLogins, subscribeFollows, toast, toggleFollow, type Category, type Channel } from '../engine'
import { t, ui } from '../i18n'
import { cn } from '../lib/cn'
import { isKick, type KickChannel } from '../kick'
import type { Async } from '../lib/useAsync'
import { useWidthOf } from '../lib/useWidthOf'
import { showChannel, toggleCategory, toggleKick, useKickSaved, useSavedCategories } from '../lists'
import { Dialog } from './Dialog'
import { Button, MAIN_LINK } from './DownloadSetup'
import { Icon } from './Icon'
import { NotifyBell } from './NotifyBell'
import { ACTION } from './WatchParts'

type Props = {
  login: string
  followed: Async<Channel[]>
  /** beside another violet button */
  isPlain?: boolean
}

export function FollowButton(props: Props) {
  const me = useFollowingLogin()
  if (me === props.login) return null
  return me ? <TwitchFollow {...props} /> : <DeviceFollow {...props} />
}

type ToggleProps = { login: string; isOn: boolean; isUnknown?: boolean; isPlain?: boolean; isBusy?: boolean; hasBell?: boolean; onToggle: () => void }

function Toggle({ login, isOn, isUnknown, isPlain, isBusy, hasBell = true, onToggle }: ToggleProps) {
  return (
    <span aria-hidden={isUnknown} className="t-soft inline-flex shrink-0">
      <button
        ref={useWidthOf(isOn)}
        type="button"
        aria-disabled={isBusy}
        aria-label={t(isOn ? 'unfollow' : 'follow')}
        title={isOn ? t('unfollow') : undefined}
        onClick={onToggle}
        className={cn(ACTION, 'relative overflow-clip px-0', !isOn && !isPlain && 'bg-accent text-accent-fg shadow-depth hover:bg-accent-hover')}
      >
        <span className={cn('t-heart', isOn && 'is-on')}>
          <Icon name="heart" className="size-[18px]" />
          <Icon name="heart-off" className="size-[18px]" />
        </span>
        <span aria-hidden={isOn} className={cn('t-soft whitespace-pre pe-4', isOn && 'absolute start-9')}>{t('follow')}</span>
      </button>
      {hasBell && <NotifyBell login={login} isShown={isOn && !isUnknown} />}
    </span>
  )
}

export function KickFollow({ channel: { id, slug, login, name, avatar } }: { channel: KickChannel }) {
  const isOn = useKickSaved().some((c) => c.slug === slug)
  return <Toggle login={login} isOn={isOn} hasBell={false} onToggle={() => toggleKick({ id, slug, name, avatar })} />
}

export function CategoryFollow({ category }: { category: Category }) {
  const isOn = useSavedCategories(isKick(category.id) ? 'kick' : 'twitch').some((c) => c.id === category.id)
  return <Toggle login="" isOn={isOn} hasBell={false} onToggle={() => toggleCategory(category)} />
}

function UnfollowDialog({ login, text, children, isOpen, onClose }: { login: string; text: string; children: ReactNode; isOpen: boolean; onClose: () => void }) {
  return (
    <Dialog isOpen={isOpen} onClose={onClose} title={t('unfollow_title', { c: login })}>
      <p className="mt-1 text-pretty text-sm text-muted">{text}</p>
      <div className="mt-5 grid grid-cols-2 gap-2">
        <Button onClick={onClose}>{t('cancel')}</Button>
        {children}
      </div>
    </Dialog>
  )
}

const useIsLocal = (login: string) => useSyncExternalStore(subscribeFollows, followedLogins).includes(login)

// without the extension, a channel followed on Twitch is left there
function DeviceFollow({ login, followed, isPlain }: Props) {
  const isLocal = useIsLocal(login)
  // just unfollowed: the list takes a moment to catch up
  const [isTouched, setIsTouched] = useState(false)
  const [isAsking, setIsAsking] = useState(false)
  const isOnTwitch = !isLocal && !isTouched && followed.status === 'ready' && followed.data.some((c) => c.login === login)
  const close = () => setIsAsking(false)
  const toggle = () => {
    if (isOnTwitch) return setIsAsking(true)
    setIsTouched(true)
    showChannel(login)
    toggleFollow(login)
  }
  return (
    <>
      <Toggle login={login} isOn={isLocal || isOnTwitch} isUnknown={!isLocal && !isTouched && followed.status === 'loading'} isPlain={isPlain} onToggle={toggle} />
      <UnfollowDialog login={login} text={ui('unfollowThere')} isOpen={isAsking} onClose={close}>
        <a href={`https://www.twitch.tv/${login}`} target="_blank" rel="noopener noreferrer" onClick={close} className={MAIN_LINK}>{t('clip_open_twitch')}</a>
      </UnfollowDialog>
    </>
  )
}

function TwitchFollow({ login, followed, isPlain }: Props) {
  const isLocal = useIsLocal(login)
  const { data } = useAnswer<{ following: boolean }>('follow.get', JSON.stringify({ channel: login }))
  const [wanted, setWanted] = useState<boolean | null>(null)
  const [isBusy, setIsBusy] = useState(false)
  const [isAsking, setIsAsking] = useState(false)
  const isListed = followed.status === 'ready' && followed.data.some((c) => c.login === login)
  const isOnTwitch = wanted ?? data?.following ?? (isListed && !isLocal)

  // has to start inside the click
  const setFollow = (follow: boolean) => {
    const done = connect.request<{ following: boolean }>('follow.set', { channel: login, follow })
    const before = isOnTwitch
    setIsBusy(true)
    setWanted(follow)
    if (follow) showChannel(login)
    else if (isLocal) toggleFollow(login)
    done.then((r) => { setWanted(r.following); followsChanged() }, (e) => { setWanted(before); toast(connectError(e), 'error') }).finally(() => setIsBusy(false))
  }

  const toggle = () => {
    if (isBusy) return
    if (isOnTwitch) return setIsAsking(true)
    if (isLocal) return toggleFollow(login)
    setFollow(true)
  }

  return (
    <>
      <Toggle login={login} isOn={isOnTwitch || isLocal} isUnknown={!isLocal && wanted === null && !data && followed.status === 'loading'} isPlain={isPlain} isBusy={isBusy} onToggle={toggle} />
      <UnfollowDialog login={login} text={ui('unfollowSub')} isOpen={isAsking} onClose={() => setIsAsking(false)}>
        <Button isMain onClick={() => { setIsAsking(false); setFollow(false) }}>{t('unfollow')}</Button>
      </UnfollowDialog>
    </>
  )
}
