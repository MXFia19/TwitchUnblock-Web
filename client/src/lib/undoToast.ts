import { toast } from '../engine'
import { t } from '../i18n'

/** under 6 s: the engine brings longer notices back later, without the button */
const SHOWN_MS = 5500

/** a notice with a button that takes the change back */
export function undoToast(text: string, undo: () => void) {
  toast(text, 'info', SHOWN_MS)
  const el = document.getElementById('toast')
  const button = document.createElement('button')
  button.type = 'button'
  button.textContent = t('undo')
  button.className = 'pointer-events-auto relative ml-4 cursor-pointer text-accent-hi before:absolute before:-inset-3 hover:text-fg'
  button.onclick = () => { el?.classList.remove('show'); undo() }
  el?.append(button)
}
