import atlas from '../data/atlas.topo.json' with { type: 'json' }
import { collectionCountry } from '../utils/collection.js'
import { getCountryCode } from '../utils/geography.js'

const units = atlas.objects.countries.geometries
const names = new Map(units.map(unit => [unit.id, unit.properties.name]))
const codes = new Map(units.map(unit => [unit.properties.name.toLowerCase(), unit.id]))

const aliases = {
  "Antigua and Barbuda": "ag",
  "Cape Verde": "cv",
  "Faroe Islands": "fo",
  "St. Lucia": "lc",
  "Antigua": "ag",
  "Astec Empire": "mx",
  "Bosnia": "ba",
  "Brunei": "bn",
  "Burma": "mm",
  "Congo": "cg",
  "Congo-Brazzaville": "cg",
  "Czechia": "cz",
  "DR Congo": "cd",
  "Congo DRC": "cd",
  "England": "gb",
  "Eswatini": "sz",
  "Falkland Islands": "fk",
  "French Canada": "ca",
  "Gambia": "gm",
  "Guinea Bissau": "gw",
  "Haiti / United States": "us",
  "Ivory Coast": "ci",
  "Cote d'Ivoire": "ci",
  "Korea": "kr",
  "Laos": "la",
  "Lybia": "ly",
  "Líbia": "ly",
  "Myanmar/Burma": "mm",
  "North Korea": "kp",
  "Northern Ireland": "gb",
  "Palestine": "ps",
  "Russia": "ru",
  "Scotland": "gb",
  "South Korea": "kr",
  "Svalbard": "no",
  "Tahiti": "pf",
  "Trinidad": "tt",
  "USA": "us",
  "UK": "gb",
  "United Kingdom of Great Britain and Northern Ireland": "gb",
  "Wales": "gb",
  "Índia": "in"
};

export function mapCode(country) {
  const name = collectionCountry(country)
  return aliases[name] || codes.get(name.toLowerCase()) || getCountryCode(name).toLowerCase()
}

export function mapCountry(code, current, catalog) {
  for (const source of [current, catalog]) {
    const primary = collectionCountry(names.get(code))
    if (source.has(primary)) return primary
    for (const name of source.keys()) {
      if (mapCode(name) === code) return name
    }
  }
  return collectionCountry(names.get(code) || code)
}
