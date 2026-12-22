import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

/** our shadows, so tailwind-merge knows they replace each other */
const twMerge = extendTailwindMerge({ extend: { theme: { shadow: ['float', 'depth', 'field', 'field-focus'] } } })

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs))
