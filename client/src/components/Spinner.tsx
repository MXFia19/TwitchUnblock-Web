import { cn } from '../lib/cn'

export const Spinner = ({ className }: { className?: string }) => (
  <span aria-hidden="true" className={cn('block size-5 animate-spin rounded-full border-2 border-line-strong border-t-accent motion-reduce:animate-none', className)} />
)
