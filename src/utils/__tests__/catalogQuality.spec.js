import { expect, it } from 'vitest'
import { workKey } from '../catalogKeys'
import { getCountryCode, getGeoInfo } from '../geography'

it('matches typography without conflating different authors or stripping accents', () => {
  const key = author => workKey({ title: 'The  Hostage', author })
  expect(key('Zayd Mutee’ Dammaj')).toBe(key('Zayd Mutee Dammaj'))
  expect(key("O'Brien")).toBe(key('O’Brien'))
  expect(key('Álvaro')).not.toBe(key('Alvaro'))
  expect(key('Sophocles')).not.toBe(key('Jean Anouilh'))
})

it.each([
  ['Congo DRC', 'Middle Africa', 'CD'],
  ['Burma', 'South-Eastern Asia', 'MM'],
  ['Faroe Islands', 'Northern Europe', 'FO'],
  ['Ivory Coast', 'Western Africa', 'CI'],
  ['Cape Verde', 'Western Africa', 'CV']
])('resolves %s consistently in the Atlas and flags', (country, region, code) => {
  expect(getGeoInfo(country).region).toBe(region)
  expect(getCountryCode(country)).toBe(code)
})

it('does not use the first country for an ambiguous fragment', () => {
  expect(getGeoInfo('land')).toEqual({ region: '', continent: '' })
  expect(getGeoInfo('Not Brazil')).toEqual({ region: '', continent: '' })
})
