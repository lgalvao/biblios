<script setup>
import { computed, nextTick, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { ChevronDown, ChevronUp, CircleHelp, Pencil, Search, Trash2, X } from '@lucide/vue'
import { centuryLabel, collectionOptions, indexCollection, searchCollection } from '../utils/collectionSearch.js'
import { filterCollection } from '../utils/collectionFilters.js'
import { sortBooks } from '../utils/dataUtils.js'
import CountryFlag from './CountryFlag.vue'
import CollectionExports from './CollectionExports.vue'
import WorkDetails from './WorkDetails.vue'
import { useLibraryStore } from './libraryStore.js'

const props = defineProps({
  selection: { type: Object, default: null },
  category: { type: String, default: 'all' },
  originName: { type: String, default: '' },
  focusBookId: { type: Number, default: null },
})
const importedScope = ref(null)
const emit = defineEmits(['edit', 'category-change', 'return-origin', 'delete', 'focus-restored'])
const library = useLibraryStore()
const query = ref('')
const extended = ref(false)
const filtersOpen = ref(false)
const searchHelpOpen = ref(false)
const visibleCount = ref(50)
const expandedId = ref(null)
const descriptionExpanded = ref(false)
const history = ref([])
const searchInput = ref(null)
const backButton = ref(null)
const collection = ref(null)
const tableScroll = ref(null)
const advanced = ref(null)
const deletionId = ref(null)
const loadSentinel = ref(null)
let deleteTimer
let loadObserver
const titleButtons = new Map()
const authorQuery = ref('')
const sort = reactive({ column: 'title', direction: 'asc' })

watch(() => props.focusBookId, async id => {
  if (id === null) return
  await nextTick()
  const button = titleButtons.get(id)
  if (button) {
    button.focus({ preventScroll: true })
    emit('focus-restored')
  }
}, { immediate: true })
const defaultFilters = {
  selectedCategory: 'all', selectedAuthor: '', selectedCountry: '', selectedLanguage: '', filterRead: 'all',
  filterCentury: 'all', filterContinent: 'all', filterRegion: 'all', filterTag: 'all',
  filterPagesDir: 'all', filterPagesVal: '', filterPagesValMax: '',
}
const filters = reactive({ ...defaultFilters, selectedCategory: props.category })
const columns = [
  ['title', 'Title'], ['author', 'Author'], ['year', 'Year'],
  ['country', 'Country'], ['originalLanguage', 'Language'], ['category', 'Cat.'], ['pages', 'Pages'],
]
const options = computed(() => collectionOptions(library.books))
const authorMatches = computed(() => options.value.authors.filter(author =>
  author.toLocaleLowerCase().includes(authorQuery.value.trim().toLocaleLowerCase()) || author === filters.selectedAuthor))
const index = computed(() => indexCollection(library.books, extended.value))
const matchingWorks = computed(() => searchCollection(index.value, query.value))
const results = computed(() => sortBooks(filterCollection(matchingWorks.value, { ...filters, ...importedScope.value }), sort.column, sort.direction))
const exportDetails = computed(() => [
  query.value.trim() && `Search (${extended.value ? 'all fields' : 'title or author'}): ${query.value.trim()}`,
  ...Object.entries({
    Category: filters.selectedCategory, Author: filters.selectedAuthor, Country: filters.selectedCountry,
    Language: filters.selectedLanguage, Reading: filters.filterRead, Continent: filters.filterContinent,
    Region: filters.filterRegion, Tag: filters.filterTag,
  }).filter(([, value]) => value && value !== 'all').map(([label, value]) => label + ': ' + value),
  filters.filterCentury !== 'all' && 'Century: ' + centuryLabel(Number(filters.filterCentury)),
  filters.filterPagesDir !== 'all' && 'Pages: ' + [filters.filterPagesDir, filters.filterPagesVal, filters.filterPagesValMax].filter(Boolean).join(' '),
].filter(Boolean))
const chips = computed(() => [
  importedScope.value?.atlasQuery && ['Title or author', importedScope.value.atlasQuery, () => { importedScope.value.atlasQuery = '' }],
  importedScope.value?.group && [importedScope.value.group.field[0].toUpperCase() + importedScope.value.group.field.slice(1), importedScope.value.group.label, () => { importedScope.value.group = null }],
  props.originName && filters.selectedCategory !== 'all' && ['Category', filters.selectedCategory, () => { filters.selectedCategory = 'all'; emit('category-change', 'all'); if (importedScope.value) importedScope.value.category = 'all' }],
  filters.selectedCountry && ['Country', filters.selectedCountry, () => { filters.selectedCountry = '' }],
  filters.selectedAuthor && ['Author', filters.selectedAuthor, () => { filters.selectedAuthor = '' }],
  filters.selectedLanguage && ['Language', filters.selectedLanguage, () => { filters.selectedLanguage = '' }],
  filters.filterCentury !== 'all' && ['Period', centuryLabel(Number(filters.filterCentury)), () => { filters.filterCentury = 'all' }],
  filters.filterRead !== 'all' && ['Reading', filters.filterRead === 'progress' ? 'In progress' : filters.filterRead, () => { filters.filterRead = 'all' }],
  filters.filterContinent !== 'all' && ['Continent', filters.filterContinent, () => { filters.filterContinent = 'all' }],
  filters.filterRegion !== 'all' && ['Region', filters.filterRegion, () => { filters.filterRegion = 'all' }],
  filters.filterTag !== 'all' && ['Tag', filters.filterTag, () => { filters.filterTag = 'all' }],
  filters.filterPagesDir !== 'all' && ['Pages', filters.filterPagesDir === 'between'
    ? (filters.filterPagesVal || '0') + ' – ' + (filters.filterPagesValMax || '∞')
    : (filters.filterPagesDir === 'under' ? '< ' : '> ') + (filters.filterPagesVal || '…'), clearPages],
].filter(Boolean))
const hasFilters = computed(() => chips.value.length > 0 || filters.selectedCategory !== 'all')
watch([query, extended, filters, sort], () => { visibleCount.value = 50 })
watch([() => results.value.length, visibleCount, loadSentinel], () => {
  loadObserver?.disconnect()
  if (!loadSentinel.value || visibleCount.value >= results.value.length) return
  loadObserver = new IntersectionObserver(entries => {
    if (entries[0]?.isIntersecting && visibleCount.value < results.value.length) {
      visibleCount.value = Math.min(visibleCount.value + 50, results.value.length)
    }
  })
  loadObserver.observe(loadSentinel.value)
}, { flush: 'post', immediate: true })
watch(() => props.category, category => { filters.selectedCategory = category })
onBeforeUnmount(() => {
  clearTimeout(deleteTimer)
  loadObserver?.disconnect()
})

watch(() => props.selection, async selection => {
  if (!selection) {
    importedScope.value = null
    query.value = ''
    extended.value = false
    Object.assign(filters, defaultFilters, { selectedCategory: props.category })
    Object.assign(sort, { column: 'title', direction: 'asc' })
    expandedId.value = null
    history.value = []
    visibleCount.value = 50
    return
  }
  query.value = ''
  expandedId.value = null
  history.value = []
  const selectedCategory = selection.category ?? props.category
  Object.assign(filters, defaultFilters, { selectedCategory })
  importedScope.value = {
    group: selection.group,
    atlasQuery: selection.query,
    category: selectedCategory,
  }
  filters.filterContinent = selection.continent || 'all'
  filters.filterRegion = selection.region || 'all'
  visibleCount.value = 50
  await nextTick()
  backButton.value?.focus({ preventScroll: true })
  if (collection.value) collection.value.scrollTop = 0
  if (tableScroll.value) tableScroll.value.scrollTop = 0
})
const explorationFilters = {
  author: 'selectedAuthor', country: 'selectedCountry', language: 'selectedLanguage', century: 'filterCentury',
}

function clearPages() {
  filters.filterPagesDir = 'all'
  filters.filterPagesVal = ''
  filters.filterPagesValMax = ''
}

function clearFilters() {
  importedScope.value = null
  query.value = ''
  extended.value = false
  Object.assign(filters, defaultFilters)
  emit('category-change', 'all')
  filtersOpen.value = false
  authorQuery.value = ''
}

function toggleFilters() {
  if (filtersOpen.value) authorQuery.value = ''
  filtersOpen.value = !filtersOpen.value
}

function filterFromRow(field, value) {
  if (field === 'category') {
    filters.selectedCategory = value
    emit('category-change', value)
    return
  }
  const filterName = explorationFilters[field]
  if (filterName) filters[filterName] = value
}

function toggleDetails(id) {
  expandedId.value = expandedId.value === id ? null : id
  descriptionExpanded.value = false
}

function collapseDetails() {
  expandedId.value = null
  descriptionExpanded.value = false
}

defineExpose({ collapseDetails })

function scrollToPosition({ card, table, page }) {
  collection.value.scrollTop = card
  if (tableScroll.value) tableScroll.value.scrollTop = table
  if (window.scrollY !== page) window.scrollTo({ top: page, behavior: 'instant' })
}

async function explore(field, value) {
  history.value.push({
    scope: importedScope.value, query: query.value, extended: extended.value, filters: { ...filters }, sort: { ...sort },
    expandedId: expandedId.value, descriptionExpanded: descriptionExpanded.value,
    visibleCount: visibleCount.value, filtersOpen: filtersOpen.value, advancedOpen: advanced.value.open, field,
    position: { card: collection.value.scrollTop, table: tableScroll.value.scrollTop, page: window.scrollY },
  })
  importedScope.value = null
  query.value = ''
  extended.value = false
  filtersOpen.value = false
  Object.assign(filters, defaultFilters, { [explorationFilters[field]]: value })
  expandedId.value = null
  await nextTick()
  backButton.value?.focus({ preventScroll: true })
  scrollToPosition({ card: 0, table: 0, page: 0 })
}

async function returnToResults() {
  const view = history.value.pop()
  importedScope.value = view.scope
  query.value = view.query
  extended.value = view.extended
  Object.assign(filters, view.filters)
  Object.assign(sort, view.sort)
  expandedId.value = view.expandedId
  descriptionExpanded.value = view.descriptionExpanded
  filtersOpen.value = view.filtersOpen
  advanced.value.open = view.advancedOpen
  await nextTick()
  visibleCount.value = view.visibleCount
  await nextTick()
  const trigger = collection.value.querySelector(`.work-details [data-explore="${view.field}"]`)
  const focusTarget = trigger ?? searchInput.value
  focusTarget?.focus({ preventScroll: true })
  scrollToPosition(view.position)
}

function changeSort(column) {
  sort.direction = sort.column === column && sort.direction === 'asc' ? 'desc' : 'asc'
  sort.column = column
}

async function deleteWork(book) {
  if (deletionId.value !== book.id) {
    clearTimeout(deleteTimer)
    deletionId.value = book.id
    deleteTimer = setTimeout(() => { deletionId.value = null }, 3000)
    return
  }
  clearTimeout(deleteTimer)
  deletionId.value = null
  if (expandedId.value === book.id) expandedId.value = null
  emit('delete', book)
}

async function toggleRead(event, book) {
  event.target.checked = book.read
  if (book.finishedOn && !window.confirm('Mark as unread and clear the finish date?')) return
  const work = { ...book, read: !book.read }
  delete work.finishedOn
  await library.save('edit', [work])
}
</script>

<template>
  <section ref="collection" class="card shadow-sm border-0 collection-card vue-collection" data-testid="collection-scroll" aria-label="Collection results">
    <div class="library-controls vue-library-controls">
      <div class="library-toolbar">
        <div class="library-search">
          <div class="input-group input-group-sm">
            <span class="input-group-text bg-light border-end-0 text-muted"><Search :size="14" aria-hidden="true" /></span>
            <input id="vue-search" ref="searchInput" v-model="query" type="text" class="form-control border-start-0 bg-light"
                   aria-label="Search collection" placeholder="Search collection...">
            <button v-if="query" type="button" class="btn btn-outline-secondary border-start-0 bg-light" aria-label="Clear search" @click="query = ''"><X :size="14" /></button>
          </div>
          <label class="form-check form-switch m-0 d-flex align-items-center gap-1">
            <input v-model="extended" class="form-check-input" type="checkbox" role="switch" aria-label="Include more fields">
            <span class="form-check-label small text-muted">Include more fields</span>
          </label>
          <button type="button" class="btn btn-sm btn-outline-secondary border-0 flex-shrink-0" aria-label="Search help"
                  :aria-expanded="searchHelpOpen" aria-controls="collection-search-help" @click="searchHelpOpen = !searchHelpOpen"><CircleHelp :size="16" /></button>
        </div>
        <div class="library-tools">
          <button ref="filtersButton" type="button" class="btn btn-sm btn-outline-secondary" aria-controls="library-filters"
                  :aria-expanded="filtersOpen" @click="toggleFilters">Filters <ChevronDown v-if="!filtersOpen" :size="14" /><ChevronUp v-else :size="14" /></button>
          <CollectionExports :books="results" scope="Current results" :scope-details="exportDetails" />
          <span class="small text-body-secondary text-nowrap" role="status" data-testid="collection-result-count">{{ results.length.toLocaleString('en-US') }} {{ results.length === 1 ? 'work' : 'works' }}</span>
        </div>
      </div>

      <div id="collection-search-help" class="small text-body-secondary mt-2" :hidden="!searchHelpOpen">
        <p class="mb-1">Search covers title, author, country, original language, category and tags.
          Turn on <strong>Include more fields</strong> to also search description, publication year, continent, region and pages.</p>
        <p class="mb-1">Combine words across fields or put a phrase in quotation marks.</p>
        <p class="mb-0">Select a value in a row to filter current results. Open a work to explore the full collection.</p>
      </div>

      <div id="library-filters" :hidden="!filtersOpen">
        <div class="row g-2 mt-2">
          <div class="col-12 col-md-6 col-lg-4">
            <div class="input-group input-group-sm">
              <input v-model="authorQuery" type="search" class="form-control" aria-label="Find an author" placeholder="Find an author">
              <select v-model="filters.selectedAuthor" class="form-select" aria-label="Author"><option value="">All authors</option>
                <option v-for="author in authorMatches" :key="author">{{ author }}</option></select>
            </div>
          </div>
          <div class="col-6 col-md-3 col-lg-2"><select v-model="filters.selectedCountry" class="form-select form-select-sm" aria-label="Country">
            <option value="">All countries</option><option v-for="country in options.countries" :key="country">{{ country }}</option></select></div>
          <div class="col-6 col-md-3 col-lg-2"><select v-model="filters.filterCentury" class="form-select form-select-sm" aria-label="Century">
            <option value="all">All centuries</option><option v-for="century in options.centuries" :key="century" :value="century">{{ centuryLabel(century) }}</option></select></div>
          <div class="col-6 col-md-3 col-lg-2"><select v-model="filters.selectedLanguage" class="form-select form-select-sm" aria-label="Language">
            <option value="">All Languages</option><option v-for="language in options.languages" :key="language">{{ language }}</option></select></div>
        </div>
        <details ref="advanced" class="mt-2">
          <summary class="small text-body-secondary">More filters</summary>
          <div class="row g-2 mt-1">
            <div class="col-6 col-md-3 col-lg-2"><select v-model="filters.filterContinent" class="form-select form-select-sm" aria-label="Continent">
              <option value="all">All Continents</option><option v-for="value in options.continents" :key="value">{{ value }}</option></select></div>
            <div class="col-6 col-md-3 col-lg-2"><select v-model="filters.filterRegion" class="form-select form-select-sm" aria-label="Region">
              <option value="all">All Regions</option><option v-for="value in options.regions" :key="value">{{ value }}</option></select></div>
            <div class="col-6 col-md-3 col-lg-2"><select v-model="filters.filterRead" class="form-select form-select-sm" aria-label="Reading status">
              <option value="all">Reading status</option><option value="unread">Unread</option><option value="progress">In progress</option><option value="read">Read</option></select></div>
            <div v-if="options.tags.length" class="col-6 col-md-3 col-lg-2"><select v-model="filters.filterTag" class="form-select form-select-sm" aria-label="Tag">
              <option value="all">All Tags</option><option v-for="tag in options.tags" :key="tag">{{ tag }}</option></select></div>
            <div class="col-12 col-md-6 col-lg-6"><div class="input-group input-group-sm">
              <select v-model="filters.filterPagesDir" class="form-select border-end-0" aria-label="Page range"><option value="all">Any Pages</option><option value="under">Shorter than</option><option value="over">Longer than</option><option value="between">Between</option></select>
              <template v-if="filters.filterPagesDir === 'between'"><input v-model="filters.filterPagesVal" type="number" class="form-control" aria-label="Minimum pages" placeholder="Min" style="max-width: 60px"><input v-model="filters.filterPagesValMax" type="number" class="form-control border-start-0" aria-label="Maximum pages" placeholder="Max" style="max-width: 60px"></template>
              <input v-else-if="filters.filterPagesDir !== 'all'" v-model="filters.filterPagesVal" type="number" class="form-control" aria-label="Pages" placeholder="Pages" style="max-width: 75px">
            </div></div>
          </div>
        </details>
        <button type="button" class="btn btn-sm btn-outline-secondary d-md-none mt-2" @click="toggleFilters">Show {{ results.length }} {{ results.length === 1 ? 'work' : 'works' }}</button>
      </div>

      <div class="d-flex d-md-none align-items-center gap-2 mt-3 pt-2 border-top">
        <span class="small text-muted fw-bold text-uppercase">Sort:</span>
        <select v-model="sort.column" class="form-select form-select-sm bg-light py-1" aria-label="Sort by" style="font-size: .75rem; width: auto">
          <option v-for="[field, label] in columns" :key="field" :value="field">{{ field === 'originalLanguage' ? 'Language' : label === 'Cat.' ? 'Category' : label }}</option>
        </select>
        <button type="button" class="btn btn-sm btn-outline-secondary py-1 px-2" :aria-label="sort.direction === 'asc' ? 'Sort descending' : 'Sort ascending'" @click="sort.direction = sort.direction === 'asc' ? 'desc' : 'asc'">
          <ChevronUp v-if="sort.direction === 'asc'" :size="12" />{{ sort.direction }}
        </button>
      </div>

      <div v-if="chips.length || history.length || originName" class="filter-chips">
        <button v-if="originName" ref="backButton" type="button" class="return-selection" :aria-label="'Back to ' + originName" @click="emit('return-origin')">← Back to {{ originName }}</button>
        <button v-if="history.length" ref="backButton" type="button" class="return-selection" aria-label="Back to previous results" @click="returnToResults">← Back to previous results</button>
        <template v-for="([name, value, remove], chipIndex) in chips" :key="name + chipIndex">
          <button type="button" :aria-label="`Remove ${name} filter: ${value}`" @click="remove">{{ name }}: {{ value }} <X :size="13" aria-hidden="true" /></button>
        </template>
        <button v-if="hasFilters" type="button" @click="clearFilters">Clear filters</button>
      </div>
    </div>
    <div v-if="!results.length" class="table-responsive" data-testid="collection-table-scroll">
      <div class="empty-collection-search">
        <h3>{{ query.trim() ? `No results for “${query.trim()}”` : 'No works match these filters' }}</h3>
        <template v-if="hasFilters && matchingWorks.length">
          <p>{{ matchingWorks.length }} {{ matchingWorks.length === 1 ? 'work matches' : 'works match' }} outside the current filters.</p>
          <button type="button" class="btn canon-add" @click="clearFilters">Show matches across the collection</button>
        </template>
        <template v-else>
          <p>Try fewer words, a different spelling or another title.</p>
          <button type="button" class="btn canon-add" @click="query = ''">Clear query</button>
          <button v-if="!extended" type="button" class="btn btn-sm btn-outline-secondary ms-2" @click="extended = true">Include more fields</button>
        </template>
      </div>
    </div>
    <div v-else ref="tableScroll" class="table-responsive" data-testid="collection-table-scroll">
      <table class="collection-table table table-hover align-middle mb-0" aria-label="Works in collection" style="font-size: .85rem">
        <thead class="table-light sticky-top" style="z-index: 10">
          <tr>
            <th scope="col" class="ps-3" aria-label="Read" />
            <th v-for="[field, title] in columns" :key="field" scope="col" :class="[field === 'author' || field === 'year' || field === 'country' || field === 'originalLanguage' || field === 'category' || field === 'pages' ? 'd-none d-md-table-cell' : '', `vue-column-${field}`]"
                :aria-sort="sort.column === field ? (sort.direction === 'asc' ? 'ascending' : 'descending') : undefined">
              <button type="button" class="column-sort" @click="changeSort(field)">{{ title }}<ChevronUp v-if="sort.column === field && sort.direction === 'asc'" :size="12" aria-hidden="true" /><ChevronDown v-else-if="sort.column === field" :size="12" aria-hidden="true" /><ChevronUp v-else :size="12" aria-hidden="true" /></button>
            </th>
            <th scope="col" class="text-end pe-3">Actions</th>
          </tr>
        </thead>
        <tbody>
          <template v-for="book in results.slice(0, visibleCount)" :key="book.id">
          <tr data-testid="collection-work-row" :data-work-id="book.id" :data-work-title="book.title" :data-work-author="book.author" :class="{ 'table-active': expandedId === book.id }" style="cursor: pointer" @click="toggleDetails(book.id)">
            <td class="ps-3" style="cursor: default" @click.stop>
              <input class="form-check-input" type="checkbox" :checked="book.read" :disabled="library.syncStatus !== 'synced'"
                     :aria-label="'Mark ' + book.title + ' as read'" @change="toggleRead($event, book)">
            </td>
            <td class="vue-column-title">
              <div class="d-block">
              <button :ref="element => element ? titleButtons.set(book.id, element) : titleButtons.delete(book.id)"
                      type="button" class="book-details-toggle" :aria-expanded="expandedId === book.id"
                      @click.stop="toggleDetails(book.id)"><span>{{ book.title }}</span><ChevronUp v-if="expandedId === book.id" :size="13" /><ChevronDown v-else :size="13" /></button>
              <span v-if="book.startedOn && !book.read" class="badge text-bg-info ms-2">In progress</span>
              </div>
              <div v-if="book.tags?.length" class="d-flex flex-wrap align-items-center gap-1 mt-1" @click.stop>
                <button v-for="tag in book.tags" :key="tag" type="button" class="badge bg-secondary-subtle text-secondary-emphasis border rounded-pill py-0 px-2"
                        :title="'Search for ' + tag" @click="query = tag">{{ tag }}</button>
              </div>
              <div class="mobile-work-meta d-md-none" data-testid="mobile-work-meta" @click.stop>
                <div class="mobile-work-facts">
                  <button v-if="book.author" type="button" class="author-link row-filter" :data-explore="'author'" :aria-label="'Filter current results by author: ' + book.author" @click="filterFromRow('author', book.author)"><span>{{ book.author }}</span></button>
                  <span v-if="book.year">{{ book.year }}</span><span v-if="book.pages > 0">{{ book.pages }} pages</span><span v-if="book.category">{{ book.category }}</span>
                </div>
                <button v-if="book.country" type="button" data-testid="country-filter" class="country-link row-filter" :data-explore="'country'" :aria-label="'Filter current results by country: ' + book.country" @click="filterFromRow('country', book.country)"><CountryFlag :country-name="book.country" /><span>{{ book.country }}</span></button>
              </div>
            </td>
            <td class="vue-column-author d-none d-md-table-cell text-muted"><button v-if="book.author" type="button" class="author-link row-filter" :data-explore="'author'" :aria-label="'Filter current results by author: ' + book.author" @click.stop="filterFromRow('author', book.author)"><span>{{ book.author }}</span></button></td>
            <td class="vue-column-year d-none d-md-table-cell">{{ book.year }}</td>
            <td class="vue-column-country d-none d-md-table-cell"><button v-if="book.country" type="button" data-testid="country-filter" class="country-link row-filter" :data-explore="'country'" :aria-label="'Filter current results by country: ' + book.country" @click.stop="filterFromRow('country', book.country)"><CountryFlag :country-name="book.country" /><span>{{ book.country }}</span></button></td>
            <td class="vue-column-originalLanguage d-none d-md-table-cell text-muted"><button v-if="book.originalLanguage" type="button" class="language-link row-filter" :data-explore="'language'" :aria-label="'Filter current results by language: ' + book.originalLanguage" @click.stop="filterFromRow('language', book.originalLanguage)"><span>{{ book.originalLanguage }}</span></button></td>
            <td class="vue-column-category d-none d-md-table-cell text-muted"><button v-if="book.category" type="button" class="category-link row-filter" :aria-label="'Filter current results by category: ' + book.category" @click.stop="filterFromRow('category', book.category)"><span>{{ book.category }}</span></button></td>
            <td class="vue-column-pages d-none d-md-table-cell">{{ book.pages }}</td>
            <td class="text-end pe-3" @click.stop>
              <div class="work-row-actions">
              <button type="button" class="work-row-action work-row-edit" :aria-label="'Edit ' + book.title" title="Edit" @click="emit('edit', book)"><Pencil :size="16" aria-hidden="true" /></button>
              <button type="button" class="work-row-action work-row-delete" :data-confirming="deletionId === book.id" :disabled="library.syncStatus !== 'synced'"
                      :aria-label="(deletionId === book.id ? 'Confirm deletion of ' : 'Delete ') + book.title"
                      :title="deletionId === book.id ? 'Confirm delete' : 'Delete'" @click="deleteWork(book)" @keydown.esc="deletionId = null" @blur="deletionId === book.id && (deletionId = null)">
                {{ deletionId === book.id ? 'Sure?' : '' }}<Trash2 v-if="deletionId !== book.id" :size="16" aria-hidden="true" />
              </button>
              </div>
            </td>
          </tr>
          <tr v-if="expandedId === book.id">
            <td colspan="9" class="p-0 border-0"><WorkDetails v-model:expanded="descriptionExpanded" :book="book" @explore="explore" /></td>
          </tr>
          </template>
          <tr v-if="visibleCount < results.length" ref="loadSentinel" aria-hidden="true"><td colspan="9" class="text-center p-2 text-body-secondary small border-0">Loading more…</td></tr>
        </tbody>
      </table>
    </div>
    <button v-if="visibleCount < results.length" type="button" class="btn btn-outline-secondary align-self-center m-3" @click="visibleCount += 50">
      Show more
    </button>
  </section>
</template>
