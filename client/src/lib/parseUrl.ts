/** URL.canParse needs Chrome 120, and the site works from 114 */
export function parseUrl(text: string) {
  try { return new URL(text) } catch { return null }
}
