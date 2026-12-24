import { useUnread } from '../feedback'
import { t, ui } from '../i18n'
import { cn } from '../lib/cn'
import { popoverDropdown } from '../lib/surface'
import { retrySession, signIn, signOut, useSession } from '../session'
import { isTv } from '../tv/remote'
import { Avatar } from './Avatar'
import { CountBadge } from './CountBadge'
import { Icon } from './Icon'
import { ProjectLinks } from './ProjectLinks'
import { Settings } from './Settings'

const MENU_ID = 'account-menu'
const TEXT_BUTTON = 'press h-9 whitespace-nowrap rounded-full bg-surface px-4 text-sm font-medium text-fg shadow-field hover:bg-raised'

/** account and settings in one menu. signed out, it only holds the settings */
export function AccountButton() {
  const session = useSession()
  const unread = useUnread()

  if (session.status === 'checking') {
    return <span className="size-9 animate-pulse rounded-full bg-surface" aria-label={t('loading')} />
  }
  const login = session.status === 'in' ? session.login : null
  return (
    <>
      {session.status === 'offline' && (
        <button type="button" onClick={retrySession} title={t('session_unverified')} className={TEXT_BUTTON}>{ui('reconnect')}</button>
      )}
      {session.status !== 'offline' && !login && (
        <button type="button" onClick={() => signIn()} title={ui('signIn')} className={cn(TEXT_BUTTON, 'flex items-center gap-2 pl-3 max-sm:size-9 max-sm:justify-center max-sm:px-0')}>
          <Icon name="door-open" className="size-[18px] text-muted" />
          <span className="max-sm:sr-only">{ui('signIn')}</span>
        </button>
      )}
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

/** native popover: Esc, click outside and focus come for free */
function AccountMenu({ login, avatar }: { login: string | null; avatar: string }) {
  return (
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
        {login && (
          <p className="flex items-center gap-3 border-b border-line px-4 py-3">
            <Avatar src={avatar} name={login} className="size-9 text-sm" />
            <span title={login} className="min-w-0 truncate text-sm font-medium">{login}</span>
          </p>
        )}
        <div className="relative flex min-h-0 flex-1 flex-col">
          <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-2 bg-surface [-webkit-mask-image:linear-gradient(to_bottom,black,transparent)]" />
          <div className="overflow-y-auto overscroll-contain p-2"><Settings /></div>
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-2 bg-surface [-webkit-mask-image:linear-gradient(to_top,black,transparent)]" />
        </div>
        {!isTv && <ProjectLinks className="xl:hidden" listClassName="border-t border-line p-2" />}
        {login && (
          <div className="border-t border-line p-2">
            <button
              type="button"
              popoverTarget={MENU_ID}
              popoverTargetAction="hide"
              onClick={signOut}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-medium hover:bg-raised"
            >
              <Icon name="log-out" className="size-[18px] text-muted" />
              {t('logout')}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
