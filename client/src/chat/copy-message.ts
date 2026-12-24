// a button in the person's card that copies the message you clicked
import { plainText } from '../../../public/assets/js/chat/message.js'
import { toast } from '../engine'
import { t, ui } from '../i18n'
import { ICONS } from '../icons'
import type { EngineChat } from './engine-chat'

type Message = { tokens: unknown[] }
type Internals = EngineChat & {
  showCard: (login: string, message: Message | null | undefined, extra?: unknown) => Promise<void>
}

const COPIED_MS = 1500

export function copyMessage(card: HTMLElement, view: EngineChat) {
  const chat = view as Internals
  const { showCard } = chat
  chat.showCard = (login, message, extra) => {
    // the card is drawn before its first await
    const drawn = showCard.call(chat, login, message, extra)
    const hide = card.querySelector('[data-act="block"]')
    // a deleted account has no login, and the card stays on whoever it showed
    if (login && message && hide) hide.before(...copyButton(plainText(message) as string))
    return drawn
  }
}

const svg = (name: 'copy' | 'check') => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`

function copyButton(text: string) {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'btn sm t-copy user-card-copy'
  button.title = ui('copyMessage')
  button.setAttribute('aria-label', ui('copyMessage'))
  button.innerHTML = svg('copy') + svg('check')
  const status = document.createElement('span')
  status.className = 'sr-only'
  status.setAttribute('role', 'status')

  let timer = 0
  const show = (isCopied: boolean) => {
    button.classList.toggle('copied', isCopied)
    status.textContent = isCopied ? ui('messageCopied') : ''
  }
  button.addEventListener('click', () => {
    navigator.clipboard.writeText(text).then(() => {
      show(true)
      clearTimeout(timer)
      timer = window.setTimeout(show, COPIED_MS, false)
    }, () => toast(t('errlog_copy_failed'), 'error'))
  })
  return [button, status]
}
