<script setup lang="ts">
import { nextTick, ref, watch } from "vue";
import { fileTypeLabel } from "../../processes";
import type { RunArtifact } from "../../services/runtime";

const props = defineProps<{
  artifacts: RunArtifact[];
  artifactMessage: string;
  audioUrl: string;
}>();
defineEmits<{
  play: [index: number];
  reveal: [index: number];
  locate: [index: number];
  reuse: [artifact: RunArtifact];
}>();

const section = ref<HTMLElement | null>(null);
watch(
  () => props.artifacts.length,
  async (count) => {
    if (!count) return;
    await nextTick();
    section.value?.scrollIntoView({ block: "nearest" });
  },
);
const fileName = (path: string) => path.split(/[\\/]/).pop() || path;
const size = (bytes: number) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
</script>
<template>
  <section v-if="artifacts.length" ref="section" class="results" aria-label="Results">
    <h3>Results</h3>
    <p v-if="artifactMessage" class="field-error" role="status">{{ artifactMessage }}</p>
    <div
      v-for="(artifact, index) in artifacts"
      :key="`${artifact.path}-${index}`"
      class="result-artifact"
    >
      <pre v-if="artifact.text !== undefined" class="report">{{
        artifact.text.trim() || "The report is empty."
      }}</pre>
      <template v-else>
        <div>
          <strong :title="artifact.path">{{ fileName(artifact.path) }}</strong>
          <small>{{
            artifact.available === false
              ? "Moved or deleted"
              : [
                  fileTypeLabel(artifact.fileType ?? "file"),
                  artifact.sizeBytes ? size(artifact.sizeBytes) : "",
                ]
                  .filter(Boolean)
                  .join(", ")
          }}</small>
        </div>
        <div class="artifact-actions">
          <button
            v-if="artifact.available === false"
            type="button"
            class="secondary-button"
            @click="$emit('locate', index)"
          >
            Locate file
          </button>
          <template v-else>
            <button
              v-if="artifact.playable"
              type="button"
              class="secondary-button"
              @click="$emit('play', index)"
            >
              Play
            </button>
            <button type="button" class="secondary-button" @click="$emit('reveal', index)">
              Reveal
            </button>
            <button type="button" class="secondary-button" @click="$emit('reuse', artifact)">
              Use as input
            </button>
          </template>
        </div>
      </template>
    </div>
    <!-- Only appears after pressing Play, so starting at once is what was asked for. -->
    <audio v-if="audioUrl" :key="audioUrl" :src="audioUrl" controls autoplay></audio>
  </section>
</template>
