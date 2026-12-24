import { ui } from '../i18n'
import { cn } from '../lib/cn'
import { replaceUrl, type Sort } from '../router'
import { Icon } from './Icon'
import { SharedLayoutBg } from './SharedLayoutBg'
import { SubMenu } from './SubMenu'

const labels = (): Record<Sort, string> => ({
  VIEWER_COUNT: ui('sortMost'),
  VIEWER_COUNT_ASC: ui('sortFewest'),
  RECENT: ui('sortRecent'),
  NAME: ui('sortName'),
})

type Props = { sorts: readonly Sort[]; value: Sort; hrefOf: (sort: Sort) => string }

/** the order lives in the url, without a step back for each pick */
export function SortMenu({ sorts, value, hrefOf }: Props) {
  const label = labels()
  return (
    <SubMenu
      id="sort-menu"
      fullHeight={12 + 36 * sorts.length}
      className="w-52"
      triggerClassName="press h-10 w-auto shrink-0 gap-2 bg-surface shadow-field hover:bg-raised"
      trigger={<>
        <Icon name="list-filter" className="size-[18px] text-muted" />
        <span className="text-muted max-sm:sr-only">{ui('sortBy')}</span>
        {/* all of them in one cell: the button keeps its width */}
        <span className="grid">
          {(Object.keys(label) as Sort[]).map((sort) => (
            <span key={sort} aria-hidden={sort !== value} className="t-soft col-start-1 row-start-1 whitespace-nowrap">{label[sort]}</span>
          ))}
        </span>
        <Icon name="chevron-down" className="size-4 text-muted" />
      </>}
    >
      <SharedLayoutBg as="ul" aria-label={ui('sortBy')}>
        {sorts.map((sort) => (
          <li key={sort}>
            <button
              type="button"
              aria-current={sort === value || undefined}
              popoverTarget="sort-menu"
              popoverTargetAction="hide"
              onClick={() => { if (sort !== value) replaceUrl(hrefOf(sort)) }}
              className="flex h-9 w-full items-center gap-3 rounded-lg px-2.5 text-left text-sm focus-visible:outline-none"
            >
              <span className={cn('flex-1 truncate', sort === value && 'font-medium')}>{label[sort]}</span>
              {sort === value && <Icon name="check" className="size-4 text-accent-hi" />}
            </button>
          </li>
        ))}
      </SharedLayoutBg>
    </SubMenu>
  )
}
