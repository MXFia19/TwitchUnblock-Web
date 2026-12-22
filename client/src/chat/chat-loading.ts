/** a quiet channel: stop waiting for its first message */
const MAX_WAIT_MS = 4000
const WIDTHS = [72, 54, 88, 40, 66, 80, 48, 92, 60, 74, 44, 84, 56, 70, 90, 50, 64, 78]

/** skeleton reveal (14) until the first message. returns what starts it again */
export function chatLoading(root: HTMLElement) {
  const list = root.querySelector<HTMLElement>('.chat-list')!
  const empty = root.querySelector<HTMLElement>('.chat-empty')!
  const skeleton = document.createElement('div')
  skeleton.className = 'chat-skel'
  skeleton.setAttribute('aria-hidden', 'true')
  skeleton.append(...WIDTHS.map((width) => {
    const line = document.createElement('span')
    line.style.width = `${width}%`
    return line
  }))
  list.after(skeleton)

  let timer = 0
  const reveal = () => {
    clearTimeout(timer)
    root.classList.remove('is-loading')
  }
  const watch = new MutationObserver(() => { if (list.childElementCount || !empty.hidden) reveal() })
  watch.observe(list, { childList: true })
  watch.observe(empty, { attributes: true, attributeFilter: ['hidden'] })
  return () => {
    clearTimeout(timer)
    root.classList.add('is-loading')
    timer = window.setTimeout(reveal, MAX_WAIT_MS)
  }
}
