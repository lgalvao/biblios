import { readingHistory } from '../utils/reading'

export default function ReadingHistory({ books }) {
  const history = readingHistory(books)
  const highestCount = Math.max(1, ...history.years.map(([, count]) => count))
  const read = books.filter(book => book.read)
  const pages = items => items.reduce((sum, book) => sum + Number(book.pages || 0), 0)
  const stats = {
    read: read.length, percent: Math.round(read.length / books.length * 100),
    readPages: pages(read), totalPages: pages(books)
  }
  return (
    <details className="personal-history">
        <summary className="fw-semibold">My reading history</summary>
        <p className="mt-3 mb-1">{stats.read} {stats.read === 1 ? 'work' : 'works'} read ({stats.percent}%) · {stats.readPages.toLocaleString()} / {stats.totalPages.toLocaleString()} pages</p>
        <div className="small text-muted">
          {history.inProgress} in progress · {history.undated} completed without a finish date
        </div>
        {history.years.length > 0 && (
          <div className="mt-3">
            <div className="small fw-bold mb-2">Books completed by year</div>
            {history.years.map(([year, count]) => (
              <div key={year} className="d-flex align-items-center gap-3 mb-1 small">
                <span>{year}</span>
                <div className="progress flex-grow-1" style={{ height: 8 }}>
                  <div className="progress-bar bg-success" style={{ width: `${100 * count / highestCount}%` }} />
                </div>
                <strong>{count}</strong>
              </div>
            ))}
          </div>
        )}
      </details>
  )
}
