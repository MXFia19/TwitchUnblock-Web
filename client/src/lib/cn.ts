import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

/** Las sombras propias (index.css): sin esto no sabe que se excluyen. */
const twMerge = extendTailwindMerge({ extend: { theme: { shadow: ['float', 'depth', 'field', 'field-focus'] } } })

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs))
