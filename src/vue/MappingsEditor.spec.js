import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/vue'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import MappingsEditor from './MappingsEditor.vue'
import { useLibraryStore } from './libraryStore.js'

vi.mock('./libraryStore.js', () => ({ useLibraryStore: vi.fn() }))

const mappingData = {
  geoscheme: {
    EU: [{ 'Northern Europe': ['Norway', 'Sweden'] }, { 'Western Europe': ['France'] }],
    AS: [{ 'East Asia': ['Japan'] }],
  },
  aliases: { se: 'Sweden', no: 'Norway' },
}

const saveMappings = vi.fn()

beforeEach(() => {
  saveMappings.mockReset().mockResolvedValue(true)
  useLibraryStore.mockReturnValue({ saveMappings, syncStatus: 'synced' })
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => structuredClone(mappingData) }))
  vi.spyOn(window, 'alert').mockImplementation(() => {})
  vi.spyOn(window, 'confirm').mockReturnValue(true)
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

async function openEditor() {
  render(MappingsEditor)
  await screen.findByRole('button', { name: 'EU' })
}

it('loads regions and aliases and selects the first region of the active continent', async () => {
  await openEditor()
  expect(screen.getByRole('button', { name: 'EU' })).toHaveAttribute('aria-pressed', 'true')
  expect(screen.getByText('Northern Europe')).toBeVisible()
  expect(screen.getByText('Sweden')).toBeVisible()
  expect(screen.getByText('Norway')).toBeVisible()
  expect(screen.getByText('"se"')).toBeVisible()
})

it('shows the latest saved mapping snapshot and requires review before retrying', async () => {
  render(MappingsEditor, { props: {
    requiresReview: true, reviewVersion: 1, savedMappings: mappingData,
  } })
  await screen.findByRole('button', { name: 'EU' })
  const save = screen.getByRole('button', { name: 'Save Mappings' })
  expect(save).toBeDisabled()
  await fireEvent.click(screen.getByText('Latest saved mapping snapshot'))
  expect(screen.getByTestId('saved-mapping-snapshot')).toHaveTextContent('"se": "Sweden"')
  await fireEvent.click(screen.getByRole('checkbox', {
    name: 'I reviewed the saved snapshot and want to keep these pending changes.',
  }))
  expect(save).toBeEnabled()
  await fireEvent.click(save)
  expect(saveMappings).toHaveBeenCalledWith({ geoscheme: mappingData.geoscheme, aliases: mappingData.aliases })
})

it('adds and renames regions and countries, including alias targets', async () => {
  await openEditor()
  await fireEvent.click(screen.getByRole('button', { name: 'Edit region Northern Europe' }))
  await fireEvent.update(screen.getByRole('textbox', { name: 'Rename region' }), 'Nordic Region')
  await fireEvent.click(screen.getByRole('button', { name: 'Save region name' }))
  expect(screen.getByText('Nordic Region')).toBeVisible()

  await fireEvent.click(screen.getByRole('button', { name: 'Edit country Sweden' }))
  await fireEvent.update(screen.getByRole('textbox', { name: 'Rename Sweden' }), 'Sverige')
  await fireEvent.click(screen.getByRole('button', { name: 'Save country name' }))
  expect(screen.getByText('Sverige')).toBeVisible()
  expect(screen.getByText('→ Sverige')).toBeVisible()

  await fireEvent.update(screen.getByRole('textbox', { name: 'New region name' }), 'Empty Region')
  await fireEvent.click(screen.getAllByRole('button', { name: 'Add', exact: true })[0])
  expect(screen.getByText('Empty Region')).toBeVisible()
  await fireEvent.update(screen.getByRole('textbox', { name: 'New country name' }), 'Gothland')
  await fireEvent.click(screen.getAllByRole('button', { name: 'Add', exact: true })[1])
  expect(screen.getByText('Gothland')).toBeVisible()
})

it('rejects duplicate region, country and alias names', async () => {
  await openEditor()
  await fireEvent.update(screen.getByRole('textbox', { name: 'New region name' }), 'northern europe')
  await fireEvent.click(screen.getAllByRole('button', { name: 'Add', exact: true })[0])
  expect(window.alert).toHaveBeenCalledWith(expect.stringContaining('already exists'))

  await fireEvent.update(screen.getByRole('textbox', { name: 'New country name' }), 'sweden')
  await fireEvent.click(screen.getAllByRole('button', { name: 'Add', exact: true })[1])
  expect(window.alert).toHaveBeenCalledWith(expect.stringContaining('already exists'))

  await fireEvent.update(screen.getByRole('textbox', { name: 'Alias' }), 'se')
  await fireEvent.update(screen.getByRole('combobox', { name: 'Official country' }), 'Sweden')
  await fireEvent.click(screen.getByRole('button', { name: 'Add alias' }))
  expect(window.alert).toHaveBeenCalledWith(expect.stringContaining('already exists'))
})

