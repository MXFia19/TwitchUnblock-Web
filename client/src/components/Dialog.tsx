import { useEffect, useId, useRef, type ReactNode } from 'react'
import { t } from '../i18n'
import { cn } from '../lib/cn'
import { closeDialog, openDialog, resizeToContent } from '../lib/surface'
import { Icon } from './Icon'

type Props = { isOpen: boolean; onClose: () => void; title: string; subtitle?: string; onBack?: () => void; isDrawer?: boolean; /** fills the top, edge to edge */ art?: ReactNode; className?: string; children: ReactNode }

export function Dialog({ isOpen, onClose, title, subtitle, onBack, isDrawer, art, className, children }: Props) {
  const titleId = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (isOpen) openDialog(dialog.current!)
    else void closeDialog(dialog.current!)
  }, [isOpen])
  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onClose={onClose}
      // a dismissed file picker sends its own cancel up here
      onCancel={(e) => { if (e.target === e.currentTarget) { e.preventDefault(); onClose() } }}
      // a press on the backdrop lands on the dialog itself
      onPointerDown={(e) => { if (e.target === e.currentTarget) onClose() }}
      className={cn(
        't-dialog m-auto w-[min(480px,calc(100vw-24px))] overflow-hidden rounded-2xl bg-panel text-fg shadow-float ring-1 ring-line',
        isDrawer && 't-drawer mb-0 w-full max-w-none rounded-b-none pb-[env(safe-area-inset-bottom)] sm:w-[520px]',
        className,
      )}
    >
      <div className="relative">
        {!art && <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-4 bg-panel [-webkit-mask-image:linear-gradient(to_bottom,black,transparent)]" />}
        <div className="max-h-[calc(100dvh-24px)] overflow-y-auto overscroll-contain">
          <div ref={resizeToContent} className="t-resize overflow-hidden">
            {/* one child: the resize measures it */}
            <div className="relative">
              {art}
              <div className="p-5">
                <div className="flex items-start gap-3">
                  {onBack && <button type="button" onClick={onBack} aria-label={t('back')} className="press -ml-1.5 -mr-1 -mt-1 grid size-9 shrink-0 place-items-center rounded-full text-muted hover:text-fg"><Icon name="chevron-left" className="rtl:-scale-x-100" /></button>}
                  <div className="min-w-0 flex-1">
                    <h2 id={titleId} className="text-balance text-lg font-medium">{title}</h2>
                    {subtitle && <p title={subtitle} className="truncate text-sm text-muted">{subtitle}</p>}
                  </div>
                  <button type="button" onClick={onClose} aria-label={t('close')} className={cn('press grid shrink-0 place-items-center rounded-full', art ? 'absolute end-3 top-3 size-8 bg-black/30 text-white hover:bg-black/50' : '-mr-1.5 -mt-1 size-9 text-muted hover:text-fg')}><Icon name="x" /></button>
                </div>
                {children}
              </div>
            </div>
          </div>
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-4 bg-panel [-webkit-mask-image:linear-gradient(to_top,black,transparent)]" />
      </div>
    </dialog>
  )
}
