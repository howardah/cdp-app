<script setup lang="ts">
import { computed, ref, watch } from "vue";
import type { ParameterDefinition, ParameterValue } from "../../processes";

const props = defineProps<{
  parameter: ParameterDefinition;
  value?: ParameterValue;
  issue?: string;
}>();
const emit = defineEmits<{
  setNumber: [parameter: ParameterDefinition, value: string];
  setValue: [parameterId: string, value: ParameterValue];
  chooseFile: [parameter: ParameterDefinition];
  touched: [field: string];
}>();

const fieldId = computed(() => `parameter-${props.parameter.id}`);
const described = computed(() => `help-${fieldId.value} error-${fieldId.value}`);
const touched = () => emit("touched", `parameter.${props.parameter.id}`);
const usesFile = computed(() => props.parameter.kind === "file" || props.value?.kind === "file");

// The text being typed is kept as typed. Echoing the parsed number back would
// erase unfinished entries: "0.0" would become "0", and "-" would vanish.
const asText = (value?: ParameterValue) =>
  value?.kind === "number" && Number.isFinite(value.value) ? String(value.value) : "";
const draft = ref(asText(props.value));
const lastNumber = ref(draft.value);
watch(
  () => props.value,
  (value) => {
    if (value?.kind !== "number") return;
    const typed = draft.value === "" ? NaN : Number(draft.value);
    if (!Object.is(typed, value.value)) draft.value = asText(value);
    if (Number.isFinite(value.value)) lastNumber.value = draft.value;
  },
);
function onNumber(event: Event) {
  draft.value = (event.target as HTMLInputElement).value;
  emit("setNumber", props.parameter, draft.value);
}

const range = computed(() => {
  if (!("min" in props.parameter || "max" in props.parameter)) return "";
  const { min, max } = props.parameter as { min?: number; max?: number };
  if (min !== undefined && max !== undefined) return `${min} to ${max}`;
  if (min !== undefined) return `${min} or more`;
  return max !== undefined ? `up to ${max}` : "";
});
</script>

<template>
  <div class="field">
    <label v-if="parameter.kind === 'flag'" class="flag" :for="fieldId">
      <input
        :id="fieldId"
        type="checkbox"
        :checked="value?.kind === 'flag' && value.value"
        :aria-describedby="described"
        @change="
          emit('setValue', parameter.id, {
            kind: 'flag',
            value: ($event.target as HTMLInputElement).checked,
          })
        "
      />
      {{ parameter.label }}
    </label>
    <label v-else :for="fieldId">
      {{ parameter.label }}
      <small v-if="parameter.unit || range">{{
        [parameter.unit, range].filter(Boolean).join(", ")
      }}</small>
    </label>
    <select
      v-if="parameter.kind === 'choice'"
      :id="fieldId"
      :value="value?.kind === 'choice' ? value.value : ''"
      :aria-invalid="Boolean(issue)"
      :aria-describedby="described"
      @change="
        emit('setValue', parameter.id, {
          kind: 'choice',
          value: ($event.target as HTMLSelectElement).value,
        })
      "
    >
      <option v-for="choice in parameter.choices" :key="choice.value" :value="choice.value">
        {{ choice.label }}
      </option>
    </select>
    <template v-else-if="parameter.kind !== 'flag'">
      <div
        v-if="parameter.kind === 'numberOrBreakpoint'"
        class="value-source"
        role="group"
        :aria-label="`${parameter.label} source`"
      >
        <button
          type="button"
          :aria-pressed="!usesFile"
          @click="usesFile && emit('setNumber', parameter, lastNumber)"
        >
          Fixed value
        </button>
        <button
          type="button"
          :aria-pressed="usesFile"
          @click="usesFile || emit('setValue', parameter.id, { kind: 'file', path: '' })"
        >
          Vary over time
        </button>
      </div>
      <div v-if="usesFile" class="path-row">
        <input
          :id="fieldId"
          type="text"
          spellcheck="false"
          autocomplete="off"
          :value="value?.kind === 'file' ? value.path : ''"
          :placeholder="
            parameter.kind === 'numberOrBreakpoint'
              ? 'Breakpoint file with time and value pairs'
              : 'Choose a file or type its path'
          "
          :aria-invalid="Boolean(issue)"
          :aria-describedby="described"
          @input="
            emit('setValue', parameter.id, {
              kind: 'file',
              path: ($event.target as HTMLInputElement).value,
            })
          "
          @change="touched"
        />
        <button type="button" class="secondary-button" @click="emit('chooseFile', parameter)">
          Choose…
        </button>
      </div>
      <input
        v-else
        :id="fieldId"
        type="number"
        :min="'min' in parameter ? parameter.min : undefined"
        :max="'max' in parameter ? parameter.max : undefined"
        :step="
          ('step' in parameter && parameter.step) || (parameter.kind === 'integer' ? 1 : 'any')
        "
        :value="draft"
        :aria-invalid="Boolean(issue)"
        :aria-describedby="described"
        @input="onNumber"
        @blur="touched"
      />
    </template>
    <p :id="`help-${fieldId}`" class="field-help">{{ parameter.description }}</p>
    <p v-if="issue" :id="`error-${fieldId}`" class="field-error">{{ issue }}</p>
  </div>
</template>
