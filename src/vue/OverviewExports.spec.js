import { cleanup, fireEvent, render, screen } from '@testing-library/vue'
import { afterEach, expect, it, vi } from 'vitest'
import OverviewExports from './OverviewExports.vue'
import { downloadText } from '../utils/downloadText.js'
import { exportStatsPDF, generateStatsMarkdown } from '../utils/statsGenerator.js'

vi.mock('../utils/downloadText.js', () => ({ downloadText: vi.fn() }))
vi.mock('../utils/statsGenerator.js', () => ({
  exportStatsPDF: vi.fn(),
  generateStatsMarkdown: vi.fn(() => '# Statistics'),
}))

const books = [{ id: 1, title: 'Exported work' }]
const rows = [{ label: 'Example Author', count: 1 }]
const originalExecCommand = document.execCommand

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  if (originalExecCommand) document.execCommand = originalExecCommand
  else delete document.execCommand
})

function mount(props = {}) {
  return render(OverviewExports, { props: {
    rows, dimension: 'Authors', books, scope: 'Stories', ...props,
  } })
}

async function runAction(name) {
  await fireEvent.click(screen.getByLabelText('Export'))
  await fireEvent.click(screen.getByRole('button', { name, exact: true }))
}

it('exports indicator CSV through the menu and supports Escape', async () => {
  const view = mount({ rows: [] })
  const summary = screen.getByLabelText('Export')
  const details = summary.closest('details')
  const csv = screen.getByRole('button', { name: 'Download indicator CSV' })
  expect(csv).toBeDisabled()

  await view.rerender({ rows, dimension: 'Authors', books, scope: 'Stories' })
  await fireEvent.click(summary)
  expect(details.open).toBe(true)
  await fireEvent.keyDown(details, { key: 'Escape' })
  expect(details.open).toBe(false)
  expect(summary).toHaveFocus()

  await runAction('Download indicator CSV')
  expect(view.emitted('indicator')).toHaveLength(1)
})

it('downloads PDF and Markdown statistics for the current scope', async () => {
  mount()
  await runAction('Statistics as PDF')
  expect(exportStatsPDF).toHaveBeenCalledWith(books, null, 'Stories', [
    'Includes all works in this scope, regardless of the indicator search.',
  ])
  await runAction('Statistics as Markdown')
  expect(generateStatsMarkdown).toHaveBeenCalledWith(books, null, 'Stories')
  expect(downloadText).toHaveBeenCalledWith(
    '# Statistics', 'collection_statistics_report.md', 'text/markdown;charset=utf-8',
  )
})

it('copies Markdown statistics and reports clipboard failure', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined)
  vi.stubGlobal('navigator', { clipboard: { writeText } })
  mount()
  await runAction('Copy statistics as Markdown')
  expect(writeText).toHaveBeenCalledWith('# Statistics')
  expect(await screen.findByRole('status')).toHaveTextContent('Statistics copied as Markdown.')

  writeText.mockRejectedValueOnce(new Error('Clipboard unavailable'))
  await runAction('Copy statistics as Markdown')
  expect(await screen.findByRole('status')).toHaveTextContent('Could not export statistics.')
})

it('uses the document clipboard fallback and removes its temporary field after errors', async () => {
  vi.stubGlobal('navigator', {})
  document.execCommand = vi.fn().mockReturnValueOnce(true).mockReturnValueOnce(false)
  mount()
  await runAction('Copy statistics as Markdown')
  expect(document.execCommand).toHaveBeenCalledWith('copy')
  expect(await screen.findByRole('status')).toHaveTextContent('Statistics copied as Markdown.')
  expect(document.querySelector('textarea')).toBeNull()

  await runAction('Copy statistics as Markdown')
  expect(await screen.findByRole('status')).toHaveTextContent('Could not export statistics.')
  expect(document.querySelector('textarea')).toBeNull()
})
