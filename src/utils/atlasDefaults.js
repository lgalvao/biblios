import seed from '../data/region-mapping.json' with { type: 'json' }

export const additionalAliases = {
  'ivory coast': "Cote d'Ivoire",
  "côte d'ivoire": "Cote d'Ivoire",
  'cape verde': 'Cabo Verde',
  'united states of america': 'USA',
  'united states': 'USA',
  'congo drc': 'DR Congo',
  'faroe islands': 'Faeroe Islands',
  'burma': 'Myanmar',
  'trinidad': 'Trinidad and Tobago',
  'antigua': 'Antigua and Barbuda'
}

export const defaultAliases = { ...seed.aliases, ...additionalAliases }
export const continentMap = {
  AF: 'Africa', SA: 'South America', NA: 'North America',
  AS: 'Asia', EU: 'Europe', OC: 'Oceania'
}
