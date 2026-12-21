import { useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Download, Search } from 'lucide-react'
import { rankedGroups } from '../utils/overview'
import { escapeCSVField } from '../utils/catalogCsv'
import { downloadCsv } from '../utils/downloadText'
import CountryFlag from './CountryFlag'
import SortHeader from './SortHeader'
import ReportActions from './ReportActions'

const dimensions = {
  author: 'Authors', country: 'Countries', language: 'Languages', century: 'Centuries',
  region: 'Regions', continent: 'Continents', tag: 'Tags'
}
const pageSize = 10

function Exports({ rows, dimension, books, scope, onShowToast }) {
  const menu = useRef(null)
  function close() {
    menu.current.open = false
    menu.current.querySelector('summary').focus()
  }
  function csv() {
    close()
    const lines = rows.map(({ label, count }) => [escapeCSVField(label), count].join(','))
    downloadCsv([dimension + ',Works', ...lines].join('\r\n'), `biblios_${dimension.toLowerCase()}.csv`)
  }
  return (
    <details className="catalog-tools overview-export" ref={menu}
      onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) menu.current.open = false }}
      onKeyDown={event => { if (event.key === 'Escape') close() }}>
      <summary><Download size={15} /> Export</summary>
      <ul className="tools-panel shadow list-unstyled">
        <li className="dropdown-header">{dimension} · {rows.length.toLocaleString('en-US')} {rows.length === 1 ? 'row' : 'rows'}</li>
        <li><button onClick={csv} disabled={!rows.length}>Download indicator CSV</button></li>
        <li><hr className="dropdown-divider" /></li>
        <ReportActions books={books} scope={scope} scopeNote="Includes all works in this scope, regardless of the indicator search." close={close} onShowToast={onShowToast} />
      </ul>
    </details>
  )
}

function GroupList({ field, items, books, scope, onOpen, onShowToast }) {
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const [sort, setSort] = useState({ column: 'count', direction: 'desc' })
  const dimension = dimensions[field]
  const rows = rankedGroups(items, search, sort.column, sort.direction)
  const lastPage = Math.max(0, Math.ceil(rows.length / pageSize) - 1)
  const start = Math.min(page, lastPage) * pageSize
  const shown = rows.slice(start, start + pageSize)

  function changeSort(column) {
    setPage(0)
    setSort(prev => ({
      column,
      direction: column === prev.column ? (prev.direction === 'asc' ? 'desc' : 'asc') :
        (column === 'count' ? 'desc' : 'asc')
    }))
  }

  return (
    <>
      <div className="index-controls">
        <label><Search size={16} />
          <input type="search" aria-label={`Search ${dimension.toLowerCase()}`}
            placeholder={`Search ${dimension.toLowerCase()}…`} value={search}
            onChange={event => { setSearch(event.target.value); setPage(0) }} />
        </label>
        <Exports rows={rows} dimension={dimension} books={books} scope={scope} onShowToast={onShowToast} />
      </div>
      <table aria-label={`Works by ${dimension.toLowerCase()}`}>
        <thead><tr>
          <SortHeader column="label" label={dimension} activeColumn={sort.column} direction={sort.direction} onSort={changeSort} />
          <SortHeader column="count" label="Works" activeColumn={sort.column} direction={sort.direction} onSort={changeSort} />
        </tr></thead>
        <tbody>
          {shown.map(item => (
            <tr key={item.label}>
              <td>
                <button className="index-entry" onClick={() => onOpen(item)}
                  aria-label={`View ${field} ${item.label} in Collection (${item.count})`}>
                  {field === 'country' && <CountryFlag countryName={item.label} />} {item.label}
                </button>
              </td>
              <td>{item.count.toLocaleString('en-US')}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length ? <p className="index-empty" role="status">
        No matching {dimension.toLowerCase()}. <button onClick={() => setSearch('')}>Clear search</button>
      </p> : <div className="index-pagination">
        <span aria-live="polite">{start + 1}–{start + shown.length} of {rows.length.toLocaleString('en-US')}</span>
        {lastPage > 0 && <>
          <button aria-label="Previous page" disabled={!start} onClick={() => setPage(start / pageSize - 1)}><ChevronLeft size={17} /></button>
          <button aria-label="Next page" disabled={start / pageSize >= lastPage} onClick={() => setPage(start / pageSize + 1)}><ChevronRight size={17} /></button>
        </>}
      </div>}
    </>
  )
}

export default function OverviewIndex({ groups, ...props }) {
  const [choice, setChoice] = useState('author')
  const fields = Object.keys(dimensions).filter(key => groups[key].length)
  const field = fields.includes(choice) ? choice : fields[0]
  if (!field) return null
  return (
    <section className="overview-index" aria-label="Explore the canon">
      <div className="index-dimensions" role="group" aria-label="Explore by">
        {fields.map(key => <button key={key} aria-pressed={field === key} onClick={() => setChoice(key)}>
          {dimensions[key]}
        </button>)}
      </div>
      <GroupList key={field + ':' + props.scope} field={field} items={groups[field]} {...props} />
    </section>
  )
}
