import { ChevronDown, ChevronUp } from 'lucide-react'

export default function SortHeader({ column, label, activeColumn, direction, onSort, className }) {
  const active = activeColumn === column
  const ascending = direction === 'asc'
  const Icon = active && !ascending ? ChevronDown : ChevronUp
  return (
    <th scope="col" className={className}
      aria-sort={active ? (ascending ? 'ascending' : 'descending') : undefined}>
      <button type="button" className="column-sort" onClick={() => onSort(column)}>
        {label}<Icon size={12} aria-hidden="true" />
      </button>
    </th>
  )
}
