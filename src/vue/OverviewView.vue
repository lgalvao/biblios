<script setup>
import { computed, ref, watch } from 'vue'
import { ChevronDown, ChevronUp } from '@lucide/vue'
import { collectionSummary } from '../utils/collection.js'
import { escapeCSVField } from '../utils/catalogCsv.js'
import { downloadCsv } from '../utils/downloadText.js'
import { overviewGroups, rankedGroups } from '../utils/overview.js'
import { readingHistory } from '../utils/reading.js'
import { useLibraryStore } from './libraryStore.js'
import OverviewExports from './OverviewExports.vue'

const props = defineProps({ category: { type: String, default: 'all' } })
const emit = defineEmits(['select', 'update:category'])
const library = useLibraryStore()
const dimensions = {
  author: 'Authors', country: 'Countries', language: 'Languages', century: 'Centuries',
  region: 'Regions', continent: 'Continents', tag: 'Tags',
}
const metricNames = { Works: 'work', Authors: 'author', Countries: 'country', Languages: 'language' }
const pageSize = 10
const category = computed({ get: () => props.category, set: value => emit('update:category', value) })
const fieldChoice = ref('author')
const search = ref('')
const page = ref(0)
const sort = ref({ column: 'count', direction: 'desc' })
const centuries = ref(true)
const chronologyExpanded = ref(false)
const historyExpanded = ref(false)

const categories = computed(() => rankedGroups(overviewGroups(library.books).category))
const books = computed(() => category.value === 'all'
  ? library.books
  : library.books.filter(book => book.category === category.value))
const scope = computed(() => category.value === 'all' ? 'Full canon' : category.value)
const summary = computed(() => collectionSummary(books.value))
const groups = computed(() => overviewGroups(books.value))
const fields = computed(() => Object.keys(dimensions).filter(key => groups.value[key]?.length))
const field = computed(() => fields.value.includes(fieldChoice.value) ? fieldChoice.value : fields.value[0])
const dimension = computed(() => dimensions[field.value] || 'Works')
const rows = computed(() => rankedGroups(groups.value[field.value] || [], search.value, sort.value.column, sort.value.direction))
const lastPage = computed(() => Math.max(0, Math.ceil(rows.value.length / pageSize) - 1))
const start = computed(() => Math.min(page.value, lastPage.value) * pageSize)
const shown = computed(() => rows.value.slice(start.value, start.value + pageSize))
const continents = computed(() => rankedGroups(groups.value.continent))
const periods = computed(() => groups.value.period.filter(item => item.count))
const chronology = computed(() => centuries.value ? groups.value.century : periods.value)
const earlierCount = computed(() => chronology.value.slice(0, -7).reduce((total, item) => total + item.count, 0))
const history = computed(() => readingHistory(books.value))
const readingStats = computed(() => {
  const read = books.value.filter(book => book.read)
  const pages = items => items.reduce((total, book) => total + Number(book.pages || 0), 0)
  return {
    read: read.length,
    percent: books.value.length ? Math.round(read.length / books.value.length * 100) : 0,
    readPages: pages(read),
    totalPages: pages(books.value),
    highestCount: Math.max(1, ...history.value.years.map(([, count]) => count)),
  }
})
watch([field, category], () => {
  search.value = ''
  page.value = 0
  sort.value = { column: 'count', direction: 'desc' }
})
watch(search, () => { page.value = 0 })

function openSelection(group = null) {
  emit('select', { group, category: category.value })
}

function changeSort(column) {
  page.value = 0
  sort.value = {
    column,
    direction: column === sort.value.column
      ? (sort.value.direction === 'asc' ? 'desc' : 'asc')
      : (column === 'count' ? 'desc' : 'asc'),
  }
}

function exportIndicators() {
  const lines = rows.value.map(({ label, count }) => [escapeCSVField(label), count].join(','))
  downloadCsv([dimension.value + ',Works', ...lines].join('\r\n'),
    'biblios_' + dimension.value.toLowerCase() + '.csv')
}
</script>

