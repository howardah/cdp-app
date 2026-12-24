<script setup lang="ts">
import { computed } from "vue";
import type { ModeDefinition, ParameterDefinition, ParameterValue } from "../../processes";
import ProcessParameterField from "./ProcessParameterField.vue";
import StepSection from "./StepSection.vue";

const props = defineProps<{
  state?: string;
  mode: ModeDefinition;
  values: Record<string, ParameterValue>;
  issueFor: (field: string) => string | undefined;
  generalIssue: string;
}>();
const emit = defineEmits<{
  setNumber: [parameter: ParameterDefinition, value: string];
  setValue: [parameterId: string, value: ParameterValue];
  chooseFile: [parameter: ParameterDefinition];
  touched: [field: string];
}>();
const basic = computed(() => props.mode.parameters.filter((item) => !item.advanced));
const advanced = computed(() => props.mode.parameters.filter((item) => item.advanced));
const listeners = {
  setNumber: (item: ParameterDefinition, value: string) => emit("setNumber", item, value),
  setValue: (id: string, value: ParameterValue) => emit("setValue", id, value),
  chooseFile: (item: ParameterDefinition) => emit("chooseFile", item),
  touched: (field: string) => emit("touched", field),
};
</script>

<template>
  <StepSection
    :number="3"
    title="Parameters"
    :hint="
      mode.parameters.length
        ? 'Safe starting values are filled in; adjust them for your material.'
        : 'This mode has nothing to adjust.'
    "
    :state="state"
  >
    <p v-if="generalIssue" class="field-error" role="alert">{{ generalIssue }}</p>
    <ProcessParameterField
      v-for="parameter in basic"
      :key="`${mode.id}-${parameter.id}`"
      :parameter="parameter"
      :value="values[parameter.id]"
      :issue="issueFor(`parameter.${parameter.id}`)"
      v-on="listeners"
    />
    <details v-if="advanced.length" class="advanced-parameters">
      <summary>Advanced parameters ({{ advanced.length }})</summary>
      <ProcessParameterField
        v-for="parameter in advanced"
        :key="`${mode.id}-${parameter.id}`"
        :parameter="parameter"
        :value="values[parameter.id]"
        :issue="issueFor(`parameter.${parameter.id}`)"
        v-on="listeners"
      />
    </details>
  </StepSection>
</template>
