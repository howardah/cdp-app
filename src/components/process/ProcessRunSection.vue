<script setup lang="ts">
import StepSection from "./StepSection.vue";

defineProps<{ state?: string; previewOpen: boolean; preview: string }>();
defineEmits<{ "update:previewOpen": [open: boolean] }>();
</script>
<template>
  <StepSection
    :number="5"
    title="Run"
    hint="Runs join the shared queue and continue if you close this window."
    :state="state"
  >
    <button
      type="button"
      class="secondary-button"
      :aria-expanded="previewOpen"
      @click="$emit('update:previewOpen', !previewOpen)"
    >
      {{ previewOpen ? "Hide" : "Show" }} CDP command
    </button>
    <pre v-if="previewOpen" class="report">{{ preview }}</pre>
    <slot />
  </StepSection>
</template>
