import { getTopCategories, type Category } from '../engine'
import { usePages, type Pages } from './usePages'

const categoryId = (c: Category) => c.id

/** Todas las categorías en vivo de Twitch, de 40 en 40, como su directorio. */
export const useTopCategories = (): Pages<Category> => usePages(getTopCategories, categoryId)
