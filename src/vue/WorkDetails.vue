<script setup>
import { computed, ref, useId } from 'vue'

const { book } = defineProps({ book: { type: Object, required: true } })
const descriptionId = useId()
const expanded = ref(false)
const facts = computed(() => [book.year, book.category, book.pages && book.pages + ' pages'].filter(Boolean))
const geography = computed(() => [book.region, book.continent].filter(Boolean))
const description = computed(() => {
  const value = book.description?.trim()
  return value && !/^A book from .+\.$/i.test(value) ? value : ''
})
const characters = computed(() => Array.from(description.value.replace(/\s+/g, ' ')))
const isLong = computed(() => characters.value.length > 320)
const excerpt = computed(() => {
  const preview = characters.value.slice(0, 320).join('')
  const space = preview.lastIndexOf(' ')
  return (space > 256 ? preview.slice(0, space) : preview) + '…'
})
</script>

<template>
  <section class="work-details" :aria-label="'Details for ' + book.title">
    <h3 class="work-details-title">{{ book.title }}</h3>
    <div class="work-facts">
      <p v-if="facts.length">{{ facts.join(' · ') }}</p>
      <p v-if="geography.length">{{ geography.join(' · ') }}</p>
      <p v-if="book.tags?.length">{{ book.tags.join(' · ') }}</p>
      <p>
        {{ book.read ? 'Read' : book.startedOn ? 'In progress' : 'Unread' }}
        <template v-if="book.startedOn"> · Started on <time>{{ book.startedOn }}</time></template>
        <template v-if="book.finishedOn"> · Finished on <time>{{ book.finishedOn }}</time></template>
      </p>
    </div>
    <div>
      <h4>Description</h4>
      <button v-if="isLong" type="button" class="btn btn-sm btn-outline-secondary"
              :aria-controls="descriptionId" :aria-expanded="expanded" @click="expanded = !expanded">
        {{ expanded ? 'Show less' : 'Read full description' }}
      </button>
      <p :id="descriptionId">{{ isLong && !expanded ? excerpt : description || 'No description available for this work.' }}</p>
    </div>
  </section>
</template>
