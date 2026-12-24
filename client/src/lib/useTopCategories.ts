import { getTopCategories, type Category } from '../engine'
import { lang } from '../i18n'
import { usePages, type Pages } from './usePages'

const categoryId = (c: Category) => c.id
/** Twitch does not order by name: the most watched ones, ordered here */
const NAMED = 300
const PER_PAGE = 42

async function loadByName(): Promise<Category[]> {
  let { items, cursor } = await getTopCategories()
  while (cursor && items.length < NAMED) {
    const page = await getTopCategories(cursor).catch(() => null)
    if (!page) break
    items = [...items, ...page.items]
    cursor = page.cursor
  }
  const { compare } = new Intl.Collator(lang(), { numeric: true })
  return items.toSorted((a, b) => compare(a.name, b.name))
}

/** the cursor is what is left to show */
async function getByName(cursor: unknown = null) {
  const left = (cursor as Category[] | null) ?? await loadByName()
  return { items: left.slice(0, PER_PAGE), cursor: left.length > PER_PAGE ? left.slice(PER_PAGE) : null }
}

export const useTopCategories = (isByName = false): Pages<Category> => usePages(isByName ? getByName : getTopCategories, categoryId)
