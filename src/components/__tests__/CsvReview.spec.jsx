import { fireEvent, render, screen } from '@testing-library/react'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import CsvReview from '../CsvReview'

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.open = true }
  HTMLDialogElement.prototype.close = function () { this.open = false }
})

afterAll(() => {
  delete HTMLDialogElement.prototype.showModal
  delete HTMLDialogElement.prototype.close
})

const book = { id: 4, title: 'Book', tags: [] }
const preview = {
  name: 'changes.csv',
  errors: [],
  updates: [{ book, title: 'Book', changes: [{ field: 'tags', before: ['old', 'tag'], after: [] }] }],
}

it('shows the current value and the proposed clear before applying', () => {
  const onApply = vi.fn()
  const onClose = vi.fn()
  render(<CsvReview preview={preview} onApply={onApply} onClose={onClose} />)
  expect(screen.getByText('Current: old; tag')).toBeVisible()
  expect(screen.getByText('Clear field')).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: 'Apply updates' }))
  expect(onApply).toHaveBeenCalledWith([book])
  fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }))
  expect(onClose).toHaveBeenCalledOnce()
})

it('blocks applying invalid updates and blocks closing during a save', () => {
  const onClose = vi.fn()
  const { rerender } = render(<CsvReview preview={{ ...preview, errors: ['Unknown ID'] }} onClose={onClose} />)
  expect(screen.getByRole('alert')).toHaveTextContent('Unknown ID')
  expect(screen.getByRole('button', { name: 'Apply updates' })).toBeDisabled()
  rerender(<CsvReview preview={preview} onClose={onClose} saving />)
  expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled()
  expect(screen.getByRole('button', { name: 'Apply updates' })).toBeDisabled()
  fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }))
  expect(onClose).not.toHaveBeenCalled()
})

it('distinguishes reading the file from an empty review', () => {
  const empty = { ...preview, updates: [] }
  const { rerender } = render(<CsvReview preview={{ ...empty, loading: true }} />)
  expect(screen.getByRole('status')).toHaveTextContent('Reading CSV')
  rerender(<CsvReview preview={empty} />)
  expect(screen.getByText('No changes to apply.')).toBeVisible()
  expect(screen.getByRole('button', { name: 'Apply updates' })).toBeDisabled()
})
