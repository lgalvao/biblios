<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { Check, ChevronRight, Edit2, Globe2, Plus, RefreshCw, Save, Search, Trash2, X } from '@lucide/vue'
import originalGeoscheme from '../../un-geoscheme-subregions-countries.json' with { type: 'json' }
import { defaultAliases, continentMap } from '../utils/atlasDefaults.js'
import { getCountryFlag } from '../utils/dataUtils.js'
import { useLibraryStore } from './libraryStore.js'

const props = defineProps({
  requiresReview: Boolean,
  reviewVersion: { type: Number, default: 0 },
  savedMappings: { type: Object, default: null },
})
const emit = defineEmits(['sync-success', 'sync-error'])
const library = useLibraryStore()
const geoscheme = ref({})
const aliases = ref({})
const activeContinent = ref('EU')
const activeRegion = ref('')
const newRegionName = ref('')
const newCountryName = ref('')
const newAliasName = ref('')
const newAliasTarget = ref('')
const aliasSearch = ref('')
const editingRegion = ref(null)
const editingCountry = ref(null)
const isSaving = ref(false)
const isLoading = ref(true)
const reviewedConflict = ref(false)

watch(() => props.reviewVersion, () => { reviewedConflict.value = false })
watch(() => props.requiresReview, required => { if (!required) reviewedConflict.value = false })

const activeContinentRegions = computed(() => geoscheme.value[activeContinent.value] || [])
const activeRegionObj = computed(() => activeContinentRegions.value.find(region => Object.keys(region)[0] === activeRegion.value))
const activeRegionCountries = computed(() => activeRegionObj.value ? Object.values(activeRegionObj.value)[0] : [])
const allRegions = computed(() => Object.entries(geoscheme.value).flatMap(([code, regions]) => regions.map(region => ({
  name: Object.keys(region)[0], continent: continentMap[code] || code,
}))).sort((a, b) => a.name.localeCompare(b.name)))
const allCountries = computed(() => [...new Set(Object.values(geoscheme.value).flatMap(regions =>
  regions.flatMap(region => Object.values(region)[0])))].sort())
const filteredAliases = computed(() => Object.entries(aliases.value)
  .filter(([alias, target]) => alias.toLowerCase().includes(aliasSearch.value.toLowerCase()) ||
    target.toLowerCase().includes(aliasSearch.value.toLowerCase()))
  .sort(([a], [b]) => a.localeCompare(b)))

onMounted(async () => {
  try {
    const response = await fetch('/api/regions')
    if (!response.ok) throw new Error('Could not load mappings')
    const data = await response.json()
    geoscheme.value = data.geoscheme || {}
    aliases.value = data.aliases || {}
  } catch {
    geoscheme.value = structuredClone(originalGeoscheme)
    aliases.value = { ...defaultAliases }
  } finally {
    activeRegion.value = Object.keys(activeContinentRegions.value[0] || {})[0] || ''
    isLoading.value = false
  }
})

function selectContinent(code) {
  activeContinent.value = code
  activeRegion.value = Object.keys((geoscheme.value[code] || [])[0] || {})[0] || ''
}

function addRegion(event) {
  event.preventDefault()
  const name = newRegionName.value.trim()
  if (!name) return
  if (activeContinentRegions.value.some(region => Object.keys(region)[0].toLowerCase() === name.toLowerCase())) {
    window.alert(`Region "${name}" already exists in this continent.`)
    return
  }
  geoscheme.value = { ...geoscheme.value, [activeContinent.value]: [...activeContinentRegions.value, { [name]: [] }] }
  activeRegion.value = name
  newRegionName.value = ''
}

function renameRegion(name) {
  const nextName = editingRegion.value?.newName.trim()
  if (!nextName || nextName === name) { editingRegion.value = null; return }
  geoscheme.value = {
    ...geoscheme.value,
    [activeContinent.value]: activeContinentRegions.value.map(region => {
      const currentName = Object.keys(region)[0]
      return currentName === name ? { [nextName]: region[currentName] } : region
    }),
  }
  if (activeRegion.value === name) activeRegion.value = nextName
  editingRegion.value = null
}

