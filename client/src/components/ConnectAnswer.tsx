import type { ReactNode } from 'react'
import { ui } from '../i18n'
import { Button } from './DownloadSetup'
import { SkeletonReveal } from './SkeletonReveal'

type Props = { error?: string; isLoading: boolean; onRetry: () => void; children: ReactNode }

/** what the extension said, or why it could not */
export function ConnectAnswer({ error, isLoading, onRetry, children }: Props) {
  if (error) {
    return (
      <div className="grid gap-4">
        <ErrorNote>{error}</ErrorNote>
        <Button onClick={onRetry}>{ui('retry')}</Button>
      </div>
    )
  }
  return (
    <SkeletonReveal isLoading={isLoading} skeleton={<div className="grid gap-3"><div className="t-skel-bar h-20 rounded-xl bg-surface" /><div className="t-skel-bar h-20 rounded-xl bg-surface" /></div>}>
      {children}
    </SkeletonReveal>
  )
}

export const ErrorNote = ({ children }: { children: ReactNode }) => <p role="alert" className="text-pretty rounded-lg bg-live/15 px-3 py-2 text-sm">{children}</p>

const FADE = 'pointer-events-none absolute inset-x-0 z-10 h-4 bg-panel'

/** a long list inside the drawer */
export const LongList = ({ children }: { children: ReactNode }) => (
  <div className="relative -mx-1 overflow-hidden">
    <div className={`${FADE} top-0 [-webkit-mask-image:linear-gradient(to_bottom,black,transparent)]`} />
    <div className="max-h-[60dvh] overflow-y-auto overscroll-contain px-1 py-2">{children}</div>
    <div className={`${FADE} bottom-0 [-webkit-mask-image:linear-gradient(to_top,black,transparent)]`} />
  </div>
)
