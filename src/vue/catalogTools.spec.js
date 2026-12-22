import { createPinia } from 'pinia'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/vue'
import { afterEach, expect, it, vi } from 'vitest'
import { downloadCsv, downloadText, downloadWorksCsv } from '../utils/downloadText.js'
import { exportStatsPDF } from '../utils/statsGenerator.js'
import App from './App.vue'

vi.mock('../utils/downloadText.js')
vi.mock('../utils/statsGenerator.js', async importOriginal => ({
  ...await importOriginal(),
  exportStatsPDF: vi.fn(),
}))

const book = {
  id: 5, title: 'Example export', author: 'Writer', year: '1900', country: 'Brazil',
  region: 'South America', continent: 'South America', originalLanguage: 'Portuguese',
  category: 'Stories', pages: 100, description: '', tags: [], read: false,
}

afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.clearAllMocks()
})

async function setup() {
  const request = vi.fn().mockResolvedValueOnce({
    ok: true,
    json: async () => ({ books: [book], revision: 'before', mappings: { aliases: {}, geoscheme: {} } }),
  })
  vi.stubGlobal('fetch', request)
  render(App, { global: { plugins: [createPinia()] } })
  await screen.findByRole('button', { name: book.title, exact: true })
  return request
}

it('passes the current collection scope to each download and reports clipboard outcomes', async () => {
  await setup()
  async function action(name) {
    await fireEvent.click(screen.getByText('Export', { exact: true }))
    await fireEvent.click(screen.getByRole('button', { name, exact: true }))
  }
  await fireEvent.update(screen.getByLabelText('Search collection'), 'Example')
  await action('CSV')
  expect(downloadWorksCsv).toHaveBeenCalledWith([book], 'library_filtered.csv')
  await action('Download Markdown list')
  expect(downloadText).toHaveBeenCalledWith(expect.stringContaining(book.title), 'library_filtered.md', expect.any(String))
  await action('Statistics as Markdown')
  expect(downloadText).toHaveBeenCalledWith(expect.stringContaining('Current results'), 'collection_statistics_report.md', expect.any(String))
  await action('Statistics as PDF')
  expect(exportStatsPDF).toHaveBeenCalledWith([book], null, 'Current results', ['Search (title or author): Example'])

  const copy = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error())
  vi.stubGlobal('navigator', { clipboard: { writeText: copy } })
  await action('Copy Markdown list')
  expect(await screen.findByText('Copied as Markdown.')).toBeVisible()
  await action('Copy statistics as Markdown')
  expect(await screen.findByText('Could not export the collection.')).toBeVisible()
})

it('reviews and applies only populated CSV fields and exports the full catalog', async () => {
  const request = await setup()
  await fireEvent.click(screen.getByLabelText('Settings'))
  await fireEvent.click(screen.getByRole('button', { name: 'Use light theme' }))
  expect(document.documentElement.dataset.bsTheme).toBe('light')
  await fireEvent.click(screen.getByRole('button', { name: 'Export full catalog CSV' }))
  expect(downloadCsv).toHaveBeenCalledWith(expect.stringContaining(book.title), 'biblios_catalog.csv')
  await fireEvent.click(screen.getByLabelText('Settings'))
  await fireEvent.click(screen.getByRole('button', { name: 'Update works from CSV' }))
  const input = screen.getByLabelText('Choose CSV updates')
  const upload = text => fireEvent.change(input, { target: { files: [{ name: 'updates.csv', text }] } })
  await upload(async () => { throw new Error() })
  const review = () => within(screen.getByRole('dialog', { name: 'Review CSV updates' }))
  expect(await review().findByRole('alert')).toHaveTextContent('Could not read this CSV.')
  await fireEvent.click(review().getByRole('button', { name: 'Cancel' }))

  await upload(async () => 'Title,Author\nExample export,Writer')
  expect(await review().findByRole('alert')).toHaveTextContent('Missing ID.')
  await fireEvent.click(review().getByRole('button', { name: 'Cancel' }))

  await upload(async () => 'ID,Pages,Author\n5,150,')
  expect(await review().findByText('150', { exact: true })).toBeVisible()
  request.mockResolvedValueOnce({ ok: true, json: async () => ({ revision: 'after' }) })
  await fireEvent.click(review().getByRole('button', { name: 'Apply updates' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(JSON.parse(request.mock.calls[1][1].body)).toMatchObject({
    action: 'csvEdit', revision: 'before', books: [{ id: 5, pages: 150, author: 'Writer' }],
  })
})
