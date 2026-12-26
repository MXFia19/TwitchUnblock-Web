import { AnimatePresence, motion, MotionConfig } from 'motion/react'
import { useState } from 'react'
import { useUnread } from '../feedback'
import { t, ui } from '../i18n'
import { disconnectKick, useKickSession } from '../kick-session'
import { popoverDropdown } from '../lib/surface'
import { retrySession, signOut, useSession } from '../session'
import { usePickedSites } from '../site'
import { isTv } from '../tv/remote'
import { Avatar } from './Avatar'
import { CountBadge } from './CountBadge'
import { Fold } from './Fold'
import { Icon } from './Icon'
import { LogOutDialog, type Account } from './LogOutDialog'
import { MenuScroll } from './MenuScroll'
import { OtherAccounts } from './OtherAccounts'
import { ProjectLinks } from './ProjectLinks'
import { Settings } from './Settings'
import { SignInButton } from './SignInButton'
import { SiteBadge } from './SiteMark'

const MENU_ID = 'account-menu'
const TEXT_BUTTON = 'press h-9 whitespace-nowrap rounded-full bg-surface px-4 text-sm font-medium text-fg shadow-field hover:bg-raised'

export function AccountButton() {
  const session = useSession()
  const unread = useUnread()
  const kick = useKickSession()
  // the other account connects from the menu
  const isInKick = kick !== null && !isTv

  if (session.status === 'checking') {
    return <span className="size-9 animate-pulse rounded-full bg-surface" aria-label={t('loading')} />
  }
  const login = session.status === 'in' ? session.login : null
  return (
    <>
      {session.status === 'offline' && (
        <button type="button" onClick={retrySession} title={t('session_unverified')} className={TEXT_BUTTON}>{ui('reconnect')}</button>
      )}
      <MotionConfig reducedMotion="user" transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}>
        <AnimatePresence initial={false}>
          {session.status !== 'offline' && !login && !isInKick && <SlidingButton key="sign-in" />}
        </AnimatePresence>
      </MotionConfig>
      <button
        type="button"
        popoverTarget={MENU_ID}
        aria-label={[login ? `${t('account')}: ${login}` : t('settings'), unread > 0 && t('fb_unread', { n: unread })].filter(Boolean).join(', ')}
        className="press relative grid size-10 place-items-center rounded-full text-muted hover:text-fg"
      >
        {login ? <Avatar src={session.avatar ?? ''} name={login} className="size-8 text-sm" /> : <Icon name="settings" />}
        <CountBadge count={unread} />
      </button>
      <AccountMenu login={login} avatar={session.avatar ?? ''} />
    </>
  )
}

function SlidingButton() {
  // clipped only while it moves: it opens a menu
  const [isMoving, setMoving] = useState(false)
  return (
    <motion.div
      className={isMoving ? 'overflow-hidden rounded-full' : undefined}
      initial={{ width: 0, opacity: 0 }}
      animate={{ width: 'auto', opacity: 1 }}
      exit={{ width: 0, opacity: 0 }}
      onAnimationStart={() => setMoving(true)}
      onAnimationComplete={() => setMoving(false)}
    >
      <SignInButton />
    </motion.div>
  )
}

function AccountMenu({ login, avatar }: { login: string | null; avatar: string }) {
  const kick = useKickSession()
  const shown = usePickedSites()
  const [isAsking, setIsAsking] = useState(false)
  // kept while it closes, when they are already gone
  const [accounts, setAccounts] = useState<{ twitch: Account; kick: Account } | null>(null)
  const logOut = () => {
    if (!login) return disconnectKick()
    if (!kick) return signOut()
    setAccounts({ twitch: { name: login, avatar }, kick })
    setIsAsking(true)
  }
  return (
    <>
      <div
        id={MENU_ID}
        ref={popoverDropdown}
        popover="auto"
        role="dialog"
        aria-label={t('settings')}
        data-origin="top-right"
        className="t-dropdown inset-auto right-[max(1rem,env(safe-area-inset-right))] top-16 m-0 w-88 max-w-[calc(100vw-2rem)] rounded-2xl overflow-visible border border-line bg-surface p-0 text-fg shadow-float"
      >
        <div className="flex max-h-[calc(100dvh-5rem)] flex-col overflow-hidden rounded-[inherit]">
          <Fold isOpen={login !== null && shown !== 'kick'}>
            {login && (
              <p className="flex items-center gap-3 border-b border-line px-4 py-3">
                <span className="relative shrink-0">
                  <Avatar src={avatar} name={login} className="size-9 text-sm" />
                  {kick && <SiteBadge isAccount login={login} className="ring-surface" />}
                </span>
                <span title={login} className="min-w-0 truncate text-sm font-medium">{login}</span>
              </p>
            )}
          </Fold>
          <OtherAccounts menuId={MENU_ID} />
          <MenuScroll><Settings /></MenuScroll>
          {!isTv && <ProjectLinks className="xl:hidden" listClassName="border-t border-line p-2" />}
          {(login || kick) && (
            <div className="border-t border-line p-2">
              <button
                type="button"
                popoverTarget={MENU_ID}
                popoverTargetAction="hide"
                onClick={logOut}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-medium hover:bg-raised"
              >
                <Icon name="log-out" className="size-[18px] text-muted" />
                {t('logout')}
              </button>
            </div>
          )}
        </div>
      </div>
      {accounts && <LogOutDialog isOpen={isAsking} onClose={() => setIsAsking(false)} {...accounts} />}
    </>
  )
}
