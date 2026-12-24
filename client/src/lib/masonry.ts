/** same measures as Twitch's channel panels */
const WIDTH = 320
const GAP = 20

/** places each child in the shortest column, centered, like Twitch. use it as a ref */
export function masonry(list: HTMLElement | null) {
  if (!list) return
  const items = [...list.children].filter((el): el is HTMLElement => el instanceof HTMLElement)
  const layout = () => {
    const room = list.clientWidth
    const width = Math.min(WIDTH, room)
    const count = Math.max(1, Math.min(items.length, Math.floor((room + GAP) / (width + GAP))))
    const start = Math.round((room - count * width - (count - 1) * GAP) / 2)
    const heights = Array<number>(count).fill(0)
    for (const el of items) {
      const column = heights.indexOf(Math.min(...heights))
      el.style.width = `${width}px`
      el.style.left = `${start + column * (width + GAP)}px`
      el.style.top = `${heights[column]}px`
      heights[column] += el.offsetHeight + GAP
    }
    list.style.height = `${Math.max(0, Math.max(...heights) - GAP)}px`
  }
  // images change the height of a panel as they load. on the next frame, or the browser logs a loop error
  let frame = 0
  const observer = new ResizeObserver(() => {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(layout)
  })
  for (const el of [list, ...items]) observer.observe(el)
  layout()
  return () => {
    cancelAnimationFrame(frame)
    observer.disconnect()
  }
}
