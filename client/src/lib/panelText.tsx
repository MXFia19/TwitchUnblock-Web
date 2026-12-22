import { Fragment, type ReactNode } from 'react'

// panels use a small slice of markdown: links, bold, headings and lists
const INLINE = /!?\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)|\*\*(.+?)\*\*|__(.+?)__|((?:https?:\/\/|www\.)[^\s<>]+[^\s<>.,!?;:)\]])/gi

const Link = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} target="_blank" rel="noopener noreferrer" className="text-accent-hi underline-offset-2 hover:underline">{children}</a>
)

function inline(text: string): ReactNode[] {
  const out: ReactNode[] = []
  let last = 0
  for (const m of text.matchAll(INLINE)) {
    const [all, label, url, bold, bold2, bare] = m
    out.push(text.slice(last, m.index))
    if (url) out.push(<Link key={m.index} href={url}>{label.replace(/\*\*|__/g, '') || url}</Link>)
    else if (bare) out.push(<Link key={m.index} href={/^www\./i.test(bare) ? `https://${bare}` : bare}>{bare}</Link>)
    else out.push(<b key={m.index} className="font-medium text-fg">{inline(bold ?? bold2)}</b>)
    last = m.index + all.length
  }
  return [...out, text.slice(last)]
}

export function PanelText({ text }: { text: string }) {
  return text.trim().split('\n').map((raw, i) => {
    const line = raw.replace(/^\s*>\s?/, '')
    const heading = /^#{1,6}\s+(.*)$/.exec(line)?.[1]
    const item = /^\s*[-*+]\s+(.*)$/.exec(line)?.[1]
    return (
      <Fragment key={i}>
        {i > 0 && <br />}
        {heading != null ? <b className="font-medium text-fg">{inline(heading)}</b> : inline(item != null ? `• ${item}` : line)}
      </Fragment>
    )
  })
}
