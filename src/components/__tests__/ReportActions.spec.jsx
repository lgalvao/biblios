import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import ReportActions from '../ReportActions'
import { downloadText } from '../../utils/downloadText'
import { exportStatsPDF, generateStatsMarkdown } from '../../utils/statsGenerator'

vi.mock('../../utils/downloadText')
vi.mock('../../utils/statsGenerator')

const books = [{ title: 'A work' }]
const scope = 'Collection'

afterEach(() => vi.restoreAllMocks())

function setup() {
  const close = vi.fn()
  const onShowToast = vi.fn()
  generateStatsMarkdown.mockReturnValue('# Statistics')
  render(<ul><ReportActions books={books} scope={scope} scopeNote="Only filtered works" close={close} onShowToast={onShowToast} /></ul>)
  return { close, onShowToast }
}

it('passes the filtered scope to the PDF and Markdown generators', () => {
  const { close } = setup()
  expect(screen.getByText('Statistics · Collection · 1 work')).toBeVisible()
  expect(screen.getByText('Only filtered works')).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: 'Statistics as PDF' }))
  expect(exportStatsPDF).toHaveBeenCalledWith(books, null, scope, ['Only filtered works'])
  fireEvent.click(screen.getByRole('button', { name: 'Statistics as Markdown' }))
  expect(generateStatsMarkdown).toHaveBeenCalledWith(books, null, scope)
  expect(downloadText).toHaveBeenCalledWith('# Statistics', 'collection_statistics_report.md', 'text/markdown;charset=utf-8')
  expect(close).toHaveBeenCalledTimes(2)
})

it.each([true, false])('removes its temporary clipboard field when copying returns %s', succeeds => {
  const original = document.execCommand
  document.execCommand = vi.fn(() => {
    expect(document.querySelector('textarea')).toHaveValue('# Statistics')
    return succeeds
  })
  try {
    const { onShowToast } = setup()
    fireEvent.click(screen.getByRole('button', { name: 'Copy statistics as Markdown' }))
    expect(document.execCommand).toHaveBeenCalledWith('copy')
    expect(document.querySelector('textarea')).toBeNull()
    expect(onShowToast).toHaveBeenCalledWith(
      succeeds ? 'Statistics copied as Markdown.' : 'Could not export statistics.',
      succeeds ? 'success' : 'danger',
    )
  } finally {
    document.execCommand = original
  }
})