it('moves countries across continents and deletes empty regions and aliases', async () => {
  await openEditor()
  await fireEvent.click(screen.getByRole('button', { name: 'Edit region Northern Europe' }))
  await fireEvent.update(screen.getByRole('textbox', { name: 'Rename region' }), 'Scandinavia')
  await fireEvent.click(screen.getByRole('button', { name: 'Save region name' }))
  const sweden = screen.getByRole('combobox', { name: 'Move Sweden to region' })
  await fireEvent.update(sweden, 'East Asia')
  expect(screen.queryByText('Sweden')).toBeNull()
  await fireEvent.click(screen.getByRole('button', { name: 'AS' }))
  expect(screen.getByText('Sweden')).toBeVisible()
  expect(screen.getByText('Japan')).toBeVisible()

  await fireEvent.click(screen.getByRole('button', { name: 'EU' }))
  await fireEvent.update(screen.getByRole('textbox', { name: 'New region name' }), 'Empty Region')
  await fireEvent.click(screen.getAllByRole('button', { name: 'Add', exact: true })[0])
  await fireEvent.click(screen.getByRole('button', { name: 'Delete region Empty Region' }))
  expect(window.confirm).toHaveBeenCalled()
  expect(screen.queryByText('Empty Region')).toBeNull()
  await fireEvent.click(screen.getByRole('button', { name: 'Delete alias se' }))
  expect(screen.queryByText('"se"')).toBeNull()
})

it('searches aliases and saves the edited mappings through the library store', async () => {
  const onSuccess = vi.fn()
  render(MappingsEditor, { props: { onSyncSuccess: onSuccess } })
  await screen.findByRole('button', { name: 'EU' })
  await fireEvent.update(screen.getByRole('searchbox', { name: 'Search aliases' }), 'missing')
  expect(screen.getByText('No aliases match your search.')).toBeVisible()
  await fireEvent.update(screen.getByRole('searchbox', { name: 'Search aliases' }), 'se')
  expect(screen.getByText('"se"')).toBeVisible()

  await fireEvent.update(screen.getByRole('textbox', { name: 'New region name' }), 'Nordic Region')
  await fireEvent.click(screen.getAllByRole('button', { name: 'Add', exact: true })[0])
  await fireEvent.click(screen.getByRole('button', { name: 'Save Mappings' }))
  await waitFor(() => expect(onSuccess).toHaveBeenCalledOnce())
  expect(saveMappings).toHaveBeenCalledWith(expect.objectContaining({
    geoscheme: expect.objectContaining({ EU: expect.arrayContaining([expect.objectContaining({ 'Nordic Region': [] })]) }),
    aliases: mappingData.aliases,
  }))
})

it('reports failed saves and can restore the default mapping data', async () => {
  saveMappings.mockResolvedValue(false)
  const onError = vi.fn()
  render(MappingsEditor, { props: { onSyncError: onError } })
  await screen.findByRole('button', { name: 'EU' })
  await fireEvent.click(screen.getByRole('button', { name: 'Save Mappings' }))
  await waitFor(() => expect(onError).toHaveBeenCalledOnce())

  vi.mocked(window.confirm).mockReturnValueOnce(false)
  await fireEvent.click(screen.getByRole('button', { name: 'Reset Defaults' }))
  expect(screen.getByText('Northern Europe')).toBeVisible()
})

it('uses the bundled defaults when the regions API cannot load', async () => {
  vi.mocked(fetch).mockRejectedValueOnce(new Error('Offline'))
  await openEditor()
  expect(screen.getByText('Western Europe')).toBeVisible()
  expect(within(screen.getByRole('group', { name: 'Continents' })).getByRole('button', { name: 'EU' })).toBeVisible()
})

it('ignores empty mapping inputs and protects populated or canceled deletions', async () => {
  await openEditor()

  await fireEvent.click(screen.getAllByRole('button', { name: 'Add', exact: true })[0])
  expect(screen.getAllByText('Northern Europe')).toHaveLength(1)
  await fireEvent.click(screen.getByRole('button', { name: 'Edit region Northern Europe' }))
  await fireEvent.click(screen.getByRole('button', { name: 'Save region name' }))
  expect(screen.getByText('Northern Europe')).toBeVisible()

  await fireEvent.click(screen.getByRole('button', { name: 'Delete region Northern Europe' }))
  expect(window.alert).toHaveBeenCalledWith(expect.stringContaining('because it contains countries'))
  expect(screen.getByText('Northern Europe')).toBeVisible()

  await fireEvent.click(screen.getAllByRole('button', { name: 'Add', exact: true })[1])
  expect(screen.getByText('Sweden')).toBeVisible()
  await fireEvent.click(screen.getByRole('button', { name: 'Add alias' }))
  expect(screen.getByText('"se"')).toBeVisible()

  vi.mocked(window.confirm).mockReturnValueOnce(false)
  await fireEvent.update(screen.getByRole('textbox', { name: 'New region name' }), 'Temporary Region')
  await fireEvent.click(screen.getAllByRole('button', { name: 'Add', exact: true })[0])
  await fireEvent.click(screen.getByRole('button', { name: 'Delete region Temporary Region' }))
  expect(screen.getByText('Temporary Region')).toBeVisible()

  await fireEvent.click(screen.getByTestId('mapping-region-Northern Europe'))
  vi.mocked(window.confirm).mockReturnValueOnce(false)
  await fireEvent.click(screen.getByRole('button', { name: 'Remove country Sweden' }))
  expect(screen.getByText('Sweden')).toBeVisible()

  vi.mocked(window.confirm).mockReturnValueOnce(true)
  await fireEvent.click(screen.getByTestId('delete-country-Sweden'))
  expect(screen.queryByTestId('delete-country-Sweden')).toBeNull()
})
