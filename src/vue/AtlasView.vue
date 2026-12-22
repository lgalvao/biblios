<script setup>
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { ChevronDown, ChevronUp, Search, X } from '@lucide/vue'
import { atlasSelection } from '../utils/atlasSelection.js'
import { mapCode, mapCountry } from '../utils/worldMapData.js'
import { downloadWorksCsv } from '../utils/downloadText.js'
import { getCountryFlag } from '../utils/dataUtils.js'
import { useLibraryStore } from './libraryStore.js'
import WorldMapView from './WorldMapView.vue'

const emit = defineEmits(['select'])
const props = defineProps({ category: { type: String, default: 'all' } })
const library = useLibraryStore()
const stage = ref(null)
const results = ref(null)
const countrySelect = ref(null)
const state = reactive({
  continent: '', region: '', selectedCountry: '', search: '',
  sort: { column: 'title', direction: 'asc' },
})
const side = ref('right')
const books = computed(() => props.category === 'all'
  ? library.books
  : library.books.filter(book => book.category === props.category))
const atlas = computed(() => atlasSelection(books.value, library.books, state))

watch(() => state.search, () => {
  if (results.value) results.value.scrollTop = 0
})

function selectCountry(name, clickX) {
  if (name) {
    const bounds = stage.value.getBoundingClientRect()
    const shape = stage.value.querySelector(`[data-code="${mapCode(name)}"]`)?.getBoundingClientRect()
    const x = clickX ?? (shape ? shape.left + shape.width / 2 : bounds.left)
    side.value = x > bounds.left + bounds.width / 2 ? 'left' : 'right'
  }
  state.selectedCountry = name || ''
  state.search = ''
}

function handleCountryClick(code, clickX) {
  const name = mapCountry(code, atlas.value.countryStats, atlas.value.catalog)
  selectCountry(state.selectedCountry === name ? '' : name, clickX)
}

async function closePanel() {
  selectCountry('')
  await nextTick()
  countrySelect.value?.focus({ preventScroll: true })
}

function changeSort(column) {
  state.sort = {
    column,
    direction: state.sort.column === column && state.sort.direction === 'asc' ? 'desc' : 'asc',
  }
  if (results.value) results.value.scrollTop = 0
}

function viewCountry() {
  emit('select', atlas.value.selection)
}

function viewAllForCountry() {
  emit('select', atlas.value.broaderSelection)
}

function exportCountry() {
  downloadWorksCsv(atlas.value.currentBooks, state.selectedCountry + '_books.csv')
}
</script>

