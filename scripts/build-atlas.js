// Regenerate offline with node scripts/build-atlas.js <path to downloaded GeoJSON>.
import process from 'node:process'
import { readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { topology } from 'topojson-server'
import { mergeArcs } from 'topojson-client'

const source = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_50m_admin_0_map_units.geojson'
const bytes = process.argv[2] ? await readFile(process.argv[2]) : new Uint8Array(await (await fetch(source)).arrayBuffer())
if (createHash('sha256').update(bytes).digest('hex') !== 'b8d421aca6e9e08e8cdf09cc26af111cc3e0deba4fe915611d58ade71e8a4db0') {
  throw new Error('Unexpected Natural Earth source. Check the version and map units before rebuilding.')
}
const units = JSON.parse(new TextDecoder().decode(bytes)).features
const features = units.filter(f => f.properties.ISO_A2_EH !== 'AQ').map(({ geometry, properties: p }) => ({
  type: 'Feature', geometry,
  id: (p.ISO_A2_EH === '-99' ? p.GU_A3 : p.ISO_A2_EH).toLowerCase(),
  properties: { name: p.NAME_LONG }
}))
const atlas = topology({ countries: { type: 'FeatureCollection', features } }, 100000)
const countries = atlas.objects.countries
const byCode = Map.groupBy(countries.geometries, g => g.id)
const names = new Intl.DisplayNames('en', { type: 'region' })
countries.geometries = [...byCode].map(([id, parts]) => ({
  ...mergeArcs(atlas, parts), id,
  properties: { name: parts.length > 1 ? names.of(id.toUpperCase()) : parts[0].properties.name }
})).sort((a, b) => a.id.localeCompare(b.id))
await writeFile(new URL('../src/data/atlas.topo.json', import.meta.url), JSON.stringify(atlas) + '\n')
