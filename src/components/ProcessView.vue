<script setup lang="ts">
import AppIcon from "./AppIcon.vue";
import { computed, nextTick, onUnmounted, reactive, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { confirm, open, save } from "@tauri-apps/plugin-dialog";
import {
  defaultParameterValues,
  findMode,
  findProcess,
  validateRequest,
  writesFile,
} from "../processes";
import type { ModeDefinition, ParameterDefinition, ParameterValue } from "../processes";
import { useInspection } from "../composables/useInspection";
import { useProcessRun } from "../composables/useProcessRun";
import { requestCommandPreview } from "../services/preview";
import {
  desktop,
  errorMessage,
  returnToNavigator,
  suggestOutputPath,
  type RunArtifact,
} from "../services/runtime";
import ProcessInputSection from "./process/ProcessInputSection.vue";
import ProcessModeSection from "./process/ProcessModeSection.vue";
import ProcessParametersSection from "./process/ProcessParametersSection.vue";
import ProcessOutputSection from "./process/ProcessOutputSection.vue";
import ProcessRunSection from "./process/ProcessRunSection.vue";
import ProcessResultsSection from "./process/ProcessResultsSection.vue";

const props = defineProps<{ processId: string }>();
const router = useRouter();
const route = useRoute();
const process = computed(() => findProcess(props.processId));
const modeId = ref("");
const mode = computed(() => process.value && findMode(process.value, modeId.value));
const inputs = reactive<Record<string, string[]>>({});
const values = reactive<Record<string, ParameterValue>>({});
const outputPath = ref("");
/** Once someone picks a destination, later suggestions must not replace it. */
const outputChosen = ref(false);
const formError = ref("");

const producesFile = computed(() => Boolean(mode.value && writesFile(mode.value.output)));
const request = computed(() => ({
  processId: props.processId,
  modeId: modeId.value,
  inputs: Object.fromEntries(
    Object.entries(inputs).map(([id, paths]) => [id, paths.filter((path) => path.trim())]),
  ),
  parameters: { ...values },
  outputPath: (producesFile.value && outputPath.value.trim()) || null,
}));
const issues = computed(() =>
  process.value && mode.value ? validateRequest(process.value, mode.value, request.value) : [],
);

const inspectionFor = useInspection(inputs, () => mode.value);
const {
  status,
  busy,
  artifacts,
  runError,
  artifactMessage,
  audioUrl,
  submit,
  cancel,
  play,
  reveal,
} = useProcessRun(() => {
  // The suggested file now exists, so running again needs the next free name.
  void suggestOutput();
});

// Problems appear for a field once it has been visited, or for all after Run.
const visited = reactive(new Set<string>());
const submitted = ref(false);
const issueFor = (field: string) =>
  submitted.value || visited.has(field)
    ? issues.value.find((issue) => issue.field === field)?.message
    : undefined;

type StepState = "todo" | "done" | "error";
const steps = computed(() => {
  const state = (matches: (field: string) => boolean): StepState => {
    const own = issues.value.filter((issue) => matches(issue.field));
    if (!own.length) return "done";
    return own.some((issue) => issueFor(issue.field)) ? "error" : "todo";
  };
  return [
    { id: "input", label: "Input", state: state((field) => field.startsWith("input.")) },
    { id: "mode", label: "Mode", state: "done" as StepState },
    { id: "parameters", label: "Parameters", state: state((f) => f.startsWith("parameter")) },
    { id: "output", label: "Output", state: state((field) => field === "output") },
    {
      id: "run",
      label: "Run",
      state: busy.value
        ? "running"
        : status.value === "completed"
          ? "done"
          : status.value === "failed"
            ? "error"
            : "todo",
    },
  ];
});
const stepState = (id: string) => steps.value.find((step) => step.id === id)?.state;
const statusText = computed(() => {
  const count = issues.value.length;
  if (busy.value)
    return {
      submitting: "Submitting…",
      queued: "Waiting in the queue",
      running: "Processing…",
      cancelling: "Cancelling…",
    }[status.value as "submitting" | "queued" | "running" | "cancelling"];
  if (submitted.value && count) return `${count} ${count === 1 ? "thing" : "things"} to fix`;
  if (status.value === "completed") return "Completed";
  if (status.value === "failed") return "Failed";
  if (status.value === "cancelled") return "Cancelled";
  return count ? "Fill in the steps above" : "Ready to run";
});

function initialValues(next: ModeDefinition) {
  const result: Record<string, ParameterValue> = {};
  const defaults = defaultParameterValues(next);
  for (const parameter of next.parameters) {
    const value = defaults[parameter.id];
    if (parameter.kind === "numberOrBreakpoint")
      result[parameter.id] = { kind: "number", value: parameter.default.value };
    else if (value === undefined) continue;
    else if (parameter.kind === "number" || parameter.kind === "integer")
      result[parameter.id] = {
        kind: "number",
        // Some manifests wrap plain numeric defaults in the wire format.
        value: Number(typeof value === "object" && value ? (value as any).value : value),
      };
    else if (parameter.kind === "choice")
      result[parameter.id] = { kind: "choice", value: String(value) };
    else if (parameter.kind === "flag")
      result[parameter.id] = { kind: "flag", value: Boolean(value) };
  }
  return result;
}
/** Fills the form for a mode, keeping whatever `keep` holds that still fits it. */
function applyMode(
  next: ModeDefinition,
  keep: { inputs: Record<string, string[]>; values: Record<string, ParameterValue> },
) {
  const nextInputs = Object.fromEntries(
    next.inputs.map((input) => {
      const paths = (keep.inputs[input.id] ?? []).slice(0, input.maxItems ?? undefined);
      while (paths.length < Math.max(1, input.minItems)) paths.push("");
      return [input.id, paths];
    }),
  );
  const nextValues = { ...initialValues(next), ...keep.values };
  modeId.value = next.id;
  for (const key of Object.keys(inputs)) delete inputs[key];
  for (const key of Object.keys(values)) delete values[key];
  Object.assign(inputs, nextInputs);
  Object.assign(values, nextValues);
  visited.clear();
  submitted.value = false;
  formError.value = "";
}

watch(
  [process, () => route.query.mode, () => route.query.reusePath],
  ([next, requestedMode, reusePath]) => {
    if (!next) return;
    document.title = next.title;
    const type = String(route.query.reuseType);
    const accepts = (candidate: ModeDefinition) =>
      candidate.inputs.find((input) => input.fileTypes.includes(type as never));
    const requested = typeof requestedMode === "string" && findMode(next, requestedMode);
    const reusing = typeof reusePath === "string" && reusePath !== "";
    const target =
      requested || (reusing && next.modes.find((item) => accepts(item))) || next.modes[0];
    if (!target) return;
    const input = reusing ? accepts(target) : undefined;
    outputPath.value = "";
    outputChosen.value = false;
    applyMode(target, {
      inputs: input && typeof reusePath === "string" ? { [input.id]: [reusePath] } : {},
      values: {},
    });
  },
  { immediate: true },
);

async function changeMode(nextId: string) {
  const old = mode.value;
  const next = process.value && findMode(process.value, nextId);
  if (!next || !old || next.id === old.id) return;
  const kept: Record<string, ParameterValue> = {};
  const defaults = initialValues(old);
  let losesEdits = false;
  for (const parameter of old.parameters) {
    const value = values[parameter.id];
    const match = next.parameters.find((item) => item.id === parameter.id);
    if (!match || value === undefined) continue;
    const fits =
      match.kind === parameter.kind &&
      (match.kind !== "choice" ||
        (value.kind === "choice" && match.choices.some((choice) => choice.value === value.value)));
    if (!fits) {
      losesEdits ||= JSON.stringify(value) !== JSON.stringify(defaults[parameter.id]);
      continue;
    }
    // An untouched default should become the new mode's own default.
    if (JSON.stringify(value) !== JSON.stringify(defaults[parameter.id]))
      kept[parameter.id] = value;
  }
  if (losesEdits) {
    const message =
      "Some values you changed do not fit this mode and will return to their defaults. Continue?";
    // Tauri makes window.confirm asynchronous, so it cannot be used to block.
    if (!(desktop() ? await confirm(message) : window.confirm(message))) return;
  }
  const keptInputs: Record<string, string[]> = {};
  for (const input of next.inputs) {
    const previous = old.inputs.find((item) => item.id === input.id);
    if (previous?.fileTypes.some((type) => input.fileTypes.includes(type)))
      keptInputs[input.id] = [...(inputs[input.id] ?? [])];
  }
  applyMode(next, { inputs: keptInputs, values: kept });
  if (!outputChosen.value) outputPath.value = "";
  void suggestOutput();
}

function setNumber(parameter: ParameterDefinition, value: string) {
  values[parameter.id] = { kind: "number", value: value === "" ? NaN : Number(value) };
}
function setValue(parameterId: string, value: ParameterValue) {
  values[parameterId] = value;
}
function setInput(inputId: string, index: number, value: string) {
  inputs[inputId][index] = value;
}
function addInput(id: string) {
  inputs[id].push("");
}
function removeInput(id: string, index: number) {
  inputs[id].splice(index, 1);
}
function moveInput(id: string, index: number, delta: number) {
  const list = inputs[id];
  const target = index + delta;
  if (target < 0 || target >= list.length) return;
  [list[index], list[target]] = [list[target], list[index]];
}

/** Native dialogs only exist in the desktop app; say so instead of failing silently. */
async function pick<T>(dialog: () => Promise<T | null>): Promise<T | null> {
  if (!desktop()) {
    formError.value = "Choosing files needs the desktop app. You can type a path here.";
    return null;
  }
  try {
    formError.value = "";
    return await dialog();
  } catch (error) {
    formError.value = errorMessage(error);
    return null;
  }
}
async function chooseInput(inputId: string, index: number) {
  const input = mode.value?.inputs.find((item) => item.id === inputId);
  if (!input) return;
  const picked = await pick(() => open({ multiple: input.maxItems !== 1, directory: false }));
  if (!picked) return;
  const paths = Array.isArray(picked) ? picked : [picked];
  if (!paths.length) return;
  const list = [...inputs[inputId]];
  list.splice(index, 1, ...paths);
  // Extra files take over empty rows before the list grows.
  for (let extra = paths.length - 1; extra > 0; extra--) {
    const blank = list.findIndex((path, at) => at >= index + paths.length && !path.trim());
    if (blank === -1) break;
    list.splice(blank, 1);
  }
  inputs[inputId] = list.slice(0, input.maxItems ?? undefined);
}
async function chooseParameterFile(parameter: ParameterDefinition) {
  const picked = await pick(() => open({ multiple: false, directory: false }));
  if (typeof picked === "string") values[parameter.id] = { kind: "file", path: picked };
}
async function chooseOutput() {
  const output = mode.value?.output;
  if (!output || !("extension" in output)) return;
  const extension = output.extension.replace(/^\./, "");
  const picked = await pick(() =>
    save({
      defaultPath: outputPath.value || undefined,
      filters: [{ name: extension.toUpperCase(), extensions: [extension] }],
    }),
  );
  if (picked) setOutput(picked);
}
function setOutput(path: string) {
  outputPath.value = path;
  outputChosen.value = path.trim() !== "";
}

let latestSuggestion = 0;
const primaryInput = computed(() =>
  mode.value?.inputs.flatMap((input) => inputs[input.id] ?? []).find((path) => path.trim()),
);
async function suggestOutput() {
  if (outputChosen.value || !producesFile.value) return;
  const suggestion = ++latestSuggestion;
  const path = primaryInput.value
    ? await suggestOutputPath(props.processId, modeId.value, primaryInput.value).catch(() => null)
    : null;
  if (suggestion === latestSuggestion && !outputChosen.value) outputPath.value = path ?? "";
}
watch(
  primaryInput,
  (_, __, onCleanup) => {
    const timer = window.setTimeout(() => void suggestOutput(), 250);
    onCleanup(() => window.clearTimeout(timer));
  },
  { immediate: true },
);

const previewOpen = ref(false);
const preview = ref("");
let latestPreview = 0;
watch(
  [previewOpen, request],
  ([isOpen], _, onCleanup) => {
    const ticket = ++latestPreview;
    if (!isOpen) return;
    if (issues.value.length) {
      preview.value = "Complete the steps above to see the command.";
      return;
    }
    const timer = window.setTimeout(async () => {
      let text: string;
      try {
        text =
          (await requestCommandPreview(request.value))?.display ??
          "The command preview needs the desktop app.";
      } catch (error) {
        text = errorMessage(error);
      }
      if (ticket === latestPreview) preview.value = text;
    }, 250);
    onCleanup(() => window.clearTimeout(timer));
  },
  { deep: true },
);

async function run() {
  if (busy.value) return;
  submitted.value = true;
  formError.value = "";
  const first = issues.value[0];
  if (first) {
    await nextTick();
    focusField(first.field);
    return;
  }
  await submit(request.value);
}
function focusField(field: string) {
  const [kind, id] = field.split(".");
  const target = document.getElementById(
    kind === "input"
      ? `input-${id}-0`
      : kind === "parameter"
        ? `parameter-${id}`
        : kind === "output"
          ? "output-path"
          : "step-parameters",
  );
  target?.closest("details")?.setAttribute("open", "");
  target?.scrollIntoView({ block: "center" });
  target?.focus({ preventScroll: true });
}
function goToStep(id: string) {
  document.getElementById(`step-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
}
function onKey(event: KeyboardEvent) {
  if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
    event.preventDefault();
    void run();
  }
}
window.addEventListener("keydown", onKey);
onUnmounted(() => window.removeEventListener("keydown", onKey));

async function locateArtifact(index: number) {
  const picked = await pick(() => open({ multiple: false, directory: false }));
  const artifact = artifacts.value[index];
  if (typeof picked === "string" && artifact)
    // Playback and reveal stay tied to the original run, so only reuse is offered.
    artifacts.value[index] = { ...artifact, path: picked, available: true, playable: false };
}
function reuseArtifact(artifact: RunArtifact) {
  void router.push({
    name: "navigator",
    query: { reusePath: artifact.path, reuseType: artifact.fileType ?? "soundfile" },
  });
}
async function backToNavigator() {
  try {
    if (await returnToNavigator()) return;
  } catch {
    // The main window hosts this view in place; navigate instead.
  }
  await router.push({ name: "navigator" });
}
</script>

<template>
  <main v-if="process && mode" class="process-shell">
    <header class="process-header">
      <button type="button" class="back-button" @click="backToNavigator">
        <AppIcon name="arrow-left" /> Navigator
      </button>
      <div class="process-title">
        <h1>{{ process.title }}</h1>
        <p>{{ process.description }}</p>
        <p class="cdp-name">{{ process.identity.executable }} {{ process.identity.operation }}</p>
      </div>
      <span class="process-tile" :class="process.category" aria-hidden="true"></span>
    </header>
    <nav class="flow-rail" aria-label="Process steps">
      <button
        v-for="step in steps"
        :key="step.id"
        type="button"
        :class="step.state"
        @click="goToStep(step.id)"
      >
        {{ step.label }}
        <AppIcon v-if="step.state === 'done'" name="check" />
        <AppIcon v-else-if="step.state === 'error'" name="triangle-alert" />
        <AppIcon v-else-if="step.state === 'running'" name="loader" />
        <span class="sr-only">{{
          { done: "complete", error: "needs attention", running: "in progress", todo: "to do" }[
            step.state
          ]
        }}</span>
      </button>
    </nav>
    <form class="process-form" novalidate @submit.prevent="run">
      <ProcessInputSection
        id="step-input"
        :state="stepState('input')"
        :mode="mode"
        :inputs="inputs"
        :issue-for="issueFor"
        :inspection-for="inspectionFor"
        @choose-input="chooseInput"
        @update-input="setInput"
        @add-input="addInput"
        @remove-input="removeInput"
        @move-input="moveInput"
        @touched="visited.add($event)"
      />
      <ProcessModeSection
        id="step-mode"
        :state="stepState('mode')"
        :process="process"
        :mode-id="modeId"
        @change-mode="changeMode"
      />
      <ProcessParametersSection
        id="step-parameters"
        tabindex="-1"
        :state="stepState('parameters')"
        :mode="mode"
        :values="values"
        :issue-for="issueFor"
        :general-issue="issueFor('parameters') ?? ''"
        @set-number="setNumber"
        @set-value="setValue"
        @choose-file="chooseParameterFile"
        @touched="visited.add($event)"
      />
      <ProcessOutputSection
        id="step-output"
        :state="stepState('output')"
        :output="mode.output"
        :output-path="outputPath"
        :issue-for="issueFor"
        @update:output-path="setOutput"
        @choose-output="chooseOutput"
        @touched="visited.add($event)"
      />
      <ProcessRunSection
        id="step-run"
        v-model:preview-open="previewOpen"
        :state="stepState('run')"
        :preview="preview"
      >
        <ProcessResultsSection
          :artifacts="artifacts"
          :artifact-message="artifactMessage"
          :audio-url="audioUrl"
          @play="play"
          @reveal="reveal"
          @locate="locateArtifact"
          @reuse="reuseArtifact"
        />
      </ProcessRunSection>
      <footer class="process-footer">
        <p v-if="formError || runError" class="process-alert" role="alert">
          {{ formError || runError }}
        </p>
        <span class="process-status" :class="stepState('run')" role="status">{{ statusText }}</span>
        <button v-if="busy" class="stop-button" type="button" @click="cancel">
          Cancel processing
        </button>
        <button v-else class="primary-button" type="submit">
          {{ status === "completed" ? "Run again" : "Run process" }}
          <AppIcon name="play" />
        </button>
      </footer>
    </form>
  </main>
  <main v-else class="not-found">
    <h1>Process not found</h1>
    <p>It may have been renamed or removed from the catalog.</p>
    <button type="button" class="secondary-button" @click="backToNavigator">
      Back to navigator
    </button>
  </main>
</template>
