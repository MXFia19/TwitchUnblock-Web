import { useRef, useState } from 'react'
import { closeBackup, exportBackup, importBackup, useBackupOpen, type Added } from '../backup'
import { t, ui } from '../i18n'
import { cn } from '../lib/cn'
import { Dialog } from './Dialog'
import { Button } from './DownloadSetup'
import { MoveData } from './MoveData'

type Note = 'exported' | 'unreadable' | Added

/** written on each render: the file can bring another language */
function noteText(note: Note) {
  if (note === 'exported') return t('export_done')
  if (note === 'unreadable') return t('import_bad')
  return ui('backupImported', { n: String(note.channels), v: String(note.videos) })
}

/** saves everything to a file, or brings it from one */
export function BackupDialog() {
  const input = useRef<HTMLInputElement>(null)
  const [note, setNote] = useState<Note | null>(null)

  const isOpen = useBackupOpen()
  const [wasOpen, setWasOpen] = useState(isOpen)
  // on the way in: on the way out it would shrink while it leaves
  if (isOpen !== wasOpen) {
    setWasOpen(isOpen)
    if (isOpen) setNote(null)
  }

  const save = () => {
    exportBackup()
    setNote('exported')
  }
  const load = async (file: File) => setNote((await importBackup(file)) ?? 'unreadable')

  return (
    <Dialog isDrawer isOpen={isOpen} onClose={closeBackup} title={t('backup')}>
      <p className="mt-1 text-pretty text-sm text-muted">{ui('backupSub')}</p>
      <div className="mt-5 grid grid-cols-2 gap-2">
        <Button onClick={() => input.current?.click()}>{t('import_data')}</Button>
        <Button isMain onClick={save}>{t('export_data')}</Button>
      </div>
      <input
        ref={input}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) void load(file)
          // the same file can be picked again
          e.target.value = ''
        }}
      />
      {note && <p role={note === 'unreadable' ? 'alert' : 'status'} className={cn('mt-3 text-pretty rounded-lg px-3 py-2 text-sm tabular-nums', note === 'unreadable' ? 'bg-live/15' : 'bg-surface')}>{noteText(note)}</p>}
      <p className="mt-3 text-pretty text-sm text-muted">{ui('backupReplaces')}</p>
      <MoveData />
    </Dialog>
  )
}
