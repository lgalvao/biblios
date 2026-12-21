import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import WorldMap from '../WorldMap'

function setup() {
  const onCountryClick = vi.fn()
  const onBackgroundClick = vi.fn()
  render(<WorldMap books={[{ country: 'Brazil' }, { country: 'Brazil' }, { country: 'France' }, { country: '' }]}
    selectedCountry="France" onCountryClick={onCountryClick} onBackgroundClick={onBackgroundClick} />)
  const map = screen.getByLabelText('World map')
  vi.spyOn(map, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 800, height: 400 })
  return { map, onCountryClick, onBackgroundClick }
}

it('labels represented countries and distinguishes country clicks from map background clicks', () => {
  const { map, onCountryClick, onBackgroundClick } = setup()
  const brazil = screen.getByLabelText('Brazil · 2 works')
  expect(screen.getByLabelText('France · 1 work')).toHaveClass('selected')
  fireEvent.click(brazil.querySelector('path'), { clientX: 40 })
  expect(onCountryClick).toHaveBeenCalledWith(brazil.dataset.code, 40)
  expect(onBackgroundClick).not.toHaveBeenCalled()
  fireEvent.click(map)
  expect(onBackgroundClick).toHaveBeenCalledOnce()
})

it('zooms around the pointer, pans while zoomed, and resets the view', () => {
  const { map, onBackgroundClick } = setup()
  const initial = map.getAttribute('viewBox')
  fireEvent.click(screen.getByTitle('Zoom In'))
  expect(map.getAttribute('viewBox')).not.toBe(initial)
  fireEvent.click(screen.getByTitle('Zoom Out'))
  expect(map.getAttribute('viewBox')).toBe(initial)

  fireEvent.wheel(map, { ctrlKey: true, deltaY: -1, clientX: 400, clientY: 200 })
  expect(map.getAttribute('viewBox')).not.toBe(initial)
  const zoomed = map.getAttribute('viewBox')
  map.setPointerCapture = vi.fn()
  fireEvent.pointerDown(map, { isPrimary: true, button: 0, clientX: 300, clientY: 200 })
  fireEvent.pointerMove(map, { isPrimary: true, clientX: 302, clientY: 200 })
  expect(map.getAttribute('viewBox')).toBe(zoomed)
  fireEvent.pointerMove(map, { isPrimary: true, pointerId: 1, clientX: 350, clientY: 210 })
  expect(map.setPointerCapture).toHaveBeenCalledWith(1)
  expect(map.getAttribute('viewBox')).not.toBe(zoomed)
  fireEvent.pointerUp(map)
  fireEvent.click(map)
  expect(onBackgroundClick).not.toHaveBeenCalled()
  fireEvent.click(screen.getByTitle('Reset View'))
  expect(map.getAttribute('viewBox')).toBe(initial)
})
