<script setup>
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { centuryLabel, collectionOptions, indexCollection, searchCollection } from '../utils/collectionSearch.js'
import { filterCollection } from '../utils/collectionFilters.js'
import { sortBooks } from '../utils/dataUtils.js'
import CollectionExports from './CollectionExports.vue'
import WorkDetails from './WorkDetails.vue'
import { useLibraryStore } from './libraryStore.js'

const props = defineProps({ selection: { type: Object, default: null } })
const importedScope = ref(null)
const emit = defineEmits(['edit'])
const library = useLibraryStore()
const query = ref('')
const extended = ref(false)
const basicFiltersOpen = ref(false)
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
const undo = ref(null)
const undoButton = ref(null)
const titleButtons = new Map()
const sort = reactive({ column: 'title', direction: 'asc' })
const defaultFilters = {
  selectedCategory: 'all', selectedAuthor: '', selectedCountry: '', selectedLanguage: '', filterRead: 'all',
  filterCentury: 'all', filterContinent: 'all', filterRegion: 'all', filterTag: 'all',
  filterPagesDir: 'all', filterPagesVal: '', filterPagesValMax: '',
}
const filters = reactive({ ...defaultFilters })
const columns = [
  ['title', 'Title'], ['author', 'Author'], ['year', 'Year'],
  ['country', 'Country'], ['originalLanguage', 'Language'], ['pages', 'Pages'],
]
const options = computed(() => collectionOptions(library.books))
const categories = computed(() => [...new Set(library.books.map(book => book.category).filter(Boolean))].sort())
const index = computed(() => indexCollection(library.books, extended.value))
const results = computed(() => sortBooks(filterCollection(searchCollection(index.value, query.value), { ...filters, ...importedScope.value }), sort.column, sort.direction))
const exportDetails = computed(() => [
  query.value.trim() && 'Search: ' + query.value.trim(),
  ...Object.entries({
    Category: filters.selectedCategory, Author: filters.selectedAuthor, Country: filters.selectedCountry,
    Language: filters.selectedLanguage, Reading: filters.filterRead, Continent: filters.filterContinent,
    Region: filters.filterRegion, Tag: filters.filterTag,
  }).filter(([, value]) => value && value !== 'all').map(([label, value]) => label + ': ' + value),
  filters.filterCentury !== 'all' && 'Century: ' + centuryLabel(Number(filters.filterCentury)),
  filters.filterPagesDir !== 'all' && 'Pages: ' + [filters.filterPagesDir, filters.filterPagesVal, filters.filterPagesValMax].filter(Boolean).join(' '),
].filter(Boolean))
watch([query, extended, filters, sort], () => { visibleCount.value = 50 })

watch(() => props.selection, selection => {
  query.value = ''
  expandedId.value = null
  history.value = []
  Object.assign(filters, defaultFilters, { selectedCategory: selection.category || 'all' })
  importedScope.value = {
    group: selection.group,
    atlasQuery: selection.query,
    category: selection.category || 'all',
  }
  filters.filterContinent = selection.continent || 'all'
  filters.filterRegion = selection.region || 'all'
  visibleCount.value = 50
})
const explorationFilters = {
  author: 'selectedAuthor', country: 'selectedCountry', language: 'selectedLanguage', century: 'filterCentury',
}

function toggleDetails(id) {
  expandedId.value = expandedId.value === id ? null : id
  descriptionExpanded.value = false
}

function scrollToPosition({ card, table, page }) {
  collection.value.scrollTop = card
  if (tableScroll.value) tableScroll.value.scrollTop = table
  if (window.scrollY !== page) window.scrollTo({ top: page, behavior: 'instant' })
}

async function explore(field, value) {
  history.value.push({
    scope: importedScope.value, query: query.value, extended: extended.value, filters: { ...filters }, sort: { ...sort },
    expandedId: expandedId.value, descriptionExpanded: descriptionExpanded.value,
    visibleCount: visibleCount.value, filtersOpen: advanced.value.open, field,
    position: { card: collection.value.scrollTop, table: tableScroll.value.scrollTop, page: window.scrollY },
  })
  importedScope.value = null
  query.value = ''
  extended.value = false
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
  advanced.value.open = view.filtersOpen
  await nextTick()
  visibleCount.value = view.visibleCount
  await nextTick()
  const trigger = collection.value.querySelector(`[data-explore="${view.field}"]`)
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
    deletionId.value = book.id
    return
  }
  deletionId.value = null
  if (await library.save('delete', [{ id: book.id }])) {
    if (expandedId.value === book.id) expandedId.value = null
    undo.value = book
    await nextTick()
    undoButton.value?.focus()
  }
}

