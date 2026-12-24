/** a row that scrolls sideways. it fades at the end that hides something, and the mouse wheel moves it */
export function sideScroll(row: HTMLElement) {
  row.classList.add('side-scroll')
  const room = () => row.scrollWidth - row.clientWidth
  const sync = () => {
    // negative from right to left
    const x = Math.abs(row.scrollLeft)
    row.toggleAttribute('data-more-start', x > 1)
    row.toggleAttribute('data-more-end', x < room() - 1)
  }
  row.addEventListener('scroll', sync, { passive: true })
  row.addEventListener('wheel', (e) => {
    if (room() < 1 || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return
    e.preventDefault()
    row.scrollLeft += getComputedStyle(row).direction === 'rtl' ? -e.deltaY : e.deltaY
  }, { passive: false })
  new ResizeObserver(sync).observe(row)
}
