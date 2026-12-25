import type { EngineChat } from './engine-chat'

type Internals = EngineChat & { replyTo: unknown; setReply: (message: unknown) => void; submit: () => void }

// on a mac, ctrl + click is a right click
const isMac = navigator.platform.startsWith('Mac')
export const SEND_KEY = isMac ? '⌘' : 'Ctrl'

/** ctrl or cmd + click sends the emote alone, and keeps what was being written */
export function sendOnClick(root: HTMLElement, view: EngineChat) {
  const chat = view as Internals
  const input = root.querySelector<HTMLInputElement>('.chat-input')!
  const rules = root.querySelector<HTMLElement>('.chat-rules')!
  // on the picker, to come before the click that adds the emote
  root.querySelector('.emote-picker')!.addEventListener('click', (e) => {
    const { metaKey, ctrlKey, target } = e as MouseEvent
    if (!(isMac ? metaKey : ctrlKey) || !(target instanceof Element) || !rules.hidden) return
    const emote = target.closest<HTMLElement>('[data-emote]')?.dataset.emote
    if (!emote) return
    e.stopPropagation()
    const { value: draft, selectionStart, selectionEnd } = input
    // the reply is for the message being written
    const reply = draft.trim() ? chat.replyTo : null
    if (reply) chat.replyTo = null
    input.value = emote
    chat.submit()
    const restore = () => {
      input.value = draft
      if (reply) chat.setReply(reply)
      input.focus()
      input.setSelectionRange(selectionStart, selectionEnd)
    }
    if (rules.hidden) return restore()
    // the engine sends what is in the field once the rules are accepted
    const onRules = () => {
      if (!rules.hidden) return
      rules.removeEventListener('click', onRules)
      if (!input.value || input.value === emote) restore()
    }
    rules.addEventListener('click', onRules)
  }, true)
}
