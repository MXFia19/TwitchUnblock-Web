import { t, ui } from '../i18n'
import { popoverDropdown } from '../lib/surface'
import { retrySession, signIn, signOut, useSession } from '../session'
import { Avatar } from './Avatar'

const MENU_ID = 'account-menu'

/** Cuenta de Twitch en la barra superior. El menú usa el popover nativo del
 *  navegador (Esc, clic fuera y foco ya vienen resueltos) con la transición
 *  menu-dropdown de transitions.dev, que crece desde la esquina del botón. */
export function AccountButton() {
  const session = useSession()

  if (session.status === 'checking') {
    return <span className="size-9 animate-pulse rounded-full bg-surface" aria-label={t('loading')} />
  }
  if (session.status === 'offline') {
    return (
      <button
        type="button"
        onClick={retrySession}
        title={t('session_unverified')}
        className="press h-9 whitespace-nowrap rounded-lg bg-surface px-3 text-sm font-medium text-fg hover:bg-raised"
      >
        {ui('reconnect')}
      </button>
    )
  }
  if (session.status === 'out' || !session.login) {
    return (
      <button
        type="button"
        onClick={() => signIn()}
        className="press h-9 whitespace-nowrap rounded-lg bg-surface px-3 text-sm font-medium text-fg hover:bg-raised"
      >
        {ui('signIn')}
      </button>
    )
  }
  return (
    <>
      <button
        type="button"
        popoverTarget={MENU_ID}
        aria-label={`${t('account')}: ${session.login}`}
        className="press grid size-10 cursor-pointer place-items-center rounded-full"
      >
        <Avatar src={session.avatar ?? ''} name={session.login} className="size-8 text-sm" />
      </button>
      <div
        id={MENU_ID}
        ref={popoverDropdown}
        popover="auto"
        data-origin="top-right"
        className="t-dropdown inset-auto right-[max(1rem,env(safe-area-inset-right))] top-16 m-0 w-60 rounded-xl border border-line bg-surface p-1.5 text-fg shadow-float"
      >
        <p className="truncate px-2.5 py-2 text-sm text-muted">
          {t('account')}: <span title={session.login} className="font-medium text-fg">{session.login}</span>
        </p>
        <button
          type="button"
          popoverTarget={MENU_ID}
          popoverTargetAction="hide"
          onClick={signOut}
          className="w-full cursor-pointer rounded-lg px-2.5 py-2 text-left text-sm hover:bg-raised"
        >
          {t('logout')}
        </button>
      </div>
    </>
  )
}
