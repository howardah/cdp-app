<script setup lang="ts">
import AppIcon from "./AppIcon.vue";
import { nextTick, onMounted, onUnmounted, ref, watch } from "vue";
import { useQueueState } from "../composables/useQueueState";
import { fileTypeLabel } from "../processes";

const { runs, counts, queueOpen, queueError, runTitle, runState, cancel, reveal } = useQueueState();
const bar = ref<HTMLElement | null>(null);
const toggle = ref<HTMLButtonElement | null>(null);
const panel = ref<HTMLElement | null>(null);

function close() {
  queueOpen.value = false;
  toggle.value?.focus();
}
function onOutsidePointer(event: PointerEvent) {
  if (queueOpen.value && !bar.value?.contains(event.target as Node)) queueOpen.value = false;
}
watch(queueOpen, async (open) => {
  if (!open) return;
  await nextTick();
  panel.value?.focus();
});
onMounted(() => document.addEventListener("pointerdown", onOutsidePointer));
onUnmounted(() => document.removeEventListener("pointerdown", onOutsidePointer));
</script>

<template>
  <footer ref="bar" class="queue-bar" @keydown.esc="queueOpen && close()">
    <dl class="queue-counts">
      <div :class="{ running: counts.running }">
        <dt>Running</dt>
        <dd>{{ counts.running }}</dd>
      </div>
      <div>
        <dt>Waiting</dt>
        <dd>{{ counts.waiting }}</dd>
      </div>
      <div>
        <dt>Completed</dt>
        <dd>{{ counts.completed }}</dd>
      </div>
      <div :class="{ failed: counts.failed }">
        <dt>Failed</dt>
        <dd>{{ counts.failed }}</dd>
      </div>
    </dl>
    <button
      ref="toggle"
      type="button"
      class="queue-toggle"
      aria-haspopup="dialog"
      :aria-expanded="queueOpen"
      @click="queueOpen = !queueOpen"
    >
      Queue and results
      <AppIcon :name="queueOpen ? 'chevron-down' : 'chevron-up'" />
    </button>
    <section
      v-if="queueOpen"
      ref="panel"
      class="queue-popover"
      role="dialog"
      aria-label="Queue and results"
      tabindex="-1"
    >
      <p v-if="queueError" class="field-error" role="alert">{{ queueError }}</p>
      <div v-if="!runs.length" class="empty-state">
        <strong>No runs yet</strong>
        <p>Run a process and its progress and results appear here.</p>
      </div>
      <div v-for="run in runs" :key="run.runId" class="job">
        <span class="job-state" :class="run.status" aria-hidden="true"></span>
        <div class="job-copy">
          <strong>{{ runTitle(run) }}</strong>
          <small>{{ runState(run) }}</small>
          <p v-if="run.error" class="field-error">{{ run.error }}</p>
          <template v-for="(artifact, index) in run.artifacts" :key="artifact.path">
            <details v-if="artifact.text !== undefined">
              <summary>Show report</summary>
              <pre class="report">{{ artifact.text.trim() || "The report is empty." }}</pre>
            </details>
            <small v-else-if="artifact.available === false"
              >{{ artifact.path.split(/[\\/]/).pop() }} was moved or deleted</small
            >
            <button v-else type="button" class="text-button" @click="reveal(run, index)">
              Reveal
              {{ artifact.path.split(/[\\/]/).pop() || fileTypeLabel(artifact.fileType ?? "") }}
            </button>
          </template>
        </div>
        <button
          v-if="run.status === 'queued' || run.status === 'running'"
          type="button"
          class="cancel-button"
          :aria-label="`Cancel ${runTitle(run)}`"
          @click="cancel(run)"
        >
          Cancel
        </button>
      </div>
    </section>
  </footer>
</template>

<style scoped>
.queue-bar {
  position: relative;
  z-index: 10;
  display: grid;
  grid-template-columns: 1fr minmax(260px, 24vw);
  gap: var(--rule);
  height: 56px;
  background: var(--line);
}
.queue-counts {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: var(--rule);
  margin: 0;
}
.queue-counts > div {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 0 16px;
  background: var(--paper);
  color: var(--muted);
  font-size: 14px;
}
.queue-counts dd {
  margin: 0;
  color: var(--ink);
  font-size: 20px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.queue-counts .running {
  background: var(--yellow);
}
.queue-counts .failed {
  background: var(--red);
}
.queue-counts .running,
.queue-counts .running dd {
  color: var(--on-yellow);
}
.queue-counts .failed,
.queue-counts .failed dd {
  color: var(--on-red);
}
.queue-toggle {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 18px;
  border: 0;
  background: var(--paper);
  color: var(--ink);
  font-size: 15px;
  font-weight: 700;
}
.queue-toggle:hover {
  background: var(--elevated);
}
.queue-toggle:focus-visible {
  outline-offset: -5px;
}
.queue-popover {
  position: absolute;
  right: 0;
  bottom: 100%;
  width: min(440px, 100vw);
  max-height: min(60vh, 520px);
  overflow-y: auto;
  overscroll-behavior: contain;
  border: var(--rule) solid var(--line);
  border-right: 0;
  background: var(--panel);
  outline: 0;
}
.queue-popover > .field-error {
  margin: 0;
  padding: 14px 16px;
}
.job {
  display: grid;
  grid-template-columns: 14px 1fr auto;
  border-bottom: var(--rule-thin) solid var(--line);
}
.job:last-child {
  border-bottom: 0;
}
.job-state {
  border-right: var(--rule-thin) solid var(--line);
  background: var(--elevated);
}
.job-state.running,
.job-state.cancelling {
  background: var(--yellow);
}
.job-state.completed {
  background: var(--blue);
}
.job-state.failed {
  background: var(--red);
}
.job-copy {
  min-width: 0;
  padding: 12px 14px;
}
.job-copy strong,
.job-copy small {
  display: block;
  overflow-wrap: anywhere;
}
.job-copy small {
  margin-top: 2px;
  color: var(--muted);
  font-size: 13px;
}
.job-copy .text-button {
  display: block;
  margin-top: 6px;
  overflow-wrap: anywhere;
}
.job-copy details {
  margin-top: 6px;
}
.job .cancel-button {
  align-self: center;
  margin-right: 14px;
}
</style>
