import { exportWorks } from './catalogCsv.js'

export function downloadText(text, filename, type) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([text], { type }))
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(link.href)
}

export function downloadCsv(text, filename) {
  downloadText('\uFEFF' + text, filename, 'text/csv;charset=utf-8')
}

export function downloadWorksCsv(books, filename) {
  downloadCsv(exportWorks(books), filename)
}
