import { geoEqualEarth, geoPath } from 'd3-geo'
import { feature, neighbors } from 'topojson-client'
import atlas from '../data/atlas.topo.json' with { type: 'json' }

export const palette = ['sage', 'clay', 'blue', 'sand', 'iris']

// Highest saturation first. Stable input order breaks ties independently of the collection.
export function colorBorders(graph) {
  const colors = Array(graph.length).fill(-1)
  const used = palette.map(() => 0)
  const remaining = new Set(graph.keys())
  const forbidden = graph.map(() => new Set())
  while (remaining.size) {
    let next
    for (const i of remaining) {
      if (next === undefined || forbidden[i].size > forbidden[next].size ||
          (forbidden[i].size === forbidden[next].size && graph[i].length > graph[next].length)) next = i
    }
    const available = [...used.keys()].filter(c => !forbidden[next].has(c))
    const color = available.sort((a, b) => used[a] - used[b])[0]
    if (color === undefined) throw new Error('Atlas palette exhausted')
    colors[next] = color
    used[color]++
    remaining.delete(next)
    for (const neighbor of graph[next]) forbidden[neighbor].add(color)
  }
  return colors.map(c => palette[c])
}

export const width = 1000
export const height = 500
const countries = atlas.objects.countries
export const borders = neighbors(countries.geometries)
const colors = colorBorders(borders)
const geojson = feature(atlas, countries)
export const projection = geoEqualEarth().fitExtent([[8, 8], [width - 8, height - 8]], geojson)
const path = geoPath(projection).digits(2)
export const shapes = geojson.features.map((country, i) => ({
  code: country.id, name: country.properties.name, color: colors[i],
  d: path(country), point: path.area(country) < 3 ? path.centroid(country) : null
}))
