<script setup>
import { computed, ref, watch } from 'vue'
import { getCountryCode, getCountryFlag } from '../utils/dataUtils.js'

const props = defineProps({
  countryName: { type: String, default: '' },
})

const code = computed(() => getCountryCode(props.countryName))
const flag = computed(() => getCountryFlag(props.countryName))
const failed = ref(false)
watch(() => props.countryName, () => { failed.value = false })
</script>

<template>
  <img v-if="countryName && code && !failed" data-testid="country-flag"
       :src="`https://flagcdn.com/w40/${code.toLowerCase()}.png`"
       :alt="`${countryName} flag`" :title="`${countryName} (${code})`"
       style="width: 20px; height: 15px; vertical-align: middle; margin-right: .5rem; border-radius: 2px; border: 1px solid rgba(0,0,0,.1); display: inline-block; background-color: #eee"
       @error="failed = true">
  <span v-else-if="countryName" data-testid="country-flag"
        :title="code ? `${countryName} (${code})` : `No code for ${countryName}`">{{ flag }}</span>
</template>
