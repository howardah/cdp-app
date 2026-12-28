<script setup lang="ts">
import AppIcon from "../AppIcon.vue";
import { channelWarning, fileTypeLabel } from "../../processes";
import type { InputDefinition, ModeDefinition } from "../../processes";
import type { Inspection } from "../../composables/useInspection";
import StepSection from "./StepSection.vue";

const props = defineProps<{
  state?: string;
  mode: ModeDefinition;
  inputs: Record<string, string[]>;
  issueFor: (field: string) => string | undefined;
  inspectionFor: (inputId: string, path: string) => Inspection | undefined;
}>();
const emit = defineEmits<{
  chooseInput: [inputId: string, index: number];
  updateInput: [inputId: string, index: number, value: string];
  addInput: [inputId: string];
  removeInput: [inputId: string, index: number];
  moveInput: [inputId: string, index: number, delta: number];
  touched: [field: string];
}>();

const fileFacts = (inputId: string, path: string) => {
  const file = props.inspectionFor(inputId, path)?.file;
  if (!file) return "";
  return [
    file.durationSeconds !== undefined && `${file.durationSeconds.toFixed(2)} s`,
    file.sampleRate && `${(file.sampleRate / 1000).toFixed(1)} kHz`,
    file.channels && `${file.channels} ch`,
    file.sampleFormat,
  ]
    .filter(Boolean)
    .join(", ");
};
const problem = (input: InputDefinition, path: string) => {
  const inspection = props.inspectionFor(input.id, path);
  return inspection?.error ?? channelWarning(input, inspection?.file?.channels);
};
</script>

<template>
  <StepSection
    :number="1"
    title="Input"
    hint="Choose files already on your computer. They are never changed."
    :state="state"
  >
    <div v-for="input in mode.inputs" :key="input.id" class="field">
      <label :for="`input-${input.id}-0`"
        >{{ input.label }} <small>{{ input.fileTypes.map(fileTypeLabel).join(", ") }}</small></label
      >
      <template v-for="(path, index) in inputs[input.id]" :key="`${input.id}-${index}`">
        <div class="path-row">
          <input
            :id="`input-${input.id}-${index}`"
            :value="path"
            type="text"
            spellcheck="false"
            autocomplete="off"
            :aria-label="index ? `${input.label} ${index + 1}` : undefined"
            :aria-invalid="Boolean(issueFor(`input.${input.id}`))"
            :aria-describedby="`help-input-${input.id} error-input-${input.id}`"
            placeholder="Choose a file or type its path"
            @input="emit('updateInput', input.id, index, ($event.target as HTMLInputElement).value)"
            @change="emit('touched', `input.${input.id}`)"
          />
          <button
            type="button"
            class="secondary-button"
            @click="emit('chooseInput', input.id, index)"
          >
            Choose…
          </button>
          <template v-if="input.ordered && inputs[input.id].length > 1">
            <button
              type="button"
              class="square-button"
              :disabled="index === 0"
              :aria-label="`Move file ${index + 1} up`"
              @click="emit('moveInput', input.id, index, -1)"
            >
              <AppIcon name="arrow-up" />
            </button>
            <button
              type="button"
              class="square-button"
              :disabled="index === inputs[input.id].length - 1"
              :aria-label="`Move file ${index + 1} down`"
              @click="emit('moveInput', input.id, index, 1)"
            >
              <AppIcon name="arrow-down" />
            </button>
          </template>
          <button
            v-if="inputs[input.id].length > Math.max(1, input.minItems)"
            type="button"
            class="square-button"
            :aria-label="`Remove file ${index + 1}`"
            @click="emit('removeInput', input.id, index)"
          >
            <AppIcon name="x" />
          </button>
        </div>
        <p v-if="fileFacts(input.id, path)" class="file-facts">{{ fileFacts(input.id, path) }}</p>
        <p v-if="problem(input, path)" class="field-error" role="status">
          {{ problem(input, path) }}
        </p>
      </template>
      <button
        v-if="input.maxItems === null || inputs[input.id].length < input.maxItems"
        type="button"
        class="text-button"
        @click="emit('addInput', input.id)"
      >
        Add another file
      </button>
      <p :id="`help-input-${input.id}`" class="field-help">{{ input.description }}</p>
      <p v-if="issueFor(`input.${input.id}`)" :id="`error-input-${input.id}`" class="field-error">
        {{ issueFor(`input.${input.id}`) }}
      </p>
    </div>
  </StepSection>
</template>
