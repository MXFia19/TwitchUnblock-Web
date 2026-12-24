import { useEffect, useState } from 'react'
import type { IconName } from '../icons'
import { cn } from '../lib/cn'
import { Icon } from './Icon'

type Props = {
  text: () => string
  /** its name and tooltip */
  label: string
  /** read aloud once copied. on screen the check says it */
  done: string
  icon?: IconName
  /** no clipboard permission */
  onFail: (text: string) => void
  className: string
}

/** its icon turns into a check for a moment */
export function CopyButton({ text, label, done, icon = 'copy', onFail, className }: Props) {
  const [copies, setCopies] = useState(0)
  useEffect(() => {
    if (!copies) return
    const timer = setTimeout(() => setCopies(0), 1500)
    return () => clearTimeout(timer)
  }, [copies])
  const copy = () => {
    const value = text()
    navigator.clipboard.writeText(value).then(() => setCopies((n) => n + 1), () => onFail(value))
  }
  return (
    <>
      <button type="button" onClick={copy} aria-label={label} title={label} className={cn('t-copy press shrink-0 rounded-full', copies > 0 && 'copied', className)}>
        <Icon name={icon} />
        <Icon name="check" />
      </button>
      <span role="status" className="sr-only">{copies > 0 && done}</span>
    </>
  )
}
