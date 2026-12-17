import geoscheme from '../../un-geoscheme-subregions-countries.json' with { type: 'json' };
import { defaultAliases, continentMap } from './atlasDefaults.js'
export { continentMap }

// Pré-processa o geoscheme para um mapa de busca rápida
export const countryToRegionMap = Object.create(null);
export const countryAliases = Object.create(null);
export const allCountries = [];
export const allRegions = [];
export const allContinents = [];

export const updateGeoschemeData = (customGeoscheme, customAliases) => {
  // Clear existing items keeping references
  Object.keys(countryToRegionMap).forEach(key => delete countryToRegionMap[key]);
  Object.keys(countryAliases).forEach(key => delete countryAliases[key]);
  allCountries.length = 0;
  allRegions.length = 0;
  allContinents.length = 0;

  if (customAliases) {
    Object.assign(countryAliases, customAliases);
  }

  if (customGeoscheme) {
    Object.entries(customGeoscheme).forEach(([continentCode, regions]) => {
      regions.forEach(regionObj => {
        Object.entries(regionObj).forEach(([regionName, countries]) => {
          countries.forEach(country => {
            let continent = regionName === 'Central America' ? 'Central America' : continentMap[continentCode];
            if (country.toLowerCase() === 'mexico') {
              continent = 'North America';
            }
            countryToRegionMap[country.toLowerCase()] = {
              region: regionName,
              continent: continent
            };
            if (!allCountries.includes(country)) {
              allCountries.push(country);
            }
            if (!allRegions.includes(regionName)) {
              allRegions.push(regionName);
            }
          });
        });
      });
      const continentName = continentMap[continentCode] || continentCode;
      if (!allContinents.includes(continentName)) {
        allContinents.push(continentName);
      }
    });

    if (!allContinents.includes('Central America')) {
      allContinents.push('Central America');
    }

    allCountries.sort();
    allRegions.sort();
    allContinents.sort();
  }
};

// Initialize default mapping dynamically
updateGeoschemeData(geoscheme, defaultAliases);


export const getGeoInfo = (countryName) => {
  if (!countryName) return { region: '', continent: '' };
  const name = countryName.toLowerCase().trim();
  const normalizedName = countryAliases[name] || name;

  const key = normalizedName.toLowerCase().trim();
  if (countryToRegionMap[key]) return countryToRegionMap[key];

  // Partial names are safe only when every candidate has the same geography.
  const matches = key.length < 3 ? [] : Object.entries(countryToRegionMap)
    .filter(([country]) => country.includes(key)).map(([, geo]) => geo);
  if (matches.length && matches.every(geo =>
    geo.region === matches[0].region && geo.continent === matches[0].continent)) return matches[0];
  return { region: '', continent: '' };
};

