import { getGeoInfo } from './geography.js';
export * from './geography.js';


const NOVEL_EXCEPTIONS = new Set([
  'a hero of our time',
  'doctor glas',
  'therese desqueyroux',
  'therese desqueiroux',
  'the lonely londoners',
  'houseboy',
  'pinjar',
  'the kingdom of this world',
  'annie john',
  'butterfly burning',
  'shyness and dignity',
  'death in spring',
  'our sister, killjoy',
  'our sister killjoy',
  'crick crack, monkey',
  'crick crack monkey'
]);

export const isNovelException = (title) => {
  if (!title) return false;
  const normalized = title.toLowerCase().trim().replace(/[,']/g, '');
  return NOVEL_EXCEPTIONS.has(normalized) || NOVEL_EXCEPTIONS.has(title.toLowerCase().trim());
};

const langMap = {
  'portugues': 'Portuguese',
  'ingles': 'English',
  'frances': 'French',
  'alemao': 'German',
  'espanhol': 'Spanish',
  'italiano': 'Italian',
  'russo': 'Russian',
  'japones': 'Japanese',
  'chines': 'Mandarin',
  'chinese': 'Mandarin',
  'arabe': 'Arabic',
  'grego': 'Greek',
  'holandes': 'Dutch',
  'polones': 'Polish',
  'turco': 'Turkish',
  'sueco': 'Swedish',
  'dinamarques': 'Danish',
  'noruegues': 'Norwegian',
  'coreano': 'Korean',
  'vietnamita': 'Vietnamese',
  'tcheco': 'Czech',
  'hungaro': 'Hungarian',
  'finlandes': 'Finnish',
  'romeno': 'Romanian',
  'bengali': 'Bengali',
  'persa': 'Persian',
  'hebraico': 'Hebrew',
  'hindi': 'Hindi',
  'urdu': 'Urdu',
  'swahili': 'Swahili',
  'islandes': 'Icelandic',
  'irlandes': 'Irish',
  'latim': 'Latin',
  'ingles (antigo)': 'Old English',
  'frances (antigo)': 'Old French',
  'castelhano': 'Spanish'
};

export const translateLanguageToEnglish = (lang) => {
  if (!lang) return '';
  const normalized = lang.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  return langMap[normalized] || lang.trim();
};

/**
 * Normaliza uma string para o padrão ASCII (remove acentos).
 */
export const normalizeToASCII = (str) => {
  if (!str) return '';
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ł/g, 'l')
    .replace(/Ł/g, 'L')
    .replace(/ø/g, 'o')
    .replace(/Ø/g, 'O')
    .replace(/ı/g, 'i')
    .replace(/İ/g, 'I')
    .trim();
};

/**
 * Normaliza uma string para comparações de busca (remove acentos, converte para minúsculas e remove espaços).
 */
export const normalizeForSearch = (str) => {
  if (!str) return '';
  return normalizeToASCII(str).toLowerCase().replace(/[’‘ʼ]/gu, "'").trim();
};

/**
 * Corrige inconsistências históricas nos dados.
 */
export const repairBooksList = (loadedBooks, referenceData) => {
  let needsRepair = false;
  const repaired = loadedBooks.map(b => {
    let isUpdated = false;
    const updated = { ...b };

    // Garantir que tags seja um array de strings
    if (b.tags === undefined || !Array.isArray(b.tags)) {
      updated.tags = [];
      isUpdated = true;
    }
    
    // Novidade: Garantir que a região e continente estejam corretos via Geoscheme
    const geo = getGeoInfo(b.country);
    if (geo.region && (!b.region || b.region !== geo.region)) {
      updated.region = geo.region;
      isUpdated = true;
    }
    if (geo.continent && (!b.continent || b.continent !== geo.continent)) {
      updated.continent = geo.continent;
      isUpdated = true;
    }

    if (b.continent === 'Ireland') {
      updated.continent = 'Europe';
      isUpdated = true;
    } else if (b.continent === 'India') {
      updated.continent = 'Asia';
      isUpdated = true;
    } else if (b.continent === 'Japan') {
      updated.continent = 'Asia';
      isUpdated = true;
    }
    

    
    if (b.country === 'French Canada') {
      updated.country = 'Canada';
      isUpdated = true;
    }

    if (b.country === 'Czech Republic') {
      updated.country = 'Czechia';
      isUpdated = true;
    }

    if (b.country === 'Brasil') {
      updated.country = 'Brazil';
      isUpdated = true;
    }

    const trimmedCountry = (b.country || '').trim().toLowerCase();
    if (trimmedCountry === 'united states' || trimmedCountry === 'united states of america') {
      updated.country = 'USA';
      isUpdated = true;
    }

    const freshSource = referenceData.find(item => 
      item.title.toLowerCase().trim() === b.title.toLowerCase().trim() && 
      item.author.toLowerCase().trim() === b.author.toLowerCase().trim()
    );

    if (freshSource) {
      if (b.pages === undefined || parseInt(b.pages, 10) !== parseInt(freshSource.pages, 10)) {
        updated.pages = freshSource.pages;
        isUpdated = true;
      }
      if (b.originalLanguage === undefined || b.originalLanguage === '' || b.originalLanguage === 'English') {
        if (b.originalLanguage !== freshSource.originalLanguage) {
          updated.originalLanguage = translateLanguageToEnglish(freshSource.originalLanguage);
          isUpdated = true;
        }
      }
      if (b.description === undefined || b.description === '' || b.description !== freshSource.description) {
        updated.description = freshSource.description;
        isUpdated = true;
      }
      if ((b.year === '1950' || b.year === 1950) && freshSource.year !== '1950') {
        updated.year = freshSource.year;
        isUpdated = true;
      }
    } else {
      if (b.originalLanguage === undefined) {
        updated.originalLanguage = '';
        isUpdated = true;
      }
      if (b.pages === undefined) {
        updated.pages = '';
        isUpdated = true;
      }
      if (b.description === undefined) {
        updated.description = '';
        isUpdated = true;
      }
    }

    if (updated.category === undefined) {
      updated.category = '';
      isUpdated = true;
    }

    if (isUpdated) {
      needsRepair = true;
    }

    // Traduzir idioma para inglês em todos os casos
    const finalLang = translateLanguageToEnglish(updated.originalLanguage);
    if (updated.originalLanguage !== finalLang) {
      updated.originalLanguage = finalLang;
      needsRepair = true;
    }

    return updated;
  });

  return { repaired, needsRepair };
};

/**
 * Normaliza e limpa a string do ano, removendo prefixos como 'c.' e padronizando o sufixo 'BC'.
 */
export const cleanYear = (yearStr) => {
  if (yearStr === null || yearStr === undefined) return '';
  let cleaned = String(yearStr).trim().replace(/^[cC]\.?\s*/, '');
  cleaned = cleaned.replace(/\s*[bB]\.?[cC]\.?\s*$/, ' BC');
  return cleaned.trim();
};

/**
 * Parses a year string supporting BC/BCE suffixes and returns a numeric year representation.
 * BC/BCE years are returned as negative numbers (e.g. "370 BC" -> -370).
 */
export const parseYear = (yearStr) => {
  if (yearStr === null || yearStr === undefined) return null;
  const str = String(yearStr).trim();
  if (str === '') return null;

  // Pattern: Optional negative/positive sign, followed by number, optionally followed by BC/BCE suffix
  const match = str.match(/^(-?\d+)\s*(bc|b\.c\.|bce|b\.c\.e\.)?$/i);
  if (match) {
    const num = parseInt(match[1], 10);
    const isBc = !!match[2];
    return isBc ? -Math.abs(num) : num;
  }

  // Support AD/CE suffix explicitly
  const matchAd = str.match(/^(\d+)\s*(ad|ce|a\.d\.|c\.e\.)?$/i);
  if (matchAd) {
    return parseInt(matchAd[1], 10);
  }

  // Fallback to searching digits
  const digitsMatch = str.match(/(-?\d+)/);
  if (digitsMatch) {
    return parseInt(digitsMatch[0], 10);
  }

  return null;
};

/**
 * Ordena uma lista de livros com base em uma coluna e direção.
 * Suporta ordenação numérica e de string, lidando com valores nulos.
 */
export const sortBooks = (books, sortColumn, sortDirection) => {
  if (!sortColumn) return books;
  
  const isEmptyValue = (val) => {
    if (val === null || val === undefined) return true;
    const str = String(val).trim();
    if (str === '' || str.toLowerCase() === 'null' || str.toLowerCase() === 'undefined' || str.toLowerCase() === 'nan') return true;
    if (sortColumn === 'pages' && isNaN(Number(str))) return true;
    return false;
  };

  return [...books].sort((a, b) => {
    let aVal = a[sortColumn];
    let bVal = b[sortColumn];
    
    const isEmptyA = isEmptyValue(aVal);
    const isEmptyB = isEmptyValue(bVal);
    
    if (isEmptyA && isEmptyB) return 0;
    if (isEmptyA) return sortDirection === 'asc' ? 1 : -1;
    if (isEmptyB) return sortDirection === 'asc' ? -1 : 1;

    if (sortColumn === 'year') {
      const yearA = parseYear(aVal);
      const yearB = parseYear(bVal);
      const hasA = yearA !== null;
      const hasB = yearB !== null;

      if (hasA && hasB) {
        return sortDirection === 'asc' ? yearA - yearB : yearB - yearA;
      }
      if (!hasA && !hasB) {
        const strA = String(aVal).toLowerCase().trim();
        const strB = String(bVal).toLowerCase().trim();
        if (strA < strB) return sortDirection === 'asc' ? -1 : 1;
        if (strA > strB) return sortDirection === 'asc' ? 1 : -1;
        return 0;
      }
      if (!hasA) return sortDirection === 'asc' ? 1 : -1;
      if (!hasB) return sortDirection === 'asc' ? -1 : 1;
    }

    // Try parsing as numbers if both are numeric
    const numA = Number(aVal);
    const numB = Number(bVal);
    const isNumA = !isNaN(numA) && String(aVal).trim() !== '';
    const isNumB = !isNaN(numB) && String(bVal).trim() !== '';

    if (isNumA && isNumB) {
      return sortDirection === 'asc' ? numA - numB : numB - numA;
    }

    // Default string-based sorting
    const strA = String(aVal).toLowerCase().trim();
    const strB = String(bVal).toLowerCase().trim();
    
    if (strA < strB) return sortDirection === 'asc' ? -1 : 1;
    if (strA > strB) return sortDirection === 'asc' ? 1 : -1;
    return 0;
  });
};

/**
 * Formata e ordena uma lista de livros para exportação em Markdown.
 * Ordena por ano de forma crescente.
 * Formato por linha: - Título by Autor (País, Ano) com páginas, idioma e categoria quando disponíveis.
 */
export const formatMDExport = (books) => {
  const sorted = [...books].sort((a, b) => {
    const yearA = parseYear(a.year) ?? 0;
    const yearB = parseYear(b.year) ?? 0;
    return yearA - yearB;
  });
  return sorted
    .map(b => {
      const extra = [];
      if (b.pages) extra.push(`${b.pages} p.`);
      if (b.originalLanguage || b.category) extra.push(b.originalLanguage || '');
      if (b.category) extra.push(b.category);
      const extraStr = extra.length > 0 ? `, ${extra.join(', ')}` : '';
      return `- ${b.title} by ${b.author} (${b.country}, ${b.year})${extraStr}`;
    })
    .join('\n');
};

/**
 * Analisa o formato de texto em lote fornecido pelo usuário.
 * Formato: Title by Author (Country, Year)[, Pages p.][, Language][, Category]
 */
export const parseBatchText = (text) => {
  if (!text) return [];
  
  const lines = text.split(/\r?\n/).filter(line => line.trim() !== '');
  const books = [];
  const workPattern = /^\s*(?:[-*+•]|\d+\.)?\s*(.+)\s+by\s+(.+?)\s+\(((?:[^(),]|\([^()]*\))*),\s*([^)]*)\)(?:,\s*(.+))?$/iu;
  const pagesPattern = /^(\d+)\s*(?:pages|page|p|pgs)?\.?(?:\s*,\s*(.+))?$/i;

  lines.forEach(line => {
    const match = line.trim().match(workPattern);
    if (!match) return;

    const [, title, author, country, year, metadata = ''] = match;
    const pages = metadata.match(pagesPattern);
    const fields = pages ? (pages[2] || '') : metadata;
    const separator = fields.indexOf(',');
    const language = (separator < 0 ? fields : fields.slice(0, separator)).trim();
    if (!pages && language && !/^\p{L}[^,]*$/u.test(language)) return;

    const category = separator < 0 ? '' : fields.slice(separator + 1);
    const geo = getGeoInfo(country);
    books.push({
      title: title.trim(),
      author: author.trim(),
      year: cleanYear(year.trim()),
      country: country.trim(),
      region: geo.region,
      continent: geo.continent,
      pages: pages ? Number(pages[1]) : '',
      category: category.trim(),
      originalLanguage: translateLanguageToEnglish(language),
      read: false,
      description: '',
      tags: []
    });
  });

  return books;
};
