import { cleanup, fireEvent, render, screen } from '@testing-library/vue'
import { afterEach, expect, it } from 'vitest'
import CountryFlag from './CountryFlag.vue'

afterEach(cleanup)

it('uses the shared country code and flag image with an emoji fallback on load failure', async () => {
  render(CountryFlag, { props: { countryName: 'Brazil' } })

  const image = screen.getByRole('img', { name: 'Brazil flag' })
  expect(image).toHaveAttribute('src', 'https://flagcdn.com/w40/br.png')
  expect(image).toHaveStyle({ width: '20px', height: '15px' })

  await fireEvent.error(image)
  expect(screen.getByTestId('country-flag')).toHaveTextContent('🇧🇷')
  expect(screen.queryByRole('img', { name: 'Brazil flag' })).not.toBeInTheDocument()
})

it('renders the fallback when a country has no flag code and nothing without a country', async () => {
  const { rerender } = render(CountryFlag, { props: { countryName: 'Atlantis' } })
  expect(screen.getByTestId('country-flag')).toHaveAttribute('title', 'No code for Atlantis')

  await rerender({ countryName: '' })
  expect(screen.queryByTestId('country-flag')).not.toBeInTheDocument()
})
