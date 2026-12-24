import type { Video } from '../engine'

const SAME_STREAM_MS = 15 * 60_000

/** past streams without a video. older ones wait while more pages are left */
export function unlistedVideos(streams: Video[], listed: Video[], hasMore: boolean, liveSince: number): Video[] {
  const oldest = hasMore && listed.length ? Math.min(...listed.map((v) => v.date)) : -Infinity
  const isNear = (a: number, b: number) => Math.abs(a - b) < SAME_STREAM_MS
  return streams.filter((s) => {
    // a video's thumbnail url has its stream id
    const stream = `_${s.id.split('-')[0]}_`
    if (listed.some((v) => v.thumb.includes(stream) || isNear(v.date, s.date))) return false
    return !isNear(liveSince, s.date) && s.date >= oldest - SAME_STREAM_MS
  })
}
