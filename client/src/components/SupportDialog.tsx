import { t, ui } from '../i18n'
import { cn } from '../lib/cn'
import { LINKS } from '../project-links'
import { socialIcon } from '../socialIcons'
import { closeSupport, REPO_URL, useSupport, type Contributor } from '../support'
import { Dialog } from './Dialog'
import { WelcomeArt } from './WelcomeArt'

const KOFI_URL = LINKS.find(({ id }) => id === 'kofi')!.url

export function SupportDialog() {
  const { isOpen, contributors } = useSupport()
  return (
    <Dialog isOpen={isOpen} onClose={closeSupport} title={ui('supportTitle')} art={<WelcomeArt className="h-40" />}>
      <p className="text-pretty text-sm text-muted">{ui('supportText')}</p>
      {contributors.length > 0 && <Contributors people={contributors} />}
      <div className="mt-6 flex flex-wrap gap-2">
        <Link url={KOFI_URL} label={t('kofi_support')} isMain />
        <Link url={REPO_URL} label={ui('starUs')} />
      </div>
    </Dialog>
  )
}

const Contributors = ({ people }: { people: Contributor[] }) => (
  <section aria-labelledby="contributors">
    <h3 id="contributors" className="mt-5 text-sm font-medium">{ui('contributors')}</h3>
    <ul className="t-avatars mt-3 flex flex-wrap gap-2">
      {people.map(({ id, login }) => (
        <li key={id}>
          <a href={`https://github.com/${login}`} target="_blank" rel="noopener" title={login} aria-label={login} className="block rounded-full">
            <img src={`https://avatars.githubusercontent.com/u/${id}?v=4&s=96`} alt="" width="44" height="44" className="size-11 rounded-full bg-surface object-cover outline -outline-offset-1 outline-fg/10" />
          </a>
        </li>
      ))}
    </ul>
  </section>
)

const Link = ({ url, label, isMain }: { url: string; label: string; isMain?: boolean }) => (
  <a
    href={url}
    target="_blank"
    rel="noopener"
    className={cn(
      'press inline-flex h-10 grow items-center justify-center gap-2 rounded-full px-4 text-sm font-medium',
      isMain ? 'bg-accent text-accent-fg shadow-depth hover:bg-accent-hover' : 'bg-surface shadow-field hover:bg-raised',
    )}
  >
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4" dangerouslySetInnerHTML={{ __html: socialIcon(url)! }} />
    {label}
  </a>
)
