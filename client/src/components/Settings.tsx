import { useState } from 'react'
import { LANGS } from '../../../public/assets/js/i18n.js'
import { applyChatPrefs } from '../chat/engine-chat'
import { playerPrefs } from '../engine'
import { lang, t } from '../i18n'

/** Preferencias del motor (store.js) que se pueden cambiar aquí. */
type PrefKey = 'lowLatency' | 'clickPause' | 'bgDataSaver' | 'chatSync' | 'timestamps' | 'hideBots' | 'hideGiftSubs'

/** `label` y `label_sub` son claves de i18n.js. */
type Row = { key: PrefKey; label: string }

const GROUPS: { title: string; rows: Row[] }[] = [
  {
    title: 'video',
    rows: [
      { key: 'lowLatency', label: 'low_latency' },
      { key: 'clickPause', label: 'click_pause' },
      { key: 'bgDataSaver', label: 'bg_saver' },
    ],
  },
  {
    title: 'chat',
    rows: [
      { key: 'chatSync', label: 'chat_sync' },
      { key: 'timestamps', label: 'timestamps' },
      { key: 'hideBots', label: 'hide_bots' },
      { key: 'hideGiftSubs', label: 'hide_gift_subs' },
    ],
  },
]

/** Preferencias dentro del menú de la cuenta. Se guardan y aplican al momento. */
export function Settings() {
  return (
    <>
      {GROUPS.map((g) => (
        <section key={g.title} className="border-b border-line py-1">
          {g.rows.map((r) => <PrefSwitch key={r.key} row={r} />)}
        </section>
      ))}
      <div className="pt-1"><LanguageSelect /></div>
    </>
  )
}

const HAS_HINT: PrefKey[] = ['lowLatency', 'bgDataSaver', 'chatSync']

/** El idioma vale para toda la página, motor incluido: se recarga. */
function LanguageSelect() {
  const { prefs, savePrefs } = playerPrefs()
  return (
    <label className="flex items-center gap-4 px-3 py-2">
      <span className="flex-1 text-sm font-medium">{t('language')}</span>
      <select
        value={prefs.lang ? lang() : ''}
        onChange={(e) => { prefs.lang = e.target.value; savePrefs(); location.reload() }}
        className="cursor-pointer rounded-lg bg-raised px-2 py-1.5 text-sm shadow-field"
      >
        <option value="">{t('lang_auto')}</option>
        {LANGS.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
      </select>
    </label>
  )
}

function PrefSwitch({ row }: { row: Row }) {
  const { prefs, savePrefs } = playerPrefs()
  const [isOn, setIsOn] = useState(Boolean(prefs[row.key]))
  // Sin esto, los apagados reproducen su rebote de regreso al montar.
  const [isTouched, setIsTouched] = useState(false)

  const toggle = () => {
    prefs[row.key] = !isOn
    savePrefs()
    applyChatPrefs()
    setIsOn(!isOn)
    setIsTouched(true)
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isOn}
      onClick={toggle}
      title={HAS_HINT.includes(row.key) ? t(`${row.label}_sub`) : undefined}
      className="flex w-full items-center gap-4 rounded-lg px-3 py-2 text-left hover:bg-raised"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">{t(row.label)}</span>
      </span>
      <span
        data-on={isOn}
        className={`t-toggle ${isTouched ? 'is-init' : ''} block h-5 w-9 shrink-0 rounded-full p-0.5 ${isOn ? 'bg-accent' : 'bg-line-strong'}`}
      >
        <span className="t-toggle-thumb block size-4 rounded-full bg-white shadow-sm" />
      </span>
    </button>
  )
}
