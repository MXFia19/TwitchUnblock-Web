import { Component, type ReactNode, type RefObject } from 'react'
import { isStill } from '../chat/chat-motion'
import { trackRows } from '../lib/moveItems'

type Props = { /** what the rows come from */ of: unknown; root: RefObject<HTMLElement | null>; children: ReactNode }

/** a class: only it can measure right before the page changes */
export class SmoothRows extends Component<Props> {
  getSnapshotBeforeUpdate(was: Props) {
    const { of, root } = this.props
    return was.of === of || !root.current || isStill() ? null : trackRows(root.current)
  }

  componentDidUpdate(_: Props, __: unknown, play: (() => void) | null) {
    play?.()
  }

  render() {
    return this.props.children
  }
}