async function undoDelete() {
  const book = undo.value
  if (await library.save('restore', [book])) {
    undo.value = null
    await nextTick()
    titleButtons.get(book.id)?.focus()
  }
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
  <section ref="collection" class="card shadow-sm border-0 vue-collection" data-testid="collection-scroll" aria-label="Collection results">
    <div class="library-controls vue-library-controls">
    <div v-if="importedScope && (importedScope.group || importedScope.atlasQuery || importedScope.category !== 'all')" class="mb-2">
      <span>{{ importedScope.group?.label || importedScope.category || 'Atlas selection' }}</span>
      <button type="button" class="btn btn-sm btn-outline-secondary ms-2" @click="importedScope = null; Object.assign(filters, defaultFilters)">Clear selection</button>
    </div>
    <div class="library-toolbar">
      <div class="library-search">
        <label for="vue-search" class="visually-hidden">Search collection</label>
        <input id="vue-search" ref="searchInput" v-model="query" class="form-control" type="search" placeholder="Search collection">
        <label class="text-nowrap"><input v-model="extended" type="checkbox"> Search all fields</label>
      </div>
      <div class="library-tools">
        <CollectionExports :books="results" scope="Current results" :scope-details="exportDetails" />
        <span class="small text-body-secondary text-nowrap" role="status">{{ results.length }} {{ results.length === 1 ? 'work' : 'works' }}</span>
      </div>
    </div>
    <button type="button" class="btn btn-sm btn-outline-secondary vue-filter-toggle"
            aria-controls="vue-primary-filters" :aria-expanded="basicFiltersOpen" @click="basicFiltersOpen = !basicFiltersOpen">
      Filters
    </button>
    <div id="vue-primary-filters" class="vue-filter-grid vue-primary-filters my-2" :class="{ 'is-open': basicFiltersOpen }">
      <label>Category
        <select v-model="filters.selectedCategory" class="form-select form-select-sm">
          <option value="all">All categories</option>
          <option v-for="name in categories" :key="name">{{ name }}</option>
        </select>
      </label>
      <label v-for="[field, label, values] in [
        ['selectedAuthor', 'Author', options.authors],
        ['selectedCountry', 'Country', options.countries],
        ['selectedLanguage', 'Language', options.languages],
      ]" :key="field">{{ label }}
        <select v-model="filters[field]" class="form-select form-select-sm">
          <option value="">All</option>
          <option v-for="name in values" :key="name">{{ name }}</option>
        </select>
      </label>
      <label>Reading status
        <select v-model="filters.filterRead" class="form-select form-select-sm">
          <option value="all">All statuses</option>
          <option value="unread">Unread</option>
          <option value="progress">In progress</option>
          <option value="read">Read</option>
        </select>
      </label>
    </div>
    <details ref="advanced" class="mb-2">
      <summary>More filters</summary>
      <div class="vue-filter-grid my-2">
        <label>Century
          <select v-model="filters.filterCentury" class="form-select form-select-sm">
            <option value="all">All centuries</option>
            <option v-for="century in options.centuries" :key="century" :value="century">{{ centuryLabel(century) }}</option>
          </select>
        </label>
        <label v-for="[field, label, values] in [
          ['filterContinent', 'Continent', options.continents],
          ['filterRegion', 'Region', options.regions],
          ['filterTag', 'Tag', options.tags],
        ]" :key="field">{{ label }}
          <select v-model="filters[field]" class="form-select form-select-sm">
            <option value="all">All</option>
            <option v-for="value in values" :key="value">{{ value }}</option>
          </select>
        </label>
        <label>Page range
          <select v-model="filters.filterPagesDir" class="form-select form-select-sm">
            <option value="all">Any length</option>
            <option value="under">Under</option>
            <option value="over">Over</option>
            <option value="between">Between</option>
          </select>
        </label>
        <label v-if="filters.filterPagesDir !== 'all'">
          {{ filters.filterPagesDir === 'between' ? 'Minimum pages' : 'Page threshold' }}
          <input v-model="filters.filterPagesVal" type="number" min="1" class="form-control">
        </label>
        <label v-if="filters.filterPagesDir === 'between'">Maximum pages
          <input v-model="filters.filterPagesValMax" type="number" min="1" class="form-control">
        </label>
      </div>
    </details>
    <div class="vue-mobile-sort gap-2 align-items-end">
      <label>Sort by
        <select v-model="sort.column" class="form-select form-select-sm">
          <option v-for="[field, label] in columns" :key="field" :value="field">{{ label }}</option>
        </select>
      </label>
      <button type="button" class="btn btn-sm btn-outline-secondary" @click="changeSort(sort.column)">
        {{ sort.direction === 'asc' ? 'Ascending' : 'Descending' }}
      </button>
    </div>
    <div v-if="undo" class="alert alert-warning">
      Deleted “{{ undo.title }}”.
      <button ref="undoButton" type="button" class="btn btn-outline-secondary ms-2"
              :disabled="library.syncStatus !== 'synced'" @click="undoDelete">Undo</button>
    </div>
    <button v-if="history.length" ref="backButton" type="button" class="btn btn-outline-secondary"
            @click="returnToResults">Back to previous results</button>
    </div>
    <p v-if="!results.length" class="p-3 text-body-secondary">{{ library.books.length ? 'No matching works' : 'Collection is empty' }}</p>
    <div v-else ref="tableScroll" class="table-responsive" data-testid="collection-table-scroll">
      <table class="table table-hover mb-0 collection-table" aria-label="Works in collection">
        <thead>
          <tr>
            <th scope="col">Read</th>
            <th v-for="[field, title] in columns" :key="field" scope="col" :class="'vue-column-' + field"
                :aria-sort="sort.column === field ? (sort.direction === 'asc' ? 'ascending' : 'descending') : undefined">
              <button type="button" class="column-sort" @click="changeSort(field)">{{ title }}</button>
            </th>
            <th scope="col">Actions</th>
          </tr>
        </thead>
        <tbody>
          <template v-for="book in results.slice(0, visibleCount)" :key="book.id">
          <tr>
            <td>
              <input type="checkbox" :checked="book.read" :disabled="library.syncStatus !== 'synced'"
                     :aria-label="'Mark ' + book.title + ' as read'" @change="toggleRead($event, book)">
            </td>
            <td v-for="[field] in columns" :key="field" :class="'vue-column-' + field">
              <template v-if="field === 'title'">
              <button :ref="element => element ? titleButtons.set(book.id, element) : titleButtons.delete(book.id)"
                      type="button" class="book-details-toggle" :aria-expanded="expandedId === book.id"
                      @click="toggleDetails(book.id)">{{ book.title }}</button>
              <small class="vue-mobile-byline">{{ [book.author, book.year, book.country].filter(Boolean).join(' · ') }}</small>
              </template>
              <template v-else>{{ book[field] }}</template>
            </td>
            <td class="vue-row-actions">
              <button type="button" class="vue-row-action"
                      :aria-label="'Edit ' + book.title" @click="emit('edit', book)">Edit</button>
              <button type="button" class="vue-row-action text-danger" :disabled="library.syncStatus !== 'synced'"
                      :aria-label="(deletionId === book.id ? 'Confirm deletion of ' : 'Delete ') + book.title"
                      @click="deleteWork(book)" @keydown.esc="deletionId = null" @blur="deletionId = null">
                {{ deletionId === book.id ? 'Confirm delete' : 'Delete' }}
              </button>
            </td>
          </tr>
          <tr v-if="expandedId === book.id">
            <td :colspan="columns.length + 2"><WorkDetails v-model:expanded="descriptionExpanded" :book="book" @explore="explore" /></td>
          </tr>
          </template>
        </tbody>
      </table>
    </div>
    <button v-if="visibleCount < results.length" type="button" class="btn btn-outline-secondary align-self-center m-3" @click="visibleCount += 50">
      Show more
    </button>
  </section>
</template>
