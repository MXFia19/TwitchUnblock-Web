import { lang, t, ui } from '../i18n'
import { isTv } from '../tv/remote'
import { closeWhatsNew, useWhatsNew, type Entry } from '../whats-new'
import { Dialog } from './Dialog'
import { Button } from './DownloadSetup'
import { Spinner } from './Spinner'

/** what changed since the last visit, or in every version */
export function WhatsNewDialog() {
  const { isOpen, isAll, entries, hasFailed } = useWhatsNew()
  return (
    <Dialog isDrawer isOpen={isOpen} onClose={closeWhatsNew} title={t(isAll ? 'changelog' : 'whats_new')}>
      {hasFailed && <p role="alert" className="mt-3 text-pretty rounded-lg bg-live/15 px-3 py-2 text-sm">{ui('loadFailed')}</p>}
      {!entries && !hasFailed && <div role="status" aria-label={t('loading')} className="grid h-40 place-items-center"><Spinner /></div>}
      {entries && <Days key={String(isAll)} entries={entries} />}
      {!isAll && <Button isMain onClick={closeWhatsNew}>{t('got_it')}</Button>}
    </Dialog>
  )
}

function Days({ entries }: { entries: Entry[] }) {
  return (
    <div className="relative -mx-5 overflow-hidden">
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-4 bg-panel [-webkit-mask-image:linear-gradient(to_bottom,black,transparent)]" />
      <div className="grid max-h-[min(60dvh,520px)] gap-6 overflow-y-auto overscroll-contain px-5 pb-5 pt-4">
        {byDay(entries).map((day) => (
          <section key={day.version}>
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="text-sm font-medium">{dateOf(day.version)}</h3>
              <span className="text-xs tabular-nums text-subtle">{day.version}</span>
            </div>
            <ul className="mt-2 grid list-disc gap-2 ps-4 text-sm text-muted marker:text-subtle">
              {/* the remote scrolls by going from one to the next */}
              {day.items.map((item) => <li key={item} tabIndex={isTv ? 0 : undefined} className="text-pretty wrap-anywhere">{item}</li>)}
            </ul>
          </section>
        ))}
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-4 bg-panel [-webkit-mask-image:linear-gradient(to_top,black,transparent)]" />
    </div>
  )
}

const dayOf = (version: string) => version.slice(0, 10)

/** several versions can come out the same day: together, under the newest */
function byDay(entries: Entry[]) {
  const days: { version: string; items: string[] }[] = []
  for (const { version, items } of entries) {
    const texts = items[lang()] ?? items.en
    const last = days.at(-1)
    if (last && dayOf(last.version) === dayOf(version)) last.items.push(...texts)
    else days.push({ version, items: [...texts] })
  }
  return days
}

const dateOf = (version: string) =>
  new Date(`${dayOf(version).replaceAll('.', '-')}T00:00Z`).toLocaleDateString(lang(), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
