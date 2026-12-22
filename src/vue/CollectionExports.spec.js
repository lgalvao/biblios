import { cleanup, fireEvent, render, screen } from '@testing-library/vue'
import { afterEach, expect, it, vi } from 'vitest'
import CollectionExports from './CollectionExports.vue'
import { downloadText, downloadWorksCsv } from '../utils/downloadText.js'
import { formatMDExport } from '../utils/dataUtils.js'
import { exportStatsPDF, generateStatsMarkdown } from '../utils/statsGenerator.js'

vi.mock('../utils/downloadText.js', () => ({ downloadText: vi.fn(), downloadWorksCsv: vi.fn() }))
vi.mock('../utils/dataUtils.js', () => ({ formatMDExport: vi.fn(() => '# Work list') }))
vi.mock('../utils/statsGenerator.js', () => ({
  exportStatsPDF: vi.fn(),
  generateStatsMarkdown: vi.fn(() => '# Statistics'),
}))

const books = [{ id: 1, title: 'Collection work' }]
const originalExecCommand = document.execCommand

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  if (originalExecCommand) document.execCommand = originalExecCommand
  else delete document.execCommand
})

function mount(props = {}) {
  return render(CollectionExports, { props: { books, scope: 'Current results', scopeDetails: ['Search: work'], ...props } })
}

async function runAction(name) {
  await fireEvent.click(screen.getByTitle('Export'))
  await fireEvent.click(screen.getByRole('button', { name, exact: true }))
}

it('hides exports for an empty collection', () => {
  mount({ books: [] })
  expect(screen.queryByText('Export', { exact: true })).toBeNull()
})

it('exports CSV, work lists and statistics with the current scope', async () => {
  mount()
  await runAction('CSV')
  expect(downloadWorksCsv).toHaveBeenCalledWith(books, 'library_filtered.csv')
  await runAction('Download Markdown list')
  expect(formatMDExport).toHaveBeenCalledWith(books)
  expect(downloadText).toHaveBeenCalledWith('# Work list', 'library_filtered.md', 'text/markdown;charset=utf-8')
  await runAction('Statistics as Markdown')
  expect(generateStatsMarkdown).toHaveBeenCalledWith(books, null, 'Current results')
  expect(downloadText).toHaveBeenCalledWith('# Statistics', 'collection_statistics_report.md', 'text/markdown;charset=utf-8')
  await runAction('Statistics as PDF')
  expect(exportStatsPDF).toHaveBeenCalledWith(books, null, 'Current results', ['Search: work'])
})

it('copies both Markdown formats and displays clipboard errors', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined)
  vi.stubGlobal('navigator', { clipboard: { writeText } })
  mount()
  await runAction('Copy Markdown list')
  await runAction('Copy statistics as Markdown')
  expect(writeText.mock.calls).toEqual([['# Work list'], ['# Statistics']])
  expect(await screen.findByRole('status')).toHaveTextContent('Copied as Markdown.')

  writeText.mockRejectedValueOnce(new Error('Clipboard unavailable'))
  await runAction('Copy statistics as Markdown')
  expect(await screen.findByRole('status')).toHaveTextContent('Could not export the collection.')
})

it('uses the document clipboard fallback, returns focus, and reports copy failure', async () => {
  vi.stubGlobal('navigator', {})
  document.execCommand = vi.fn().mockReturnValueOnce(true).mockReturnValueOnce(false)
  mount()
  await runAction('Copy Markdown list')
  expect(await screen.findByRole('status')).toHaveTextContent('Copied as Markdown.')
  expect(document.execCommand).toHaveBeenCalledWith('copy')
  expect(screen.getByTitle('Export')).toHaveFocus()
  expect(document.querySelector('textarea')).toBeNull()

  await runAction('Copy statistics as Markdown')
  expect(await screen.findByRole('status')).toHaveTextContent('Could not export the collection.')
  expect(document.querySelector('textarea')).toBeNull()
})
