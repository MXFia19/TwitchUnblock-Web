import { useState, useSyncExternalStore, type ReactNode } from 'react'
import { connect, connectError, followsChanged, useAnswer, useFollowingLogin } from '../connect'
import { followedLogins, subscribeFollows, toast, toggleFollow, type Channel } from '../engine'
import { t, ui } from '../i18n'
import { cn } from '../lib/cn'
import type { Async } from '../lib/useAsync'
import { useWidthOf } from '../lib/useWidthOf'
import { showChannel } from '../lists'
import { Dialog } from './Dialog'
import { Button, MAIN_LINK } from './DownloadSetup'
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

type ToggleProps = { isOn: boolean; /** the list is still loading */ isUnknown?: boolean; isPlain?: boolean; isBusy?: boolean; onToggle: () => void }

/** text morph (33): the letters both words share stay, and the rest fades in place */
function Toggle({ isOn, isUnknown, isPlain, isBusy, onToggle }: ToggleProps) {
  const words = [t('follow'), t('following')]
  const shared = sharedStart(words[0], words[1])
  return (
    <span aria-hidden={isUnknown} className="t-soft inline-flex shrink-0">
      <button
        ref={useWidthOf(isOn)}
        type="button"
        aria-pressed={isOn}
        aria-disabled={isBusy}
        aria-label={words[Number(isOn)]}
        onClick={onToggle}
        className={cn(ACTION, 'overflow-clip', !isOn && !isPlain && 'bg-accent text-accent-fg shadow-depth hover:bg-accent-hover')}
      >
        {words[0].slice(0, shared)}
        <span className="relative">
          {words.map((word, i) => (
            <span key={i} aria-hidden={i !== Number(isOn)} className={cn('t-soft inline-block whitespace-pre', i !== Number(isOn) && 'absolute start-0 top-0')}>{word.slice(shared)}</span>
          ))}
        </span>
      </button>
    </span>
  )
}

/** arabic letters are joined: there the whole word changes */
function sharedStart(a: string, b: string) {
  if (/\p{Script=Arabic}/u.test(a)) return 0
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  return i
}

function UnfollowDialog({ login, text, children, isOpen, onClose }: { login: string; text: string; /** the button that does it */ children: ReactNode; isOpen: boolean; onClose: () => void }) {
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

/** without the extension, a channel followed on Twitch is left there */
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
      <Toggle isOn={isLocal || isOnTwitch} isUnknown={!isLocal && !isTouched && followed.status === 'loading'} isPlain={isPlain} onToggle={toggle} />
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
      <Toggle isOn={isOnTwitch || isLocal} isUnknown={!isLocal && wanted === null && !data && followed.status === 'loading'} isPlain={isPlain} isBusy={isBusy} onToggle={toggle} />
      <UnfollowDialog login={login} text={ui('unfollowSub')} isOpen={isAsking} onClose={() => setIsAsking(false)}>
        <Button isMain onClick={() => { setIsAsking(false); setFollow(false) }}>{t('unfollow')}</Button>
      </UnfollowDialog>
    </>
  )
}
