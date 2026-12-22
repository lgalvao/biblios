import { cleanup, fireEvent, render, screen, within } from '@testing-library/vue'
import { afterEach, expect, it } from 'vitest'
import CsvReview from './CsvReview.vue'

afterEach(cleanup)

it('keeps a failed CSV preview open and emits a reload request', async () => {
  const preview = {
    name: 'updates.csv', errors: [], loading: false,
    updates: [{ book: { id: 4, pages: 160 }, title: 'Updated work', changes: [{ field: 'pages', before: 120, after: 160 }] }],
  }
  const view = render(CsvReview, { props: { preview, saveError: true } })
  const dialog = screen.getByRole('dialog', { name: 'Review CSV updates' })
  const review = within(dialog)
  expect(review.getByRole('alert')).toHaveTextContent('Could not apply this CSV')
  expect(review.getByRole('button', { name: 'Apply updates' })).toBeDisabled()
  await fireEvent.click(review.getByRole('button', { name: 'Reload collection' }))
  expect(view.emitted('reload')).toEqual([[]])
  expect(screen.getByRole('dialog', { name: 'Review CSV updates' })).toBeVisible()
})
