import { createPinia } from 'pinia'
import { cleanup, fireEvent, render, screen } from '@testing-library/vue'
import { afterEach, expect, it, vi } from 'vitest'
import App from './App.vue'

afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.unstubAllGlobals()
})

it('applies the saved theme and shows a searchable collection from SQLite', async () => {
  localStorage.setItem('books_library_theme', 'light')
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({
      books: [{ id: 1, title: 'São Paulo', author: 'Example Writer' }],
      revision: 'initial', mappings: { geoscheme: {}, aliases: {} },
    }),
  }))
  render(App, { global: { plugins: [createPinia()] } })
  expect(await screen.findByText('São Paulo — Example Writer')).toBeVisible()
  expect(document.documentElement.dataset.bsTheme).toBe('light')
  const search = screen.getByRole('searchbox', { name: 'Search collection' })
  await fireEvent.update(search, 'sao')
  expect(screen.getByText('São Paulo — Example Writer')).toBeVisible()
  await fireEvent.update(search, 'missing')
  expect(screen.getByText('No matching works')).toBeVisible()
})
