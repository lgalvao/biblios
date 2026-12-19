import { it, expect } from 'vitest'
import { geoArea, geoPath } from 'd3-geo'
import { feature } from 'topojson-client'
import atlas from '../../data/atlas.topo.json'
import { borders, palette, projection, shapes } from '../atlasGeometry'
import { mapCode, mapCountry } from '../../components/worldMapData'

it('assigns different colors across every shared border', () => {
  const codes = shapes.map(s => s.code)
  expect(new Set(codes).size).toBe(codes.length)
  expect(borders[codes.indexOf('br')].map(i => codes[i])).toContain('ar')
  for (const [i, shape] of shapes.entries()) {
    expect(shape.d).toBeTruthy()
    expect(palette).toContain(shape.color)
    for (const j of borders[i]) expect(shape.color).not.toBe(shapes[j].color)
  }
})

it('preserves relative surface area at high and low latitudes', () => {
  const projected = geoPath(projection)
  const ratios = ['br', 'ca', 'gl', 'ru'].map(code => {
    const country = feature(atlas, atlas.objects.countries.geometries.find(g => g.id === code))
    return projected.area(country) / geoArea(country)
  })
  expect(Math.max(...ratios) / Math.min(...ratios)).toBeLessThan(1.001)
})

it('preserves island identities and resolves available labels before unmatched names', () => {
  const collection = new Map(['Greenland', 'Denmark', 'Martinique', 'Guadeloupe', 'UK'].map(n => [n, []]))
  for (const name of collection.keys()) {
    const code = mapCode(name)
    expect(shapes.some(shape => shape.code === code)).toBe(true)
    expect(mapCountry(code, new Map(), collection)).toBe(name)
  }
})
