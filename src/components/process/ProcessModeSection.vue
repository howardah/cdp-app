<script setup lang="ts">
import type { ProcessDefinition } from "../../processes";
import StepSection from "./StepSection.vue";

defineProps<{ state?: string; process: ProcessDefinition; modeId: string }>();
const emit = defineEmits<{ changeMode: [modeId: string] }>();

function onChange(event: Event, id: string, current: string) {
  // The change can be declined, so the radio follows the form rather than the click.
  const group = (event.target as HTMLElement).closest(".mode-options");
  const input = group?.querySelector<HTMLInputElement>(`input[value="${current}"]`);
  if (input) input.checked = true;
  emit("changeMode", id);
}
</script>
<template>
  <StepSection
    :number="2"
    title="Mode"
    :hint="
      process.modes.length === 1
        ? 'This process works in one way.'
        : 'Files and settings that still fit are kept when you switch.'
    "
    :state="state"
  >
    <div class="mode-options" role="radiogroup" aria-label="Mode">
      <label
        v-for="candidate in process.modes"
        :key="candidate.id"
        class="mode-option"
        :class="{ selected: candidate.id === modeId }"
        ><input
          name="process-mode"
          :checked="candidate.id === modeId"
          type="radio"
          :value="candidate.id"
          @change="onChange($event, candidate.id, modeId)"
        /><span
          ><strong>{{ candidate.title }}</strong
          ><small>{{ candidate.summary }}</small></span
        ></label
      >
    </div>
  </StepSection>
</template>
