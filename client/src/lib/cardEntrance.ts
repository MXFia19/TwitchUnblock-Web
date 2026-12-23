/** cards out of view wait hidden and come in the first time they are seen (transitions.css).
    use it as a ref on the list */
export function cardEntrance(list: HTMLElement | null) {
  if (!list) return
  const seen = new WeakSet<Element>()
  const view = new IntersectionObserver((entries) => {
    // a late callback can bring the same card twice: in view goes last, so it wins
    entries.sort((a, b) => Number(a.isIntersecting) - Number(b.isIntersecting))
    for (const { target, isIntersecting } of entries) {
      target.toggleAttribute('data-waiting', !isIntersecting)
      if (isIntersecting) view.unobserve(target)
    }
  })
  const watch = (card: Element) => { seen.add(card); view.observe(card) }
  // the first page is not hidden here: what is in view already plays the skeleton reveal
  for (const card of list.children) watch(card)
  const added = new MutationObserver((records) => {
    for (const card of records.flatMap((r) => [...r.addedNodes])) {
      // a card that only changed place counts as added too
      if (!(card instanceof Element) || seen.has(card)) continue
      card.toggleAttribute('data-waiting', true)
      watch(card)
    }
  })
  added.observe(list, { childList: true })
  return () => { view.disconnect(); added.disconnect() }
}
