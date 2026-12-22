<script setup>
import { ref } from 'vue'
import { Download } from '@lucide/vue'
import { downloadText, downloadWorksCsv } from '../utils/downloadText.js'
import { formatMDExport } from '../utils/dataUtils.js'
import { exportStatsPDF, generateStatsMarkdown } from '../utils/statsGenerator.js'

const props = defineProps({
  books: { type: Array, required: true },
  scope: { type: String, required: true },
  scopeDetails: { type: Array, default: () => [] },
})
const menu = ref(null)
const summary = ref(null)
const status = ref('')

function close() {
  menu.value.open = false
  summary.value.focus()
}

async function copy(text) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text)
  } else {
    const input = document.createElement('textarea')
    input.value = text
    document.body.append(input)
    try {
      input.select()
      if (!document.execCommand('copy')) throw new Error('Copy failed')
    } finally {
      input.remove()
      summary.value.focus()
    }
  }
  status.value = 'Copied as Markdown.'
}

async function run(format) {
  close()
  status.value = ''
  const { books, scope, scopeDetails } = props
  try {
    if (format === 'csv') downloadWorksCsv(books, 'library_filtered.csv')
    else if (format === 'pdf') await exportStatsPDF(books, null, scope, scopeDetails)
    else if (format === 'works') downloadText(formatMDExport(books), 'library_filtered.md', 'text/markdown;charset=utf-8')
    else if (format === 'copyWorks') await copy(formatMDExport(books))
    else {
      const text = generateStatsMarkdown(books, null, scope)
      if (format === 'copyReport') await copy(text)
      else downloadText(text, 'collection_statistics_report.md', 'text/markdown;charset=utf-8')
    }
  } catch {
    status.value = 'Could not export the collection.'
  }
}
</script>

<template>
  <details v-if="books.length" ref="menu" class="catalog-tools vue-collection-export" @keydown.esc.prevent="close"
           @blur="event => { if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false }">
    <summary ref="summary" aria-label="Export" class="btn btn-sm btn-outline-secondary d-flex align-items-center gap-1" title="Export">
      <Download :size="14" aria-hidden="true" />Export
    </summary>
    <div class="tools-panel shadow">
      <button type="button" aria-describedby="vue-works-csv-fields" @click="run('csv')">CSV</button>
      <small id="vue-works-csv-fields" class="px-2">7 columns · title, author, year, country, original language, pages and category.</small>
      <button type="button" @click="run('works')">Download Markdown list</button>
      <button type="button" @click="run('copyWorks')">Copy Markdown list</button>
      <div class="tools-heading">Statistics · {{ scope }} · {{ books.length }} works</div>
      <button type="button" @click="run('pdf')">Statistics as PDF</button>
      <button type="button" @click="run('report')">Statistics as Markdown</button>
      <button type="button" @click="run('copyReport')">Copy statistics as Markdown</button>
    </div>
  </details>
  <p v-if="status" role="status">{{ status }}</p>
</template>
