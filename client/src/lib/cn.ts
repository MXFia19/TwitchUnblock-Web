import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

// so tailwind-merge knows our shadows replace each other
const twMerge = extendTailwindMerge({ extend: { theme: { shadow: ['float', 'depth', 'depth-live', 'depth-dark', 'field', 'field-focus'] } } })

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs))
