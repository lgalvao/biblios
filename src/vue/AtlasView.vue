<script setup>
import { computed, reactive } from 'vue'
import { atlasSelection } from '../utils/atlasSelection.js'
import { shapes, width, height } from '../utils/atlasGeometry.js'
import { mapCode, mapCountry } from '../utils/worldMapData.js'
import { downloadWorksCsv } from '../utils/downloadText.js'
import { useLibraryStore } from './libraryStore.js'

const emit = defineEmits(['select'])
const library = useLibraryStore()
const state = reactive({ continent: '', region: '', selectedCountry: '', search: '', sort: { column: 'title', direction: 'asc' } })
const atlas = computed(() => atlasSelection(library.books, library.books, state))
const represented = computed(() => new Set(atlas.value.names.map(mapCode)))

function selectCountry(country) {
  state.selectedCountry = country
  state.search = ''
}
</script>

<template>
  <section class="card p-3" aria-label="Atlas">
    <h2>Atlas</h2>
    <div class="d-flex flex-wrap gap-2 mb-3">
      <label>Atlas continent
        <select v-model="state.continent" class="form-select" @change="state.region = ''; selectCountry('')">
          <option value="">All continents</option>
          <option v-for="name in atlas.continents" :key="name">{{ name }}</option>
        </select>
      </label>
      <label>Atlas region
        <select v-model="state.region" class="form-select" @change="selectCountry('')">
          <option value="">All regions</option>
          <option v-for="name in atlas.regions" :key="name">{{ name }}</option>
        </select>
      </label>
      <label>Atlas country
        <select :value="state.selectedCountry" class="form-select" @change="selectCountry($event.target.value)">
          <option value="">Choose a country</option>
          <option v-for="name in atlas.names" :key="name">{{ name }}</option>
        </select>
      </label>
    </div>
    <svg :viewBox="'0 0 ' + width + ' ' + height" class="interactive-svg-map" aria-label="World map">
      <path v-for="shape in shapes" :key="shape.code" :d="shape.d"
            :class="['map-country', represented.has(shape.code) ? shape.color : null, { 'has-books': represented.has(shape.code), selected: mapCode(state.selectedCountry) === shape.code }]"
            @click="represented.has(shape.code) && selectCountry(mapCountry(shape.code, atlas.countryStats, atlas.catalog))">
        <title>{{ shape.name }}</title>
      </path>
    </svg>
    <p>{{ atlas.names.length }} {{ atlas.names.length === 1 ? 'country' : 'countries' }} represented</p>
    <section v-if="state.selectedCountry" class="border-top pt-2" :aria-label="'Works from ' + state.selectedCountry">
      <h3>{{ state.selectedCountry }}</h3>
      <label>Filter works in country <input v-model="state.search" type="search" class="form-control"></label>
      <ul><li v-for="book in atlas.currentBooks.slice(0, 20)" :key="book.id">{{ book.title }} — {{ book.author }}</li></ul>
      <button type="button" class="btn btn-outline-secondary me-2" :disabled="!atlas.currentBooks.length"
              @click="downloadWorksCsv(atlas.currentBooks, state.selectedCountry + '_books.csv')">Export matching works</button>
    </section>
    <button v-if="state.continent || state.region || state.selectedCountry" type="button" class="btn canon-add align-self-start"
            :disabled="!atlas.currentBooks.length" @click="emit('select', atlas.selection)">
      View in Collection ({{ atlas.currentBooks.length }})
    </button>
  </section>
</template>
