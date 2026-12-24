import { t, ui } from '../i18n'
import { closeHidden, showCategory, showChannel, showWord, useHasHidden, useHiddenCategories, useHiddenChannels, useHiddenOpen, useHiddenWords } from '../lists'
import { PATHS } from '../router'
import { Dialog } from './Dialog'
import { EmptyState } from './EmptyState'

/** what was hidden, to bring it back */
export function HiddenDialog() {
  const channels = useHiddenChannels()
  const categories = useHiddenCategories()
  return (
    <Dialog isDrawer isOpen={useHiddenOpen()} onClose={closeHidden} title={t('hidden_title')}>
      {useHasHidden() ? (
        <>
          <p className="mt-1 text-pretty text-sm text-muted">{ui('hiddenSub')}</p>
          <Group title={t('hidden_channels_n', { n: channels.length })} rows={channels.map((c) => ({ id: c.login, name: c.name }))} onShow={showChannel} />
          <Group title={t('hidden_categories_n', { n: categories.length })} rows={categories} onShow={showCategory} />
          <Words of="hiddenTags" title="hiddenTagsN" />
          <Words of="blockedUsers" title="hiddenPeopleN" />
          <Words of="hiddenEmotes" title="hiddenEmotesN" />
          <Words of="mutedWords" title="mutedWordsN" />
        </>
      ) : (
        <div onClick={closeHidden}>
          <EmptyState icon="eye-off" title={ui('nothingHidden')} link={{ href: PATHS.explore, label: ui('exploreCategories') }} />
        </div>
      )}
    </Dialog>
  )
}

type WordsProps = { of: Parameters<typeof useHiddenWords>[0]; title: 'hiddenTagsN' | 'hiddenPeopleN' | 'hiddenEmotesN' | 'mutedWordsN' }

function Words({ of, title }: WordsProps) {
  const words = useHiddenWords(of)
  return <Group title={ui(title, { n: String(words.length) })} rows={words.map((w) => ({ id: w, name: w }))} onShow={(w) => showWord(of, w)} />
}

type GroupProps = { title: string; rows: { id: string; name: string }[]; onShow: (id: string) => void }

function Group({ title, rows, onShow }: GroupProps) {
  if (!rows.length) return null
  return (
    <section aria-label={title} className="mt-5">
      <h3 className="text-sm font-medium tabular-nums">{title}</h3>
      <div className="relative mt-2 overflow-hidden rounded-xl bg-surface shadow-field">
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-4 bg-surface [-webkit-mask-image:linear-gradient(to_bottom,black,transparent)]" />
        <ul className="max-h-64 overflow-y-auto overscroll-contain p-1.5">
          {rows.map(({ id, name }) => (
            <li key={id} className="flex items-center gap-3 py-1 pl-2.5 pr-1 text-sm">
              <span title={name} className="min-w-0 flex-1 truncate">{name}</span>
              <button type="button" onClick={() => onShow(id)} aria-label={`${t('unhide')}: ${name}`} className="press h-8 shrink-0 rounded-lg px-2.5 text-muted hover:bg-raised hover:text-fg">{t('unhide')}</button>
            </li>
          ))}
        </ul>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-4 bg-surface [-webkit-mask-image:linear-gradient(to_top,black,transparent)]" />
      </div>
    </section>
  )
}
