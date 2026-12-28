<script setup lang="ts">
import { writesFile } from "../../processes";
import type { OutputDefinition } from "../../processes";
import StepSection from "./StepSection.vue";

defineProps<{
  state?: string;
  output: OutputDefinition;
  outputPath: string;
  issueFor: (field: string) => string | undefined;
}>();
defineEmits<{
  "update:outputPath": [value: string];
  chooseOutput: [];
  touched: [field: string];
}>();
</script>
<template>
  <StepSection
    :number="4"
    title="Output"
    :hint="
      writesFile(output)
        ? 'A free name is suggested beside your input. Existing files are never overwritten.'
        : 'This process writes no file. Its report appears below when it finishes.'
    "
    :state="state"
  >
    <div v-if="writesFile(output)" class="field">
      <label for="output-path">Save as</label>
      <div class="path-row">
        <input
          id="output-path"
          :value="outputPath"
          type="text"
          spellcheck="false"
          autocomplete="off"
          placeholder="Choose a destination or type its path"
          :aria-invalid="Boolean(issueFor('output'))"
          aria-describedby="error-output"
          @input="$emit('update:outputPath', ($event.target as HTMLInputElement).value)"
          @change="$emit('touched', 'output')"
        /><button type="button" class="secondary-button" @click="$emit('chooseOutput')">
          Choose…
        </button>
      </div>
      <p v-if="issueFor('output')" id="error-output" class="field-error">
        {{ issueFor("output") }}
      </p>
    </div>
  </StepSection>
</template>