<template>
  <section class="atlas-panel card shadow-sm border-0 mb-2 p-2 vue-atlas" aria-label="Atlas"
           @keydown.esc.prevent.stop="closePanel">
    <div class="atlas-toolbar mb-2">
      <label class="visually-hidden" for="atlas-continent">Atlas continent</label>
      <select id="atlas-continent" v-model="state.continent" class="form-select form-select-sm"
              aria-label="Atlas continent" @change="state.region = ''; selectCountry('')">
        <option value="">All continents</option>
        <option v-for="name in atlas.continents" :key="name">{{ name }}</option>
      </select>
      <label class="visually-hidden" for="atlas-region">Atlas region</label>
      <select id="atlas-region" v-model="state.region" class="form-select form-select-sm"
              aria-label="Atlas region" @change="selectCountry('')">
        <option value="">All regions</option>
        <option v-for="name in atlas.regions" :key="name">{{ name }}</option>
      </select>
      <label class="visually-hidden" for="atlas-country">Atlas country</label>
      <select id="atlas-country" ref="countrySelect" v-model="state.selectedCountry" class="form-select form-select-sm"
              aria-label="Atlas country" @change="selectCountry(state.selectedCountry)">
        <option value="">Choose a country</option>
        <option v-if="state.selectedCountry && !atlas.stats">{{ state.selectedCountry }}</option>
        <option v-for="name in atlas.names" :key="name">{{ name }}</option>
      </select>
      <div class="atlas-summary">
        <span class="small text-muted" aria-live="polite">
          {{ atlas.names.length }} {{ atlas.names.length === 1 ? 'country' : 'countries' }} represented
        </span>
        <button v-if="(state.continent || state.region) && !state.selectedCountry" type="button"
                class="btn btn-sm canon-add text-nowrap" :disabled="!atlas.visible.length" @click="viewCountry">
          View in Collection ({{ atlas.visible.length }})
        </button>
      </div>
    </div>

    <div ref="stage" class="atlas-stage">
      <WorldMapView :books="atlas.visible" :selected-country="state.selectedCountry"
                    @country-click="handleCountryClick" @background-click="selectCountry('')" />

      <section v-if="state.selectedCountry" :key="state.selectedCountry" class="country-panel"
               :class="'dock-' + side" role="dialog" aria-labelledby="atlas-country-heading">
        <div class="country-heading">
          <div>
            <h2 id="atlas-country-heading"><span class="atlas-country-flag" aria-hidden="true">{{ getCountryFlag(state.selectedCountry) }}</span>{{ state.selectedCountry }}</h2>
            <div v-if="atlas.stats" class="small text-muted">
              {{ atlas.summary.Works }} {{ atlas.summary.Works === 1 ? 'work' : 'works' }} ·
              {{ atlas.summary.Authors }} {{ atlas.summary.Authors === 1 ? 'author' : 'authors' }} ·
              {{ atlas.summary.Languages }} {{ atlas.summary.Languages === 1 ? 'language' : 'languages' }}
            </div>
            <div v-else class="small text-muted">
              {{ atlas.countryTotal ? 'No works match the current filters.' : 'No works from this country in the canon.' }}
            </div>
          </div>
          <button type="button" class="country-close" aria-label="Close country panel" @click="closePanel"><X :size="18" aria-hidden="true" /></button>
        </div>

        <div v-if="atlas.relatedNames.length" class="related-countries px-3 small text-muted">
          Also mapped here
          <button v-for="name in atlas.relatedNames" :key="name" type="button" class="btn btn-sm btn-link"
                  @click="selectCountry(name)">{{ name }} ({{ atlas.countryStats.get(name).length }})</button>
        </div>

        <template v-if="atlas.stats">
          <label class="country-search">
            <Search :size="15" aria-hidden="true" />
            <input v-model="state.search" type="search" aria-label="Filter works in country" placeholder="Title or author">
          </label>
          <div ref="results" class="country-works" data-testid="atlas-country-works" tabindex="0">
            <table :aria-label="'Works from ' + state.selectedCountry">
              <thead><tr>
                <th v-for="column in ['title', 'author', 'year']" :key="column" scope="col"
                    :aria-sort="state.sort.column === column ? (state.sort.direction === 'asc' ? 'ascending' : 'descending') : undefined">
                  <button type="button" class="column-sort" @click="changeSort(column)">
                    {{ column[0].toUpperCase() + column.slice(1) }}
                    <ChevronDown v-if="state.sort.column === column && state.sort.direction === 'desc'" :size="12" aria-hidden="true" />
                    <ChevronUp v-else :size="12" aria-hidden="true" />
                  </button>
                </th>
              </tr></thead>
              <tbody>
                <tr v-for="book in atlas.currentBooks" :key="book.id">
                  <td>{{ book.title }}</td><td>{{ book.author }}</td><td>{{ book.year }}</td>
                </tr>
              </tbody>
            </table>
            <div v-if="!atlas.currentBooks.length" class="py-2">
              No matching titles or authors.
              <button type="button" class="btn btn-sm btn-link" @click="state.search = ''">Clear search</button>
            </div>
          </div>
        </template>

        <div v-if="atlas.countryTotal" class="country-actions">
          <template v-if="atlas.stats">
            <button type="button" class="btn btn-sm canon-add" :disabled="!atlas.currentBooks.length" @click="viewCountry">
              View in Collection ({{ atlas.currentBooks.length }})
            </button>
            <button type="button" class="btn btn-sm btn-outline-secondary" aria-label="Export matching works"
                    title="Download matching works as CSV in table order" :disabled="!atlas.currentBooks.length"
                    @click="exportCountry">CSV</button>
          </template>
          <button v-else type="button" class="btn btn-sm canon-add" @click="viewAllForCountry">
            View all in Collection ({{ atlas.countryTotal }})
          </button>
        </div>
      </section>
    </div>
  </section>
</template>
