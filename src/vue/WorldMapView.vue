<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { RefreshCw, ZoomIn, ZoomOut } from '@lucide/vue'
import { collectionCountry } from '../utils/collection.js'
import { shapes, width, height } from '../utils/atlasGeometry.js'
import { mapCode } from '../utils/worldMapData.js'

const props = defineProps({
  books: { type: Array, required: true },
  selectedCountry: { type: String, default: '' },
})
const emit = defineEmits(['country-click', 'background-click'])
const view = ref({ x: 0, y: 0, scale: 1 })
const svg = ref(null)
let drag = null
let moved = false

const represented = computed(() => {
  const entries = new Map()
  for (const book of props.books) {
    const code = mapCode(book.country)
    if (!code) continue
    const names = entries.get(code) || new Map()
    const name = collectionCountry(book.country)
    names.set(name, (names.get(name) || 0) + 1)
    entries.set(code, names)
  }
  return entries
})
const selectedCode = computed(() => mapCode(props.selectedCountry))
const viewBox = computed(() => `${view.value.x} ${view.value.y} ${width / view.value.scale} ${height / view.value.scale}`)

function clamp(value, maximum) {
  return Math.max(0, Math.min(value, maximum))
}

function viewport(x, y, scale) {
  return { x: clamp(x, width - width / scale), y: clamp(y, height - height / scale), scale }
}

function zoom(factor, u = 0.5, v = 0.5) {
  const current = view.value
  const scale = Math.max(1, Math.min(12, current.scale * factor))
  const shift = 1 / current.scale - 1 / scale
  view.value = viewport(current.x + width * u * shift, current.y + height * v * shift, scale)
}

function handleWheel(event) {
  if (!event.ctrlKey && !event.metaKey && document.documentElement.scrollHeight > window.innerHeight) return
  event.preventDefault()
  const rect = svg.value.getBoundingClientRect()
  zoom(event.deltaY < 0 ? 1.2 : 1 / 1.2,
    (event.clientX - rect.left) / rect.width,
    (event.clientY - rect.top) / rect.height)
}

function startDrag(event) {
  if (!event.isPrimary || event.button !== 0) return
  moved = false
  drag = { x: event.clientX, y: event.clientY, view: { ...view.value } }
}

function pan(event) {
  if (!drag || !event.isPrimary) return
  const dx = event.clientX - drag.x
  const dy = event.clientY - drag.y
  if (!moved && Math.hypot(dx, dy) < 5) return
  moved = true
  if (drag.view.scale === 1) return
  const rect = svg.value.getBoundingClientRect()
  if (svg.value.setPointerCapture) svg.value.setPointerCapture(event.pointerId)
  const units = width / rect.width / drag.view.scale
  view.value = viewport(drag.view.x - dx * units, drag.view.y - dy * units, drag.view.scale)
}

function stopDrag() {
  drag = null
}

function stopClickAfterDrag(event) {
  if (!moved) return
  event.stopPropagation()
  moved = false
}

function countryLabel(shape) {
  const names = represented.value.get(shape.code)
  if (!names) return shape.name + ' · 0 works'
  return Array.from(names, ([name, count]) => name + ' · ' + count + (count === 1 ? ' work' : ' works')).join('\n')
}

function selectShape(shape, event) {
  emit('country-click', shape.code, event.clientX)
}

function wheelListener(event) {
  handleWheel(event)
}

onMounted(() => svg.value?.addEventListener('wheel', wheelListener, { passive: false }))
onBeforeUnmount(() => svg.value?.removeEventListener('wheel', wheelListener))
</script>

<template>
  <div class="map-view-wrapper position-relative">
    <svg ref="svg" class="interactive-svg-map" aria-label="World map" :viewBox="viewBox"
         :style="{ touchAction: view.scale === 1 ? 'pan-y' : 'none' }"
         @click="event => event.target === event.currentTarget && emit('background-click')"
         @click.capture="stopClickAfterDrag"
         @pointerdown="startDrag" @pointermove="pan" @pointerup="stopDrag"
         @pointercancel="stopDrag" @pointerleave="stopDrag">
      <g v-for="shape in shapes" :key="shape.code" :data-code="shape.code" role="button" tabindex="0"
         :aria-label="countryLabel(shape)"
         :class="['map-country', represented.has(shape.code) ? shape.color : null,
                  { 'has-books': represented.has(shape.code), selected: selectedCode === shape.code }]"
         @click.stop="selectShape(shape, $event)"
         @keydown.enter.prevent.stop="selectShape(shape, $event)"
         @keydown.space.prevent.stop="selectShape(shape, $event)">
        <title>{{ countryLabel(shape) }}</title>
        <path :d="shape.d" />
        <circle v-if="shape.point && (represented.has(shape.code) || selectedCode === shape.code)"
                :cx="shape.point[0]" :cy="shape.point[1]" r="1.65" />
      </g>
    </svg>
    <div class="map-controls-group" role="group" aria-label="Map controls">
      <button type="button" class="map-control-btn" aria-label="Zoom in map" title="Zoom In" @click="zoom(1.5)"><ZoomIn :size="16" aria-hidden="true" /></button>
      <button type="button" class="map-control-btn" aria-label="Zoom out map" title="Zoom Out" @click="zoom(1 / 1.5)"><ZoomOut :size="16" aria-hidden="true" /></button>
      <button type="button" class="map-control-btn" aria-label="Reset map view" title="Reset View"
              @click="view = { x: 0, y: 0, scale: 1 }"><RefreshCw :size="14" aria-hidden="true" /></button>
    </div>
  </div>
</template>