function deleteRegion(name) {
  const region = activeContinentRegions.value.find(item => Object.keys(item)[0] === name)
  if (region && Object.values(region)[0].length) {
    window.alert(`Cannot delete region "${name}" because it contains countries. Please move or remove the countries first.`)
    return
  }
  if (!window.confirm(`Are you sure you want to delete the region "${name}"?`)) return
  const regions = activeContinentRegions.value.filter(item => Object.keys(item)[0] !== name)
  geoscheme.value = { ...geoscheme.value, [activeContinent.value]: regions }
  if (activeRegion.value === name) activeRegion.value = Object.keys(regions[0] || {})[0] || ''
}

function addCountry(event) {
  event.preventDefault()
  const country = newCountryName.value.trim()
  if (!country || !activeRegion.value) return
  const match = Object.entries(geoscheme.value).flatMap(([code, regions]) => regions.flatMap(region => {
    const name = Object.keys(region)[0]
    return Object.values(region)[0].some(value => value.toLowerCase() === country.toLowerCase())
      ? [{ name, code }] : []
  }))[0]
  if (match) {
    window.alert(`"${country}" already exists in ${continentMap[match.code] || match.code} (${match.name}).`)
    return
  }
  geoscheme.value = {
    ...geoscheme.value,
    [activeContinent.value]: activeContinentRegions.value.map(region => {
      const name = Object.keys(region)[0]
      return name === activeRegion.value ? { [name]: [...region[name], country].sort() } : region
    }),
  }
  newCountryName.value = ''
}

function renameCountry(name) {
  const nextName = editingCountry.value?.newName.trim()
  if (!nextName || nextName === name) { editingCountry.value = null; return }
  const all = Object.values(geoscheme.value).flat().flatMap(region => Object.values(region)[0])
  if (all.includes(nextName)) {
    window.alert(`Country "${nextName}" already exists in the mapping configuration.`)
    return
  }
  geoscheme.value = {
    ...geoscheme.value,
    [activeContinent.value]: activeContinentRegions.value.map(region => {
      const regionName = Object.keys(region)[0]
      return regionName === activeRegion.value
        ? { [regionName]: region[regionName].map(country => country === name ? nextName : country).sort() }
        : region
    }),
  }
  aliases.value = Object.fromEntries(Object.entries(aliases.value).map(([alias, target]) => [alias, target === name ? nextName : target]))
  editingCountry.value = null
}

function moveCountry(country, targetRegion) {
  if (!targetRegion) return
  let targetCode = activeContinent.value
  let found = false
  const next = Object.fromEntries(Object.entries(geoscheme.value).map(([code, regions]) => [code, regions.map(region => {
    const name = Object.keys(region)[0]
    if (region[name].includes(country)) {
      found = true
      return { [name]: region[name].filter(value => value !== country) }
    }
    if (name === targetRegion) targetCode = code
    return region
  })]))
  if (!found) return
  next[targetCode] = next[targetCode].map(region => {
    const name = Object.keys(region)[0]
    return name === targetRegion ? { [name]: [...region[name], country].sort() } : region
  })
  geoscheme.value = next
}

function removeCountry(country) {
  if (!window.confirm(`Are you sure you want to remove "${country}" from the geographic mappings?`)) return
  geoscheme.value = {
    ...geoscheme.value,
    [activeContinent.value]: activeContinentRegions.value.map(region => {
      const name = Object.keys(region)[0]
      return name === activeRegion.value ? { [name]: region[name].filter(value => value !== country) } : region
    }),
  }
}

function addAlias(event) {
  event.preventDefault()
  const alias = newAliasName.value.trim().toLowerCase()
  const target = newAliasTarget.value.trim()
  if (!alias || !target) return
  if (aliases.value[alias]) {
    window.alert(`Alias "${alias}" already exists (currently maps to "${aliases.value[alias]}").`)
    return
  }
  aliases.value = { ...aliases.value, [alias]: target }
  newAliasName.value = ''
  newAliasTarget.value = ''
}

function removeAlias(alias) {
  const next = { ...aliases.value }
  delete next[alias]
  aliases.value = next
}

