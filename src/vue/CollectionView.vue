<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { collectionOptions, indexCollection, searchCollection } from '../utils/collectionSearch.js'
import { filterCollection } from '../utils/collectionFilters.js'
import { sortBooks } from '../utils/dataUtils.js'
import { useLibraryStore } from './libraryStore.js'

const library = useLibraryStore()
const query = ref('')
const extended = ref(false)
const visibleCount = ref(50)
const sort = reactive({ column: 'title', direction: 'asc' })
const filters = reactive({
  selectedCategory: 'all', selectedAuthor: '', selectedCountry: '', selectedLanguage: '', filterRead: 'all',
})
const columns = [
  ['title', 'Title'], ['author', 'Author'], ['year', 'Year'],
  ['country', 'Country'], ['originalLanguage', 'Language'], ['pages', 'Pages'],
]
const options = computed(() => collectionOptions(library.books))
const categories = computed(() => [...new Set(library.books.map(book => book.category).filter(Boolean))].sort())
const index = computed(() => indexCollection(library.books, extended.value))
const results = computed(() => sortBooks(filterCollection(searchCollection(index.value, query.value), filters), sort.column, sort.direction))
watch([query, extended, filters, sort], () => { visibleCount.value = 50 })

function changeSort(column) {
  sort.direction = sort.column === column && sort.direction === 'asc' ? 'desc' : 'asc'
  sort.column = column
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
  <section data-testid="collection-scroll" aria-label="Collection results">
    <label for="vue-search">Search collection</label>
    <input id="vue-search" v-model="query" class="form-control mb-2" type="search">
    <label><input v-model="extended" type="checkbox"> Search all fields</label>
    <div class="d-flex gap-2 flex-wrap my-2">
      <label>Category
        <select v-model="filters.selectedCategory" class="form-select">
          <option value="all">All categories</option>
          <option v-for="name in categories" :key="name">{{ name }}</option>
        </select>
      </label>
      <label v-for="[field, label, values] in [
        ['selectedAuthor', 'Author', options.authors],
        ['selectedCountry', 'Country', options.countries],
        ['selectedLanguage', 'Language', options.languages],
      ]" :key="field">{{ label }}
        <select v-model="filters[field]" class="form-select">
          <option value="">All</option>
          <option v-for="name in values" :key="name">{{ name }}</option>
        </select>
      </label>
      <label>Reading status
        <select v-model="filters.filterRead" class="form-select">
          <option value="all">All statuses</option>
          <option value="unread">Unread</option>
          <option value="progress">In progress</option>
          <option value="read">Read</option>
        </select>
      </label>
    </div>
    <p role="status">{{ results.length }} {{ results.length === 1 ? 'work' : 'works' }}</p>
    <p v-if="!results.length">No matching works</p>
    <div v-else class="table-responsive" data-testid="collection-table-scroll">
      <table class="table" aria-label="Works in collection">
        <thead>
          <tr>
            <th scope="col">Read</th>
            <th v-for="[field, title] in columns" :key="field" scope="col"
                :aria-sort="sort.column === field ? (sort.direction === 'asc' ? 'ascending' : 'descending') : undefined">
              <button type="button" class="column-sort" @click="changeSort(field)">{{ title }}</button>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="book in results.slice(0, visibleCount)" :key="book.id">
            <td>
              <input type="checkbox" :checked="book.read" :disabled="library.syncStatus !== 'synced'"
                     :aria-label="'Mark ' + book.title + ' as read'" @change="toggleRead($event, book)">
            </td>
            <td v-for="[field] in columns" :key="field">{{ book[field] }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <button v-if="visibleCount < results.length" type="button" class="btn btn-outline-secondary" @click="visibleCount += 50">
      Show more
    </button>
  </section>
</template>
