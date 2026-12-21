<script setup>
import { computed, ref } from 'vue'
import { overviewGroups, rankedGroups } from '../utils/overview.js'
import { useLibraryStore } from './libraryStore.js'
import CollectionExports from './CollectionExports.vue'

const emit = defineEmits(['select'])
const library = useLibraryStore()
const fields = [
  ['author', 'Authors'], ['country', 'Countries'], ['language', 'Languages'],
  ['century', 'Centuries'], ['region', 'Regions'], ['continent', 'Continents'], ['tag', 'Tags'],
]
const field = ref('author')
const search = ref('')
const limit = ref(20)
const groups = computed(() => overviewGroups(library.books))
const rows = computed(() => rankedGroups(groups.value[field.value], search.value))
</script>

<template>
  <section class="card p-3" aria-label="Overview">
    <h2>Overview</h2>
    <CollectionExports :books="library.books" scope="Full canon" />
    <div class="d-flex flex-wrap gap-2 my-2">
      <label>Explore by
        <select v-model="field" class="form-select" @change="search = ''; limit = 20">
          <option v-for="[key, label] in fields" :key="key" :value="key">{{ label }}</option>
        </select>
      </label>
      <label>Search indicators
        <input v-model="search" type="search" class="form-control" @input="limit = 20">
      </label>
    </div>
    <table v-if="rows.length" class="table" aria-label="Collection indicators">
      <thead><tr><th scope="col">Group</th><th scope="col">Works</th></tr></thead>
      <tbody>
        <tr v-for="item in rows.slice(0, limit)" :key="item.label">
          <td><button type="button" class="btn btn-link p-0" @click="emit('select', { group: item })">{{ item.label }}</button></td>
          <td>{{ item.count }}</td>
        </tr>
      </tbody>
    </table>
    <p v-else>No matching indicators.</p>
    <button v-if="limit < rows.length" type="button" class="btn btn-outline-secondary" @click="limit += 20">Show more</button>
  </section>
</template>
