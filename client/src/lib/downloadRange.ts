// the part of a video to download, in seconds

export type Range = { start: number; end: number }
export type RawChapter = { title: string; start: number }
export type Chapter = Range & { title: string }

const MIN_S = 10

/** inside the video, and never too short. `end` may be Infinity */
export function clampRange({ start, end }: Range, duration: number): Range {
  const last = Math.max(MIN_S, Math.min(end, duration))
  return { start: Math.max(0, Math.min(start, last - MIN_S)), end: last }
}

/** moving one end pushes the other */
export function moveStart(range: Range, to: number, duration: number): Range {
  const start = Math.max(0, Math.min(to, duration - MIN_S))
  return { start, end: Math.max(range.end, start + MIN_S) }
}
export function moveEnd(range: Range, to: number, duration: number): Range {
  const end = Math.max(MIN_S, Math.min(to, duration))
  return { start: Math.min(range.start, end - MIN_S), end }
}

/** each one lasts until the next */
export function toChapters(raw: RawChapter[], duration: number): Chapter[] {
  const list = raw.filter((c) => c.start < duration - MIN_S)
  return list.map((c, i) => ({ title: c.title, start: Math.floor(c.start), end: Math.floor(list[i + 1]?.start ?? duration) }))
}

export const isInside = (c: Range, range: Range) => c.start >= range.start - 1 && c.end <= range.end + 1

/** the first pick keeps only that chapter. then others extend the range, one at the edge leaves
 *  it, and one in the middle stays alone */
export function pickChapter(chapters: Chapter[], i: number, range: Range, isFirstPick: boolean): Range {
  const picked = chapters[i]
  if (!picked) return range
  const only = { start: picked.start, end: picked.end }
  const inside = chapters.map((c) => isInside(c, range))
  const first = inside.indexOf(true)
  const last = inside.lastIndexOf(true)
  if (isFirstPick || first < 0) return only
  if (!inside[i]) return { start: Math.min(range.start, picked.start), end: Math.max(range.end, picked.end) }
  if (first === last) return range
  if (i === first) return { ...range, start: chapters[i + 1]!.start }
  if (i === last) return { ...range, end: chapters[i - 1]!.end }
  return only
}

/** 1:02:03, 2:03 or plain seconds */
export function parseClock(text: string): number | null {
  const parts = text.trim().split(':')
  if (parts.length > 3 || !parts.every((p) => /^\d+$/.test(p))) return null
  return parts.reduce((sum, p) => sum * 60 + Number(p), 0)
}
