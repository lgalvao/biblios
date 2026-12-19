import { useMemo, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { overviewGroups, rankedGroups } from '../utils/overview'
import { collectionSummary } from '../utils/collection'
import ReadingHistory from './ReadingHistory'
import OverviewIndex from './OverviewIndex'

const number = value => value.toLocaleString('en-US')
const metrics = { Works: 'work', Authors: 'author', Countries: 'country', Languages: 'language' }

function Bars({ groups, onOpen }) {
  const largest = Math.max(...groups.map(item => item.count))
  return <div className="canon-bars">
    {groups.map(item => (
      <button key={item.label} onClick={() => onOpen(item)}
        aria-label={`View ${item.label} in Collection (${item.count})`}>
        <span>{item.label}</span>
        <span className="bar-track"><span style={{ width: 100 * item.count / largest + '%' }} /></span>
        <span>{number(item.count)}</span>
      </button>
    ))}
  </div>
}

function Chronology({ groups, onOpen }) {
  const [centuries, setCenturies] = useState(true)
  const [expanded, setExpanded] = useState(false)
  const items = centuries ? groups.century : groups.period.filter(item => item.count)
  const extra = centuries && items.length > 7
  const earlierCount = items.slice(0, -7).reduce((total, item) => total + item.count, 0)
  return (
    <section className="chronology">
      <div className="chart-heading">
        <h3>Chronology</h3>
        <div className="time-mode" role="group" aria-label="Time scale">
          <button aria-pressed={centuries} onClick={() => setCenturies(true)}>Centuries</button>
          <button aria-pressed={!centuries} onClick={() => setCenturies(false)}>Periods</button>
        </div>
      </div>
      {extra && <button className="earlier" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        {expanded ? 'Show latest 7 centuries' : `Show ${items.length - 7} earlier centuries · ${number(earlierCount)} ${earlierCount === 1 ? 'work' : 'works'}`}
      </button>}
      <Bars groups={extra && !expanded ? items.slice(-7) : items} onOpen={onOpen} />
    </section>
  )
}

export default function Dashboard({ books, onOpenGroup, category = 'all', onCategoryChange, onShowToast }) {
  const all = useMemo(() => overviewGroups(books), [books])
  const selection = useMemo(() => category === 'all' ? books : books.filter(b => b.category === category), [books, category])
  const groups = useMemo(() => selection === books ? all : overviewGroups(selection), [selection, books, all])
  if (!selection.length) return null
  const summary = collectionSummary(selection)
  const scope = category === 'all' ? 'Full canon' : category
  const categories = rankedGroups(all.category)
  const continents = rankedGroups(groups.continent)

  return (
    <div className="overview">
      {categories.length > 0 && <div className="category-strip" role="group" aria-label="Works by category">
        {[{ label: 'All', count: books.length }, ...categories].map(({ label, count }, i) => {
          const value = i ? label : 'all'
          return <button key={value} aria-pressed={category === value} onClick={() => onCategoryChange(value)}>
            {label} <span>{number(count)}</span>
          </button>
        })}
      </div>}
      <div className="scope-line">
        <h2>{scope}</h2>
        {category !== 'all' && <div className="scope-totals">
          {Object.entries(summary).map(([name, count]) => <span key={name}>
            {number(count)} {count === 1 ? metrics[name] : name.toLowerCase()}
          </span>)}
        </div>}
        <button className="view-scope" onClick={() => onOpenGroup()}>
          View in Collection <ArrowRight size={16} />
        </button>
      </div>
      <div className="overview-layout">
        <div className="overview-charts">
          {!!continents.length && <section>
            <h3>By continent</h3>
            <Bars groups={continents} onOpen={onOpenGroup} />
          </section>}
          <Chronology groups={groups} onOpen={onOpenGroup} />
        </div>
        <OverviewIndex groups={groups} books={selection} scope={scope} onOpen={onOpenGroup} onShowToast={onShowToast} />
      </div>
      <ReadingHistory books={selection} />
    </div>
  )
}
