import { useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react'
import { mentionVolume, previewMention } from '../chat/mention-sound'
import { removeOwnSound, setOwnSound, useOwnSound, type SoundError } from '../chat/own-sound'
import { playerPrefs, subscribePrefs } from '../engine'
import { ui } from '../i18n'
import { cn } from '../lib/cn'
import { Icon } from './Icon'
import './mention-menu.css'
import { SubMenu } from './SubMenu'

const ROW = 'flex w-full items-center gap-3 rounded-lg px-3'
const SMALL_BUTTON = 'press grid size-8 shrink-0 place-items-center rounded-full text-muted hover:bg-raised hover:text-fg'

/** children: the switch that turns it on */
export function MentionMenu({ children }: { children: ReactNode }) {
  const isOn = useSyncExternalStore(subscribePrefs, () => playerPrefs().prefs.mentionSound === true)
  return (
    <SubMenu id="mention-menu" icon="at" label={ui('mentions')} value={null} fullHeight={194} className="w-80 max-w-[calc(100vw-2rem)]">
      {children}
      <div inert={!isOn} className={cn('transition-opacity duration-150 ease-out', !isOn && 'opacity-40')}>
        <Volume />
        <Sound />
      </div>
    </SubMenu>
  )
}

function Volume() {
  const volume = useSyncExternalStore(subscribePrefs, mentionVolume)
  const change = (next: number) => {
    const { prefs, savePrefs } = playerPrefs()
    prefs.mentionVolume = next
    savePrefs()
  }
  return (
    <label className={cn(ROW, 'h-10 text-sm font-medium')}>
      <Icon name="audio-lines" className="size-[18px] shrink-0 text-muted" />
      {ui('volume')}
      <input
        type="range"
        min={0}
        max={1}
        step={0.05}
        value={volume}
        onChange={(e) => change(Number(e.target.value))}
        onPointerUp={previewMention}
        onKeyUp={(e) => { if (e.key.startsWith('Arrow')) previewMention() }}
        aria-valuetext={`${Math.round(volume * 100)} %`}
        className="mention-volume min-w-0 flex-1"
        style={{ '--at': volume } as CSSProperties}
      />
    </label>
  )
}

function Sound() {
  const name = useOwnSound()
  const input = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<SoundError | null>(null)

  const pick = async (file: File) => {
    const problem = await setOwnSound(file)
    setError(problem)
    if (!problem) previewMention()
  }
  const remove = () => {
    removeOwnSound()
    setError(null)
    previewMention()
  }

  return (
    <>
      <div className={cn(ROW, 'h-10 pr-1.5')}>
        <button type="button" onClick={previewMention} title={ui('playSound')} aria-label={ui('playSound')} className={cn(SMALL_BUTTON, '-mx-[7px]')}>
          <Icon name="play-fill" className="size-4" />
        </button>
        <span title={name || undefined} className="min-w-0 flex-1 truncate text-sm font-medium">{name || 'Kalimba'}</span>
        {name && <button type="button" onClick={remove} title={ui('removeSound')} aria-label={ui('removeSound')} className={SMALL_BUTTON}><Icon name="x" className="size-4" /></button>}
      </div>
      <button type="button" onClick={() => input.current?.click()} className={cn(ROW, 'min-h-14 py-2 text-left hover:bg-raised')}>
        <Icon name="upload" className="size-[18px] shrink-0 text-muted" />
        <span className="min-w-0">
          <span className="block text-sm font-medium">{ui('ownSound')}</span>
          <span role={error ? 'alert' : undefined} className={cn('block text-xs', error ? 'text-live-hi' : 'text-muted')}>{ui(error ?? 'ownSoundSub')}</span>
        </span>
      </button>
      <input
        ref={input}
        type="file"
        accept="audio/*"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) void pick(file)
          // emptied, so the same file can be picked again
          e.target.value = ''
        }}
      />
    </>
  )
}
