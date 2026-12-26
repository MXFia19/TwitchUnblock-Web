/** pointing at a mention lights up what that person wrote */
export function lightMentioned(root: HTMLElement, list: HTMLElement) {
  let mention: HTMLElement | null = null

  const paint = () => {
    const user = mention?.dataset.user
    for (const row of list.querySelectorAll<HTMLElement>(':scope > .msg')) row.classList.toggle('is-named', Boolean(user) && row.dataset.user === user)
  }
  const light = (next: HTMLElement | null) => {
    if (next === mention) return
    mention = next
    paint()
  }

  root.addEventListener('pointerover', (e) => {
    if (e.pointerType === 'touch' || !(e.target instanceof Element)) return
    light(e.target.closest<HTMLElement>('.mention[data-user]'))
  })
  root.addEventListener('pointerleave', () => light(null))
  // new messages move the chat under a still pointer
  new MutationObserver(() => {
    if (!mention) return
    if (mention.matches(':hover')) paint()
    else light(null)
  }).observe(list, { childList: true })
}