const countryToCode = {
  'dr congo': 'CD',
  'myanmar': 'MM',
  'afghanistan': 'AF',
  'albania': 'AL',
  'algeria': 'DZ',
  'angola': 'AO',
  'antigua': 'AG',
  'antigua and barbuda': 'AG',
  'argentina': 'AR',
  'armenia': 'AM',
  'australia': 'AU',
  'austria': 'AT',
  'azerbaijan': 'AZ',
  'bangladesh': 'BD',
  'barbados': 'BB',
  'belarus': 'BY',
  'belgium': 'BE',
  'benin': 'BJ',
  'bolivia': 'BO',
  'bolivia (plurinational state of)': 'BO',
  'bosnia': 'BA',
  'bosnia and herzegovina': 'BA',
  'botswana': 'BW',
  'brazil': 'BR',
  'brasil': 'BR',
  'bulgaria': 'BG',
  'burkina faso': 'BF',
  'burma': 'MM',
  'burundi': 'BI',
  'cambodia': 'KH',
  'cameroon': 'CM',
  'canada': 'CA',
  'cape verde': 'CV',
  'cabo verde': 'CV',
  'chile': 'CL',
  'china': 'CN',
  'china, hong kong special administrative region': 'HK',
  'china, macao special administrative region': 'MO',
  'hong kong': 'HK',
  'macao': 'MO',
  'colombia': 'CO',
  'comoros': 'KM',
  'congo': 'CG',
  'congo drc': 'CD',
  'congo-brazzaville': 'CG',
  'democratic republic of the congo': 'CD',
  'costa rica': 'CR',
  'croatia': 'HR',
  'cuba': 'CU',
  'curacao': 'CW',
  'curaçao': 'CW',
  'cyprus': 'CY',
  'chad': 'TD',
  'czech republic': 'CZ',
  'czechia': 'CZ',
  'denmark': 'DK',
  'djibouti': 'DJ',
  'dominica': 'DM',
  'dominican republic': 'DO',
  'ecuador': 'EC',
  'egypt': 'EG',
  'el salvador': 'SV',
  'equatorial guinea': 'GQ',
  'eritrea': 'ER',
  'estonia': 'EE',
  'ethiopia': 'ET',
  'faroe islands': 'FO',
  'faeroe islands': 'FO',
  'fiji': 'FJ',
  'finland': 'FI',
  'france': 'FR',
  'french guyana': 'GF',
  'french guiana': 'GF',
  'french polynesia': 'PF',
  'gambia': 'GM',
  'gabon': 'GA',
  'central african republic': 'CF',
  'georgia': 'GE',
  'germany': 'DE',
  'ghana': 'GH',
  'greece': 'GR',
  'greenland': 'GL',
  'grenada': 'GD',
  'guadeloupe': 'GP',
  'guatemala': 'GT',
  'guernsey': 'GG',
  'guinea': 'GN',
  'guinea bissau': 'GW',
  'guinea-bissau': 'GW',
  'guyana': 'GY',
  'haiti': 'HT',
  'honduras': 'HN',
  'hungary': 'HU',
  'iceland': 'IS',
  'india': 'IN',
  'indonesia': 'ID',
  'iran': 'IR',
  'iran (islamic republic of)': 'IR',
  'iraq': 'IQ',
  'ireland': 'IE',
  'israel': 'IL',
  'italy': 'IT',
  'ivory coast': 'CI',
  'kuwait': 'KW',
  'liberia': 'LR',
  "cote d'ivoire": 'CI',
  "côte d'ivoire": 'CI',
  'jamaica': 'JM',
  'japan': 'JP',
  'jordan': 'JO',
  'kazakhstan': 'KZ',
  'kenya': 'KE',
  'korea': 'KR',
  'republic of korea': 'KR',
  "democratic people's republic of korea": 'KP',
  'north korea': 'KP',
  'south korea': 'KR',
  'kyrgyzstan': 'KG',
  'laos': 'LA',
  'latvia': 'LV',
  'lebanon': 'LB',
  'lesotho': 'LS',
  'libya': 'LY',
  'lithuania': 'LT',
  'madagascar': 'MG',
  'malaysia': 'MY',
  'mali': 'ML',
  'malta': 'MT',
  'malawi': 'MW',
  'mauritania': 'MR',
  'marshall islands': 'MH',
  'martinique': 'MQ',
  'mauritius': 'MU',
  'mexico': 'MX',
  'moldova': 'MD',
  'republic of moldova': 'MD',
  'mongolia': 'MN',
  'montenegro': 'ME',
  'morocco': 'MA',
  'mozambique': 'MZ',
  'namibia': 'NA',
  'nepal': 'NP',
  'netherlands': 'NL',
  'new caledonia': 'NC',
  'new zealand': 'NZ',
  'nicaragua': 'NI',
  'niger': 'NE',
  'nigeria': 'NG',
  'norway': 'NO',
  'oman': 'OM',
  'pakistan': 'PK',
  'palestine': 'PS',
  'state of palestine': 'PS',
  'panama': 'PA',
  'papua new guinea': 'PG',
  'paraguay': 'PY',
  'peru': 'PE',
  'philippines': 'PH',
  'poland': 'PL',
  'portugal': 'PT',
  'puerto rico': 'PR',
  'qatar': 'QA',
  'reunion': 'RE',
  'réunion': 'RE',
  'romania': 'RO',
  'russia': 'RU',
  'russian federation': 'RU',
  'rwanda': 'RW',
  'samoa': 'WS',
  'saint kitts and nevis': 'KN',
  'saint lucia': 'LC',
  'sao tome and principe': 'ST',
  'são tomé and príncipe': 'ST',
  'saudi arabia': 'SA',
  'senegal': 'SN',
  'serbia': 'RS',
  'sierra leone': 'SL',
  'singapore': 'SG',
  'slovakia': 'SK',
  'slovenia': 'SI',
  'somalia': 'SO',
  'south africa': 'ZA',
  'south sudan': 'SS',
  'spain': 'ES',
  'sri lanka': 'LK',
  'sudan': 'SD',
  'suriname': 'SR',
  'sweden': 'SE',
  'switzerland': 'CH',
  'syria': 'SY',
  'syrian arab republic': 'SY',
  'tahiti': 'PF',
  'taiwan': 'TW',
  'tajikistan': 'TJ',
  'tanzania': 'TZ',
  'united republic of tanzania': 'TZ',
  'thailand': 'TH',
  'the former yugoslav republic of macedonia': 'MK',
  'macedonia': 'MK',
  'north macedonia': 'MK',
  'timor-leste': 'TL',
  'belize': 'BZ',
  'bhutan': 'BT',
  'togo': 'TG',
  'tonga': 'TO',
  'trinidad': 'TT',
  'trinidad and tobago': 'TT',
  'tunisia': 'TN',
  'turkey': 'TR',
  'united arab emirates': 'AE',
  'usa': 'US',
  'united states': 'US',
  'united states of america': 'US',
  'united kingdom': 'GB',
  'united kingdom of great britain and northern ireland': 'GB',
  'uk': 'GB',
  'uganda': 'UG',
  'ukraine': 'UA',
  'uruguay': 'UY',
  'uzbekistan': 'UZ',
  'venezuela': 'VE',
  'venezuela (bolivarian republic of)': 'VE',
  'vietnam': 'VN',
  'viet nam': 'VN',
  'yemen': 'YE',
  'zambia': 'ZM',
  'zimbabwe': 'ZW'
};

