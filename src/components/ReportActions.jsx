import { downloadText } from '../utils/downloadText'
import { exportStatsPDF, generateStatsMarkdown } from '../utils/statsGenerator'

export default function ReportActions({ books, scope, scopeNote, scopeDetails = [], close, onShowToast }) {
  async function run(format) {
    close()
    try {
      if (format === 'PDF') {
        await exportStatsPDF(books, null, scope, scopeNote ? [...scopeDetails, scopeNote] : scopeDetails)
        return
      }
      const markdown = generateStatsMarkdown(books, null, scope)
      if (format === 'Markdown') return downloadText(markdown, 'collection_statistics_report.md', 'text/markdown;charset=utf-8')
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(markdown)
      else {
        const area = document.createElement('textarea')
        area.value = markdown
        document.body.appendChild(area)
        area.select()
        try {
          if (!document.execCommand('copy')) throw new Error('Copy failed')
        } finally {
          area.remove()
        }
      }
      onShowToast?.('Statistics copied as Markdown.', 'success')
    } catch {
      onShowToast?.('Could not export statistics.', 'danger')
    }
  }

  return (
    <>
      <li className="dropdown-header">Statistics · {scope} · {books.length.toLocaleString('en-US')} {books.length === 1 ? 'work' : 'works'}</li>
      {scopeNote && <li className="dropdown-header pt-0">{scopeNote}</li>}
      {['PDF', 'Markdown', 'Copy Markdown'].map(format => (
        <li key={format}><button className="dropdown-item" onClick={() => run(format)}>
          {format === 'Copy Markdown' ? 'Copy statistics as Markdown' : 'Statistics as ' + format}
        </button></li>
      ))}
    </>
  )
}
