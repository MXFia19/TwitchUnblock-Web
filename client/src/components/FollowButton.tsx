import { useState, useSyncExternalStore } from 'react'
import { connect, connectError, followsChanged, useAnswer, useFollowingLogin } from '../connect'
import { followedLogins, subscribeFollows, toast, toggleFollow, type Channel } from '../engine'
import { t, ui } from '../i18n'
import { cn } from '../lib/cn'
import type { Async } from '../lib/useAsync'
import { showChannel } from '../lists'
import { Dialog } from './Dialog'
import { Button } from './DownloadSetup'
import { ACTION } from './WatchParts'

type Props = {
  login: string
  followed: Async<Channel[]>
  /** beside another violet button */
  isPlain?: boolean
}

/** follows on Twitch with the extension, and on this device without it */
export function FollowButton(props: Props) {
  const me = useFollowingLogin()
  if (me === props.login) return null
  return me ? <TwitchFollow {...props} /> : <DeviceFollow {...props} />
}

type ToggleProps = { isOn: boolean; isPlain?: boolean; isBusy?: boolean; onToggle: () => void }

const Toggle = ({ isOn, isPlain, isBusy, onToggle }: ToggleProps) => (
  <button type="button" aria-pressed={isOn} aria-disabled={isBusy} onClick={onToggle} className={cn(ACTION, !isOn && !isPlain && 'bg-accent text-accent-fg shadow-depth hover:bg-accent-hover')}>
    {isOn ? t('following') : t('follow')}
  </button>
)

const useIsLocal = (login: string) => useSyncExternalStore(subscribeFollows, followedLogins).includes(login)

/** channels followed on Twitch get no button: only the extension can leave them */
function DeviceFollow({ login, followed, isPlain }: Props) {
  const isLocal = useIsLocal(login)
  // just unfollowed: the list takes a moment to catch up
  const [isTouched, setIsTouched] = useState(false)
  const isOnTwitch = !isLocal && !isTouched && followed.status === 'ready' && followed.data.some((c) => c.login === login)
  if (isOnTwitch) return null
  return <Toggle isOn={isLocal} isPlain={isPlain} onToggle={() => { setIsTouched(true); showChannel(login); toggleFollow(login) }} />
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
      <Toggle isOn={isOnTwitch || isLocal} isPlain={isPlain} isBusy={isBusy} onToggle={toggle} />
      <Dialog isOpen={isAsking} onClose={() => setIsAsking(false)} title={t('unfollow_title', { c: login })}>
        <p className="mt-1 text-pretty text-sm text-muted">{ui('unfollowSub')}</p>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <Button onClick={() => setIsAsking(false)}>{t('cancel')}</Button>
          <Button isMain onClick={() => { setIsAsking(false); setFollow(false) }}>{t('unfollow')}</Button>
        </div>
      </Dialog>
    </>
  )
}
