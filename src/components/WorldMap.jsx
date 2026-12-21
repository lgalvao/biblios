import { memo, useState, useMemo, useRef, useEffect } from 'react'
import { ZoomIn, ZoomOut, RefreshCw } from 'lucide-react'
import { mapCode } from '../utils/worldMapData'
import { shapes, width, height } from '../utils/atlasGeometry'
import { collectionCountry } from '../utils/collection'

const initial = { x: 0, y: 0, scale: 1 }
const clamp = (value, max) => Math.max(0, Math.min(value, max))

function viewport(x, y, scale) {
  return { x: clamp(x, width - width / scale), y: clamp(y, height - height / scale), scale }
}

function zoom(view, factor, u = 0.5, v = 0.5) {
  const scale = Math.max(1, Math.min(12, view.scale * factor))
  const shift = 1 / view.scale - 1 / scale
  return viewport(view.x + width * u * shift, view.y + height * v * shift, scale)
}

const Countries = memo(function Countries({ books, selectedCountry, onCountryClick }) {
  const represented = useMemo(() => {
    const entries = new Map()
    for (const book of books) {
      const code = mapCode(book.country)
      if (!code) continue
      const entriesByName = entries.get(code) || new Map()
      const name = collectionCountry(book.country)
      entriesByName.set(name, (entriesByName.get(name) || 0) + 1)
      entries.set(code, entriesByName)
    }
    return entries
  }, [books])
  const selected = mapCode(selectedCountry)
  return shapes.map(({ code, name, d, color, point }) => {
    const entry = represented.get(code)
    const label = entry ? Array.from(entry, ([place, count]) =>
      place + ' · ' + count + (count === 1 ? ' work' : ' works')).join('\n') : name + ' · 0 works'
    return (
      <g key={code} data-code={code} aria-label={label}
        className={`map-country ${entry ? 'has-books ' + color : ''} ${selected === code ? 'selected' : ''}`}
        onClick={event => onCountryClick(code, event.clientX)}>
        <title>{label}</title>
        <path d={d} />
        {point && (entry || selected === code) &&
          <circle cx={point[0]} cy={point[1]} r="1.65" />}
      </g>
    )
  })
})

export default function WorldMap(props) {
  const [view, setView] = useState(initial)
  const svg = useRef(null)
  const drag = useRef(null)
  const moved = useRef(false)

  useEffect(() => {
    const element = svg.current
    function wheel(event) {
      if (!event.ctrlKey && !event.metaKey && document.documentElement.scrollHeight > window.innerHeight) return
      event.preventDefault()
      const box = element.getBoundingClientRect()
      const u = (event.clientX - box.left) / box.width
      const v = (event.clientY - box.top) / box.height
      setView(prev => zoom(prev, event.deltaY < 0 ? 1.2 : 1 / 1.2, u, v))
    }
    element.addEventListener('wheel', wheel, { passive: false })
    return () => element.removeEventListener('wheel', wheel)
  }, [])

  function start(event) {
    if (!event.isPrimary || event.button !== 0) return
    moved.current = false
    drag.current = { x: event.clientX, y: event.clientY, view }
  }

  function pan(event) {
    if (!drag.current || !event.isPrimary) return
    const { x, y, view: from } = drag.current
    const dx = event.clientX - x
    const dy = event.clientY - y
    if (!moved.current && Math.hypot(dx, dy) < 5) return
    moved.current = true
    if (from.scale === 1) return
    const element = svg.current
    element.setPointerCapture(event.pointerId)
    const units = width / element.getBoundingClientRect().width / from.scale
    setView(viewport(from.x - dx * units, from.y - dy * units, from.scale))
  }

  function stop() { drag.current = null }

  return (
    <div className="map-view-wrapper position-relative">
      <svg ref={svg} aria-label="World map" className="interactive-svg-map"
        viewBox={`${view.x} ${view.y} ${width / view.scale} ${height / view.scale}`}
        style={{ touchAction: view.scale === 1 ? 'pan-y' : 'none' }}
        onClick={event => { if (event.target === event.currentTarget) props.onBackgroundClick() }}
        onPointerDown={start} onPointerMove={pan} onPointerUp={stop} onPointerCancel={stop}
        onPointerLeave={stop} onClickCapture={event => { if (moved.current) event.stopPropagation() }}>
        <Countries {...props} />
      </svg>
      <div className="map-controls-group">
        <button className="map-control-btn" onClick={() => setView(prev => zoom(prev, 1.5))} title="Zoom In">
          <ZoomIn size={16} />
        </button>
        <button className="map-control-btn" onClick={() => setView(prev => zoom(prev, 1 / 1.5))} title="Zoom Out">
          <ZoomOut size={16} />
        </button>
        <button className="map-control-btn" onClick={() => setView(initial)} title="Reset View">
          <RefreshCw size={14} />
        </button>
      </div>
    </div>
  )
}
