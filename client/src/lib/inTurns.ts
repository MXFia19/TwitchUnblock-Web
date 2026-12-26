/** one from each list in turn, then what is left of the longest */
export const inTurns = <A, B>(a: A[], b: B[]) =>
  Array.from({ length: Math.max(a.length, b.length) }, (_, i): (A | B | undefined)[] => [a[i], b[i]]).flat().filter((x): x is A | B => x !== undefined)