<template>
  <section class="overview" aria-label="Overview">
    <div v-if="categories.length" class="category-strip" role="group" aria-label="Works by category">
      <button type="button" :aria-pressed="category === 'all'" @click="category = 'all'">
        All <span>{{ library.books.length.toLocaleString('en-US') }}</span>
      </button>
      <button v-for="item in categories" :key="item.label" type="button"
              :aria-pressed="category === item.label" @click="category = item.label">
        {{ item.label }} <span>{{ item.count.toLocaleString('en-US') }}</span>
      </button>
    </div>

    <div class="scope-line">
      <h2>{{ scope }}</h2>
      <div v-if="category !== 'all'" class="scope-totals" aria-label="Category totals">
        <span v-for="(count, name) in summary" :key="name">
          {{ count.toLocaleString('en-US') }} {{ count === 1 ? metricNames[name] : name.toLowerCase() }}
        </span>
      </div>
      <button type="button" class="view-scope" @click="openSelection()">View in Collection <span aria-hidden="true">→</span></button>
    </div>

    <div class="overview-layout">
      <div class="overview-charts">
        <section v-if="continents.length">
          <h3>By continent</h3>
          <div class="canon-bars">
            <button v-for="item in continents" :key="item.label" type="button"
                    :aria-label="`View ${item.label} in Collection (${item.count})`" @click="openSelection(item)">
              <span>{{ item.label }}</span>
              <span class="bar-track"><span :style="{ width: (100 * item.count / continents[0].count) + '%' }" /></span>
              <span>{{ item.count.toLocaleString('en-US') }}</span>
            </button>
          </div>
        </section>

        <section v-if="chronology.length" class="chronology">
          <div class="chart-heading">
            <h3>Chronology</h3>
            <div class="time-mode" role="group" aria-label="Time scale">
              <button type="button" :aria-pressed="centuries" @click="centuries = true">Centuries</button>
              <button type="button" :aria-pressed="!centuries" @click="centuries = false">Periods</button>
            </div>
          </div>
          <button v-if="centuries && chronology.length > 7" type="button" class="earlier"
                  :aria-expanded="chronologyExpanded" @click="chronologyExpanded = !chronologyExpanded">
            {{ chronologyExpanded ? 'Show latest 7 centuries' : `Show ${chronology.length - 7} earlier centuries · ${earlierCount.toLocaleString('en-US')} ${earlierCount === 1 ? 'work' : 'works'}` }}
          </button>
          <div class="canon-bars">
            <button v-for="item in (centuries && chronology.length > 7 && !chronologyExpanded ? chronology.slice(-7) : chronology)"
                    :key="item.label" type="button"
                    :aria-label="`View ${item.label} in Collection (${item.count})`" @click="openSelection(item)">
              <span>{{ item.label }}</span>
              <span class="bar-track"><span :style="{ width: (100 * item.count / Math.max(...chronology.map(row => row.count))) + '%' }" /></span>
              <span>{{ item.count.toLocaleString('en-US') }}</span>
            </button>
          </div>
        </section>
      </div>

      <section v-if="field" class="overview-index" aria-label="Explore the canon">
        <div class="index-dimensions" role="group" aria-label="Explore by">
          <button v-for="key in fields" :key="key" type="button" :aria-pressed="field === key"
                  @click="fieldChoice = key">{{ dimensions[key] }}</button>
        </div>
        <div class="index-controls">
          <label>
            <span aria-hidden="true">⌕</span>
            <input v-model="search" type="search" :aria-label="`Search ${dimension.toLowerCase()}`"
                   :placeholder="`Search ${dimension.toLowerCase()}…`">
          </label>
          <OverviewExports :rows="rows" :dimension="dimension" :books="books" :scope="scope"
                           @indicator="exportIndicators" />
        </div>
        <table :aria-label="`Works by ${dimension.toLowerCase()}`">
          <thead><tr>
            <th scope="col" :aria-sort="sort.column === 'label' ? (sort.direction === 'asc' ? 'ascending' : 'descending') : undefined">
              <button type="button" class="column-sort" @click="changeSort('label')">
                {{ dimension }}
                <ChevronDown v-if="sort.column === 'label' && sort.direction === 'desc'" :size="12" aria-hidden="true" />
                <ChevronUp v-else :size="12" aria-hidden="true" />
              </button>
            </th>
            <th scope="col" :aria-sort="sort.column === 'count' ? (sort.direction === 'asc' ? 'ascending' : 'descending') : undefined">
              <button type="button" class="column-sort" @click="changeSort('count')">
                Works
                <ChevronDown v-if="sort.column === 'count' && sort.direction === 'desc'" :size="12" aria-hidden="true" />
                <ChevronUp v-else :size="12" aria-hidden="true" />
              </button>
            </th>
          </tr></thead>
          <tbody>
            <tr v-for="item in shown" :key="item.label">
              <td><button type="button" class="index-entry"
                          :aria-label="`View ${field} ${item.label} in Collection (${item.count})`"
                          @click="openSelection(item)">{{ item.label }}</button></td>
              <td>{{ item.count.toLocaleString('en-US') }}</td>
            </tr>
          </tbody>
        </table>
        <p v-if="!rows.length" class="index-empty" role="status">
          No matching {{ dimension.toLowerCase() }}. <button type="button" @click="search = ''">Clear search</button>
        </p>
        <div v-else class="index-pagination">
          <span aria-live="polite">{{ start + 1 }}–{{ start + shown.length }} of {{ rows.length.toLocaleString('en-US') }}</span>
          <button v-if="lastPage" type="button" aria-label="Previous page" :disabled="!start"
                  @click="page = Math.max(0, page - 1)">‹</button>
          <button v-if="lastPage" type="button" aria-label="Next page" :disabled="page >= lastPage"
                  @click="page = Math.min(lastPage, page + 1)">›</button>
        </div>
      </section>
    </div>

    <details class="personal-history" :open="historyExpanded" @toggle="historyExpanded = $event.target.open">
      <summary class="fw-semibold">My reading history</summary>
      <p class="mt-3 mb-1">{{ readingStats.read }} {{ readingStats.read === 1 ? 'work' : 'works' }} read
        ({{ readingStats.percent }}%) · {{ readingStats.readPages.toLocaleString() }} / {{ readingStats.totalPages.toLocaleString() }} pages</p>
      <div class="small text-muted">{{ history.inProgress }} in progress · {{ history.undated }} completed without a finish date</div>
      <div v-if="history.years.length" class="mt-3">
        <div class="small fw-bold mb-2">Books completed by year</div>
        <div v-for="[year, count] in history.years" :key="year" class="d-flex align-items-center gap-3 mb-1 small">
          <span>{{ year }}</span>
          <div class="progress flex-grow-1" style="height: 8px">
            <div class="progress-bar bg-success" :style="{ width: (100 * count / readingStats.highestCount) + '%' }" />
          </div>
          <strong>{{ count }}</strong>
        </div>
      </div>
    </details>
  </section>
</template>