async function save() {
  isSaving.value = true
  try {
    emit(await library.saveMappings({ geoscheme: geoscheme.value, aliases: aliases.value }) ? 'sync-success' : 'sync-error')
  } catch {
    emit('sync-error')
  } finally {
    isSaving.value = false
  }
}

function reset() {
  if (!window.confirm('Are you sure you want to reset all mappings and aliases to the system defaults? This will overwrite your current configuration on disk.')) return
  geoscheme.value = structuredClone(originalGeoscheme)
  aliases.value = { ...defaultAliases }
  activeRegion.value = Object.keys(geoscheme.value[activeContinent.value]?.[0] || {})[0] || ''
}
</script>

<template>
  <section class="card shadow-sm border p-4 mb-4 bg-body-tertiary animate-fade" aria-label="Atlas Mapping Editor">
    <header class="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 border-bottom pb-3 mb-4">
      <div>
        <h2 class="h4 m-0 fw-bold d-flex align-items-center gap-2"><Globe2 class="text-primary" :size="22" />Atlas Mapping Editor</h2>
        <p class="text-muted small m-0 mt-1">Customize how countries map to subregions and continents. Changes will retroactively normalize library book data.</p>
      </div>
      <div class="d-flex align-items-center gap-2">
        <button type="button" class="btn btn-outline-danger btn-sm d-flex align-items-center gap-2" :disabled="isSaving || isLoading" @click="reset">
          <RefreshCw :size="14" />Reset Defaults
        </button>
        <button type="button" class="btn btn-primary btn-sm d-flex align-items-center gap-2 px-3 fw-bold"
                :disabled="isSaving || isLoading || library.syncStatus !== 'synced' || (props.requiresReview && !reviewedConflict)" @click="save">
          <span v-if="isSaving" class="spinner-border spinner-border-sm" role="status" aria-hidden="true" />
          <Save v-else :size="14" />{{ isSaving ? 'Saving...' : 'Save Mappings' }}
        </button>
      </div>
    </header>

    <div v-if="props.requiresReview" class="alert alert-warning" role="alert">
      <p class="mb-2">The latest saved mappings were reloaded. Your unsaved changes are still here; review the saved snapshot before applying them again.</p>
      <details v-if="props.savedMappings" class="mb-2">
        <summary>Latest saved mapping snapshot</summary>
        <pre data-testid="saved-mapping-snapshot" class="small border rounded p-2 mt-2 overflow-auto" style="max-height: 16rem">{{ JSON.stringify(props.savedMappings, null, 2) }}</pre>
      </details>
      <label class="d-flex align-items-start gap-2">
        <input v-model="reviewedConflict" type="checkbox">
        <span>I reviewed the saved snapshot and want to keep these pending changes.</span>
      </label>
    </div>

    <div v-if="isLoading" class="p-5 text-center text-body-secondary" role="status">Loading Mappings...</div>
    <div v-else class="row g-4">
      <div class="col-12 col-md-4">
        <section class="card border shadow-sm p-3 h-100">
          <h3 class="h6 fw-bold text-uppercase text-body-secondary border-bottom pb-2 mb-3">1. Continents &amp; Regions</h3>
          <div class="d-flex flex-wrap gap-1 mb-3 bg-body-secondary p-1 rounded border" role="group" aria-label="Continents">
            <button v-for="(name, code) in continentMap" :key="code" type="button"
                    class="btn btn-sm text-uppercase fw-bold flex-fill border-0"
                    :class="activeContinent === code ? 'btn-primary shadow-sm' : 'text-body-secondary bg-transparent'"
                    :aria-pressed="activeContinent === code" @click="selectContinent(code)">{{ code }}</button>
          </div>
          <div class="mb-3 overflow-auto" style="max-height: 350px">
            <p v-if="!activeContinentRegions.length" class="small text-body-secondary text-center my-4 py-2">No regions in this continent.</p>
            <div v-else class="list-group list-group-flush border rounded">
              <div v-for="region in activeContinentRegions" :key="Object.keys(region)[0]" :data-testid="'mapping-region-' + Object.keys(region)[0]" role="button" tabindex="0"
                   class="list-group-item list-group-item-action d-flex align-items-center justify-content-between p-2"
                   :class="activeRegion === Object.keys(region)[0] ? 'active text-white bg-primary' : ''"
                   @click="activeRegion = Object.keys(region)[0]"
                   @keydown.enter.prevent="activeRegion = Object.keys(region)[0]">
                <template v-if="editingRegion?.name === Object.keys(region)[0]">
                  <div class="d-flex align-items-center gap-1 w-100" @click.stop>
                    <input v-model="editingRegion.newName" type="text" class="form-control form-control-sm" aria-label="Rename region">
                    <button data-testid="confirm-edit-region" type="button" class="btn btn-sm btn-success p-1 text-white border-0" aria-label="Save region name" @click="renameRegion(Object.keys(region)[0])"><Check :size="14" /></button>
                    <button data-testid="cancel-edit-region" type="button" class="btn btn-sm btn-danger p-1 text-white border-0" aria-label="Cancel region rename" @click="editingRegion = null"><X :size="14" /></button>
                  </div>
                </template>
                <template v-else>
                  <div class="d-flex align-items-center gap-2 overflow-hidden me-2"><ChevronRight :size="14" /><span class="text-truncate small fw-medium">{{ Object.keys(region)[0] }}</span></div>
                  <div class="d-flex align-items-center gap-1" @click.stop>
                    <span class="badge rounded-pill me-1 bg-secondary-subtle text-secondary-emphasis border">{{ Object.values(region)[0].length }}</span>
                    <button :data-testid="'edit-region-' + Object.keys(region)[0]" type="button" class="btn btn-link btn-xs p-0 border-0 text-muted" :aria-label="'Edit region ' + Object.keys(region)[0]" @click="editingRegion = { name: Object.keys(region)[0], newName: Object.keys(region)[0] }"><Edit2 :size="12" /></button>
                    <button :data-testid="'delete-region-' + Object.keys(region)[0]" type="button" class="btn btn-link btn-xs p-0 border-0 text-danger" :aria-label="'Delete region ' + Object.keys(region)[0]" @click="deleteRegion(Object.keys(region)[0])"><Trash2 :size="12" /></button>
                  </div>
                </template>
              </div>
            </div>
          </div>
          <form class="mt-auto border-top pt-3" aria-label="Add region" @submit="addRegion">
            <div class="input-group input-group-sm"><input v-model="newRegionName" type="text" class="form-control" placeholder="New region name..." aria-label="New region name">
              <button class="btn btn-outline-primary d-flex align-items-center gap-1" type="submit"><Plus :size="14" />Add</button></div>
          </form>
        </section>
      </div>

      <div class="col-12 col-md-4">
        <section class="card border shadow-sm p-3 h-100">
          <h3 class="h6 fw-bold text-uppercase text-body-secondary border-bottom pb-2 mb-3">2. Countries in {{ activeRegion || 'Selected Region' }}</h3>
          <div class="mb-3 overflow-auto flex-fill" style="max-height: 350px; min-height: 350px">
            <p v-if="!activeRegion" class="small text-body-secondary text-center my-5 py-4">Create or select a region to manage countries.</p>
            <p v-else-if="!activeRegionCountries.length" class="small text-body-secondary text-center my-5 py-4">No countries mapped to this region yet.</p>
            <div v-else class="list-group list-group-flush border rounded">
              <div v-for="country in activeRegionCountries" :key="country" class="list-group-item p-2 d-flex align-items-center justify-content-between">
                <div v-if="editingCountry?.name === country" class="d-flex align-items-center gap-1 w-100">
                  <input v-model="editingCountry.newName" type="text" class="form-control form-control-sm" :aria-label="'Rename ' + country">
                  <button data-testid="confirm-edit-country" type="button" class="btn btn-sm btn-success p-1 text-white border-0" aria-label="Save country name" @click="renameCountry(country)"><Check :size="14" /></button>
                  <button data-testid="cancel-edit-country" type="button" class="btn btn-sm btn-danger p-1 text-white border-0" aria-label="Cancel country rename" @click="editingCountry = null"><X :size="14" /></button>
                </div>
                <template v-else>
                  <span class="small fw-medium text-truncate me-2"><span aria-hidden="true">{{ getCountryFlag(country) }}</span> {{ country }}</span>
                  <div class="d-flex align-items-center gap-1">
                    <select class="form-select form-select-xs py-0 px-1 border-0 bg-body-secondary text-body-secondary small" style="width: 90px; font-size: .65rem; height: 24px" :aria-label="'Move ' + country + ' to region'" value="" @change="moveCountry(country, $event.target.value)">
                      <option value="" disabled>Move to...</option><option v-for="region in allRegions.filter(item => item.name !== activeRegion)" :key="region.continent + region.name" :value="region.name">{{ region.name }} ({{ region.continent }})</option>
                    </select>
                    <button :data-testid="'edit-country-' + country" type="button" class="btn btn-link btn-xs p-0 border-0 text-muted" :aria-label="'Edit country ' + country" @click="editingCountry = { name: country, newName: country }"><Edit2 :size="12" /></button>
                    <button :data-testid="'delete-country-' + country" type="button" class="btn btn-link btn-xs p-0 border-0 text-danger" :aria-label="'Remove country ' + country" @click="removeCountry(country)"><Trash2 :size="12" /></button>
                  </div>
                </template>
              </div>
            </div>
          </div>
          <form class="mt-auto border-top pt-3" aria-label="Add country" @submit="addCountry">
            <div class="input-group input-group-sm"><input v-model="newCountryName" type="text" class="form-control" placeholder="New country name..." aria-label="New country name" :disabled="!activeRegion">
              <button class="btn btn-outline-primary d-flex align-items-center gap-1" type="submit" :disabled="!activeRegion"><Plus :size="14" />Add</button></div>
          </form>
        </section>
      </div>

      <div class="col-12 col-md-4">
        <section class="card border shadow-sm p-3 h-100">
          <h3 class="h6 fw-bold text-uppercase text-body-secondary border-bottom pb-2 mb-3">3. Country Aliases</h3>
          <label class="input-group input-group-sm mb-3"><span class="input-group-text bg-body-secondary border-end-0 text-body-secondary"><Search :size="12" /></span>
            <input v-model="aliasSearch" type="search" class="form-control border-start-0" placeholder="Search aliases..." aria-label="Search aliases"></label>
          <div class="mb-3 overflow-auto flex-fill" style="max-height: 290px; min-height: 290px">
            <p v-if="!filteredAliases.length" class="small text-body-secondary text-center my-5 py-4">No aliases match your search.</p>
            <div v-else class="list-group list-group-flush border rounded">
              <div v-for="[alias, target] in filteredAliases" :key="alias" class="list-group-item p-2 d-flex align-items-center justify-content-between bg-transparent">
                <div class="d-flex flex-column overflow-hidden me-2"><span class="small fw-bold text-body text-truncate">"{{ alias }}"</span><span class="small text-body-secondary text-truncate">→ {{ target }}</span></div>
                <button :data-testid="'delete-alias-' + alias" type="button" class="btn btn-link btn-xs p-0 border-0 text-danger ms-2" :aria-label="'Delete alias ' + alias" @click="removeAlias(alias)"><Trash2 :size="12" /></button>
              </div>
            </div>
          </div>
          <form class="mt-auto border-top pt-3" aria-label="Add alias" @submit="addAlias">
            <div class="row g-2"><div class="col-5"><input v-model="newAliasName" type="text" class="form-control form-control-sm" placeholder="Alias (e.g. uk)" aria-label="Alias"></div>
              <div class="col-7"><div class="input-group input-group-sm"><input v-model="newAliasTarget" type="text" class="form-control form-control-sm" placeholder="Official country..." aria-label="Official country" list="vue-alias-targets">
                <datalist id="vue-alias-targets"><option v-for="country in allCountries" :key="country" :value="country" /></datalist>
                <button class="btn btn-outline-primary" type="submit" aria-label="Add alias"><Plus :size="12" /></button></div></div></div>
          </form>
        </section>
      </div>
    </div>
  </section>
</template>
