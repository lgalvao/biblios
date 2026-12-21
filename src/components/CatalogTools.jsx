import { useRef } from 'react'
import { Settings, Upload, Download, Map, Sun, Moon } from 'lucide-react'

export default function CatalogTools({ onImport, onExport, onMappings, theme, toggleTheme }) {
  const menu = useRef(null)
  const file = useRef(null)
  function run(action) {
    menu.current.open = false
    action()
  }
  return (
    <details className="catalog-tools" ref={menu}
      onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) menu.current.open = false }}
      onKeyDown={e => {
        if (e.key === 'Escape') {
          menu.current.open = false
          menu.current.querySelector('summary').focus()
        }
      }}>
      <summary aria-label="Settings" title="Settings"><Settings size={19} /></summary>
      <div className="tools-panel shadow">
        <div className="tools-heading">Collection tools</div>
        <button onClick={() => run(onMappings)}><Map size={16}/>Atlas Editor</button>
        <button aria-describedby="catalog-csv-scope" onClick={() => run(onExport)}><Download size={16}/>Export full catalog CSV</button>
        <div id="catalog-csv-scope" className="small text-body-secondary px-2 pb-2">Includes IDs. Keep ID and the fields to update.</div>
        <button onClick={() => run(() => file.current.click())}><Upload size={16}/>Update works from CSV</button>
        <div className="small text-body-secondary px-2 pb-2">Blank cells are skipped. Use [CLEAR] to clear optional fields.</div>
        <input hidden aria-label="Choose CSV updates" type="file" accept=".csv" ref={file} onChange={onImport}/>
        <button onClick={toggleTheme}>
          {theme === 'dark' ? <Sun size={16}/> : <Moon size={16}/>}
          Use {theme === 'dark' ? 'light' : 'dark'} theme
        </button>
        <div className="tools-heading border-top mt-2">Local maintenance</div>
        <div className="px-2 pb-2 small text-body-secondary">
          Run in the project folder
          <div className="mt-2">SQLite backup with Atlas settings <code>npm run db:backup</code></div>
          <div>Integrity check <code>npm run db:audit</code></div>
        </div>
      </div>
    </details>
  )
}
