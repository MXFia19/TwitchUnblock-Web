/** page side-by-side (08), as motion variants. `custom` is the side it comes from */
export const SLIDE = {
  from: (side: number) => ({ opacity: 0, x: 8 * side, filter: 'blur(3px)' }),
  shown: { opacity: 1, x: 0, filter: 'blur(0px)' },
  to: (side: number) => ({ opacity: 0, x: -8 * side, filter: 'blur(3px)' }),
}
