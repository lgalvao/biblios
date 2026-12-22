import { cleanup, fireEvent, render, screen } from '@testing-library/vue'
import { afterEach, expect, it, vi } from 'vitest'
import WorldMapView from './WorldMapView.vue'

function setup() {
  const onCountryClick = vi.fn()
  const onBackgroundClick = vi.fn()
  render(WorldMapView, {
    props: {
      books: [{ country: 'Brazil' }, { country: 'Brazil' }, { country: 'France' }, { country: 'Unknown Place' }],
      selectedCountry: 'France',
      onCountryClick,
      onBackgroundClick,
    },
  })
  const map = screen.getByLabelText('World map')
  vi.spyOn(map, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 800, height: 400 })
  return { map, onCountryClick, onBackgroundClick }
}

afterEach(cleanup)

it('labels represented countries and distinguishes country input from the map background', async () => {
  const { map, onCountryClick, onBackgroundClick } = setup()
  const brazil = screen.getByRole('button', { name: 'Brazil · 2 works' })
  expect(screen.getByRole('button', { name: 'France · 1 work' })).toHaveClass('selected')
  expect(screen.getByRole('button', { name: 'Italy · 0 works' })).toBeVisible()

  await fireEvent.click(brazil, { clientX: 40 })
  expect(onCountryClick).toHaveBeenCalledWith('br', 40)
  await fireEvent.keyDown(brazil, { key: 'Enter' })
  expect(onCountryClick).toHaveBeenCalledWith('br', undefined)
  await fireEvent.keyDown(brazil, { key: ' ' })
  expect(onCountryClick).toHaveBeenCalledTimes(3)
  await fireEvent.click(map)
  expect(onBackgroundClick).toHaveBeenCalledOnce()
})

it('zooms around the pointer, pans the map and resets its viewport', async () => {
  const { map, onBackgroundClick } = setup()
  const initial = map.getAttribute('viewBox')
  await fireEvent.click(screen.getByRole('button', { name: 'Zoom in map' }))
  expect(map.getAttribute('viewBox')).not.toBe(initial)
  await fireEvent.click(screen.getByRole('button', { name: 'Zoom out map' }))
  await fireEvent.click(screen.getByRole('button', { name: 'Reset map view' }))
  expect(map.getAttribute('viewBox')).toBe(initial)

  await fireEvent.wheel(map, { ctrlKey: true, deltaY: -1, clientX: 400, clientY: 200 })
  const zoomed = map.getAttribute('viewBox')
  expect(zoomed).not.toBe(initial)
  map.setPointerCapture = vi.fn()
  await fireEvent.pointerDown(map, { isPrimary: true, button: 0, clientX: 300, clientY: 200 })
  await fireEvent.pointerMove(map, { isPrimary: true, pointerId: 1, clientX: 350, clientY: 210 })
  expect(map.setPointerCapture).toHaveBeenCalledWith(1)
  expect(map.getAttribute('viewBox')).not.toBe(zoomed)
  await fireEvent.pointerUp(map)
  await fireEvent.click(map)
  expect(onBackgroundClick).not.toHaveBeenCalled()
  await fireEvent.click(screen.getByRole('button', { name: 'Reset map view' }))
  expect(map.getAttribute('viewBox')).toBe(initial)
})

it('ignores invalid pointer gestures and wheel zoom while the page can scroll', async () => {
  const { map } = setup()
  const initial = map.getAttribute('viewBox')
  await fireEvent.pointerMove(map, { isPrimary: true, pointerId: 1, clientX: 200, clientY: 200 })
  await fireEvent.pointerDown(map, { isPrimary: false, button: 0, clientX: 200, clientY: 200 })
  await fireEvent.pointerMove(map, { isPrimary: true, pointerId: 1, clientX: 250, clientY: 200 })
  expect(map.getAttribute('viewBox')).toBe(initial)

  await fireEvent.pointerDown(map, { isPrimary: true, button: 0, clientX: 200, clientY: 200 })
  await fireEvent.pointerMove(map, { isPrimary: true, pointerId: 1, clientX: 202, clientY: 200 })
  await fireEvent.pointerUp(map)
  expect(map.getAttribute('viewBox')).toBe(initial)
  await fireEvent.pointerDown(map, { isPrimary: true, button: 0, clientX: 200, clientY: 200 })
  await fireEvent.pointerMove(map, { isPrimary: true, pointerId: 1, clientX: 220, clientY: 200 })
  expect(map.getAttribute('viewBox')).toBe(initial)
  await fireEvent.pointerUp(map)

  const descriptor = Object.getOwnPropertyDescriptor(document.documentElement, 'scrollHeight')
  Object.defineProperty(document.documentElement, 'scrollHeight', {
    configurable: true, value: window.innerHeight + 1,
  })
  await fireEvent.wheel(map, { deltaY: -1, clientX: 400, clientY: 200 })
  expect(map.getAttribute('viewBox')).toBe(initial)
  if (descriptor) Object.defineProperty(document.documentElement, 'scrollHeight', descriptor)
  else delete document.documentElement.scrollHeight
})
