import { cn } from '../lib/cn'

/** Anillo de carga. El texto para lectores de pantalla lo pone quien lo usa. */
export const Spinner = ({ className }: { className?: string }) => (
  <span aria-hidden="true" className={cn('block size-5 animate-spin rounded-full border-2 border-white/15 border-t-accent motion-reduce:animate-none', className)} />
)
