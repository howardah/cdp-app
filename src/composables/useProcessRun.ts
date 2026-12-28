import { computed, onUnmounted, ref } from "vue";
import type { RunProcessRequest } from "../processes";
import {
  allowArtifactPlayback,
  cancelRun,
  enqueueProcess,
  errorMessage,
  getRunSnapshot,
  isActive,
  revealArtifact,
  type RunArtifact,
  type RunStatus,
} from "../services/runtime";

/** Submits one process window's run and follows it to completion. */
export function useProcessRun(onFinished: () => void) {
  const status = ref<RunStatus | "ready" | "submitting">("ready");
  const runId = ref<string | null>(null);
  const artifacts = ref<RunArtifact[]>([]);
  const runError = ref("");
  const artifactMessage = ref("");
  const audioUrl = ref("");
  const busy = computed(() => status.value === "submitting" || isActive(status.value));
  let timer: number | undefined;
  let disposed = false;

  function fail(error: unknown) {
    status.value = "failed";
    runError.value = errorMessage(error);
  }
  async function submit(request: RunProcessRequest) {
    if (busy.value) return;
    status.value = "submitting";
    runId.value = null;
    runError.value = "";
    artifacts.value = [];
    artifactMessage.value = "";
    audioUrl.value = "";
    try {
      const accepted = await enqueueProcess(request);
      if (!accepted) {
        fail("Processing needs the desktop app. This is a browser preview.");
        return;
      }
      runId.value = accepted.runId;
      status.value = "queued";
      await poll();
    } catch (error) {
      fail(error);
    }
  }
  async function poll() {
    window.clearTimeout(timer);
    if (!runId.value || disposed) return;
    try {
      const snapshot = await getRunSnapshot(runId.value);
      if (disposed) return;
      if (!snapshot) {
        fail("This run is no longer available.");
        return;
      }
      status.value = snapshot.status;
      runError.value = snapshot.error ?? "";
      artifacts.value = snapshot.artifacts ?? [];
      if (isActive(snapshot.status)) timer = window.setTimeout(() => void poll(), 500);
      else onFinished();
    } catch (error) {
      fail(error);
    }
  }
  async function cancel() {
    if (!runId.value || !isActive(status.value)) return;
    status.value = "cancelling";
    try {
      await cancelRun(runId.value);
      await poll();
    } catch {
      // It finished before the cancellation arrived; show how it ended.
      await poll();
    }
  }
  async function withArtifact(action: (id: string) => Promise<string>) {
    if (!runId.value) return;
    try {
      artifactMessage.value = await action(runId.value);
    } catch (error) {
      artifactMessage.value = errorMessage(error);
      // The usual cause is a moved file; refresh so the row offers to locate it.
      const snapshot = await getRunSnapshot(runId.value).catch(() => null);
      if (snapshot?.artifacts) artifacts.value = snapshot.artifacts;
    }
  }
  const play = (index: number) =>
    withArtifact(async (id) => {
      audioUrl.value = (await allowArtifactPlayback(id, index)) ?? "";
      return "";
    });
  const reveal = (index: number) =>
    withArtifact(async (id) => {
      await revealArtifact(id, index);
      return "";
    });
  onUnmounted(() => {
    disposed = true;
    window.clearTimeout(timer);
  });

  return {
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
  };
}
