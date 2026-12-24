/** a duration from the css, in ms. the build turns 300ms into .3s */
export function cssMs(name: string, fallback = 250) {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return (parseFloat(value) || 0) * (value.endsWith('ms') ? 1 : 1000) || fallback
}