const specialFlags = {
  'england': 'gb-eng',
  'scotland': 'gb-sct',
  'wales': 'gb-wls',
  'northern ireland': 'gb-nir'
};

export const getCountryCode = (countryName) => {
  if (!countryName) return '';
  const cleanName = countryName.toLowerCase().trim();
  if (specialFlags[cleanName]) return specialFlags[cleanName];
  const normalizedName = (countryAliases[cleanName] || cleanName).toLowerCase();
  if (specialFlags[normalizedName]) return specialFlags[normalizedName];
  return countryToCode[normalizedName] || '';
};

export const getCountryFlag = (countryName) => {
  if (!countryName) return '';
  const cleanName = countryName.toLowerCase().trim();

  // Custom flags or overrides (emojis fallback)
  const specialEmojis = {
    'england': '🏴\u{DB40}\u{DC67}\u{DB40}\u{DC62}\u{DB40}\u{DC65}\u{DB40}\u{DC6E}\u{DB40}\u{DC67}\u{DB40}\u{DC7F}',
    'scotland': '🏴\u{DB40}\u{DC67}\u{DB40}\u{DC62}\u{DB40}\u{DC73}\u{DB40}\u{DC63}\u{DB40}\u{DC74}\u{DB40}\u{DC7F}',
    'wales': '🏴\u{DB40}\u{DC67}\u{DB40}\u{DC62}\u{DB40}\u{DC77}\u{DB40}\u{DC6C}\u{DB40}\u{DC73}\u{DB40}\u{DC7F}',
    'northern ireland': '🇬🇧'
  };

  if (specialEmojis[cleanName]) {
    return specialEmojis[cleanName];
  }

  const normalizedName = (countryAliases[cleanName] || cleanName).toLowerCase();

  if (specialEmojis[normalizedName]) {
    return specialEmojis[normalizedName];
  }

  const code = getCountryCode(countryName);
  if (!code) return '';

  return code
    .toUpperCase()
    .split('')
    .map(char => String.fromCodePoint(char.charCodeAt(0) + 127397))
    .join('');
};
