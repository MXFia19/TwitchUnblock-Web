import { getTopCategories, type Category } from '../engine'
import { usePages, type Pages } from './usePages'

const categoryId = (c: Category) => c.id

export const useTopCategories = (): Pages<Category> => usePages(getTopCategories, categoryId)
