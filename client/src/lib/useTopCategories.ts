import { getTopCategories, type Category, type Page } from '../engine'
import { lang } from '../i18n'
import { getKickCategories } from '../kick'
import type { Site } from '../site'
import { usePages, type Pages } from './usePages'

const categoryId = (c: Category) => c.id
// neither site orders by name, so the most watched ones are ordered here
const NAMED = 300
const PER_PAGE = 42

type Loader = (cursor?: unknown) => Promise<Page<Category>>

async function loadByName(getTop: Loader): Promise<Category[]> {
  let { items, cursor } = await getTop()
  while (cursor && items.length < NAMED) {
    const page = await getTop(cursor).catch(() => null)
    if (!page) break
    items = [...items, ...page.items]
    cursor = page.cursor
  }
  const { compare } = new Intl.Collator(lang(), { numeric: true })
  return items.toSorted((a, b) => compare(a.name, b.name))
}

const byName = (getTop: Loader): Loader => async (cursor = null) => {
  const left = (cursor as Category[] | null) ?? await loadByName(getTop)
  return { items: left.slice(0, PER_PAGE), cursor: left.length > PER_PAGE ? left.slice(PER_PAGE) : null }
}

// keys ahead.ts and first.ts also use
const LISTS = {
  twitch: { categories: getTopCategories, named: byName(getTopCategories) },
  kick: { 'kick:categories': getKickCategories, 'kick:named': byName(getKickCategories) },
}

export function useTopCategories(isByName = false, site: Site = 'twitch'): Pages<Category> {
  const [key, load] = Object.entries(LISTS[site])[isByName ? 1 : 0]
  return usePages(load, categoryId, key)
}
