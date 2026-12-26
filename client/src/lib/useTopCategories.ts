import { getTopCategories, type Category, type Page } from '../engine'
import { lang } from '../i18n'
import { getKickCategories } from '../kick'
import type { AnySite } from '../site'
import { askOnce } from './keep'
import { mixPages, soon } from './mixPages'
import { usePages, type Pages } from './usePages'

const categoryId = (c: Category) => c.id
// neither site orders by name, so the most watched ones are ordered here
const NAMED = 300
const PER_PAGE = 42

type Loader = (cursor?: unknown) => Promise<Page<Category>>

function nameOrder() {
  const { compare } = new Intl.Collator(lang(), { numeric: true })
  return (a: Category, b: Category) => compare(a.name, b.name)
}

async function loadByName(getTop: Loader): Promise<Category[]> {
  let { items, cursor } = await getTop()
  while (cursor && items.length < NAMED) {
    const page = await getTop(cursor).catch(() => null)
    if (!page) break
    items = [...items, ...page.items]
    cursor = page.cursor
  }
  return items.toSorted(nameOrder())
}

const byName = (getTop: Loader): Loader => async (cursor = null) => {
  const left = (cursor as Category[] | null) ?? await loadByName(getTop)
  return { items: left.slice(0, PER_PAGE), cursor: left.length > PER_PAGE ? left.slice(PER_PAGE) : null }
}

const named = [byName(getTopCategories), byName(getKickCategories)]
const mostViewers = (a: Category, b: Category) => (b.viewers ?? 0) - (a.viewers ?? 0)

// the first page may already be here, from first.ts
const onTwitch: Loader = (cursor) => (cursor ? getTopCategories(cursor) : askOnce('categories', () => getTopCategories(null)))

export const firstOnKick = () => askOnce('kick:categories', () => getKickCategories(null))
const onKick: Loader = (cursor) => soon(cursor ? getKickCategories(cursor) : firstOnKick())

// keys ahead.ts and first.ts also use
export const LISTS = {
  twitch: { categories: getTopCategories, named: named[0] },
  kick: { 'kick:categories': getKickCategories, 'kick:named': named[1] },
  all: { 'all:categories': mixPages([onTwitch, onKick], mostViewers), 'all:named': (cursor: unknown) => mixPages(named, nameOrder())(cursor) },
}

export function useTopCategories(isByName = false, site: AnySite = 'twitch'): Pages<Category> {
  const [key, load] = Object.entries(LISTS[site])[isByName ? 1 : 0]
  return usePages(load, categoryId, key)
}
