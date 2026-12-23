// lists changed on two devices. `base` is what the server had at the last exchange: something it had
// and one side lacks was taken out there, so it stays out. null: first time, nothing is lost

export function mergePins(mine: string[], theirs: string[], base: string[] | null, max: number) {
  const was = new Set(base)
  const [here, there] = [new Set(mine), new Set(theirs)]
  return [...theirs.filter((l) => here.has(l) || !was.has(l)), ...mine.filter((l) => !there.has(l) && !was.has(l))].slice(0, max)
}

/** when each one was hidden */
export type Stamps = [key: string, at: number][]

/** newest first. hidden again after being taken out elsewhere: it stays */
export function mergeHidden<T extends { at: number }>(mine: T[], theirs: T[], base: Stamps | null, keyOf: (x: T) => string, max: number) {
  const was = new Map(base)
  const [here, there] = [new Set(mine.map(keyOf)), new Set(theirs.map(keyOf))]
  const stays = (other: Set<string>) => (x: T) => other.has(keyOf(x)) || x.at > (was.get(keyOf(x)) ?? -1)
  const all = [...mine.filter(stays(there)), ...theirs.filter(stays(here))].sort((a, b) => b.at - a.at)
  return [...new Map(all.toReversed().map((x) => [keyOf(x), x])).values()].sort((a, b) => b.at - a.at).slice(0, max)
}
