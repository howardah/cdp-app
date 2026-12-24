import { computed, onMounted, onUnmounted, shallowRef, ref, watch } from "vue";
import {
  cancelRun,
  desktop,
  errorMessage,
  isActive,
  listRuns,
  revealArtifact,
  type RunSnapshot,
} from "../services/runtime";
import { findMode, findProcess } from "../processes";

const activeInterval = 1000;
const idleInterval = 3000;

export function useQueueState() {
  const runs = shallowRef<RunSnapshot[]>([]);
  const queueOpen = ref(false);
  const pollError = ref("");
  const actionError = ref("");
  const queueError = computed(() => actionError.value || pollError.value);
  const counts = computed(() => {
    const count = (...statuses: string[]) =>
      runs.value.filter((run) => statuses.includes(run.status)).length;
    return {
      running: count("running", "cancelling"),
      waiting: count("queued"),
      completed: count("completed"),
      failed: count("failed"),
    };
  });

  let timer: number | undefined;
  let mounted = false;
  let lastPayload = "[]";
  let latestRequest = 0;

  async function refreshRuns() {
    const request = ++latestRequest;
    try {
      const next = await listRuns();
      if (request !== latestRequest) return;
      // Most polls return what is already on screen; keep the same objects then.
      const payload = JSON.stringify(next);
      if (payload !== lastPayload) {
        lastPayload = payload;
        runs.value = next;
      }
      pollError.value = "";
    } catch (error) {
      if (request === latestRequest) pollError.value = errorMessage(error);
    }
  }
  /** Polls quickly only while something can change, and never in a hidden window. */
  async function poll() {
    window.clearTimeout(timer);
    if (!mounted || !desktop() || document.hidden) return;
    await refreshRuns();
    window.clearTimeout(timer);
    if (!mounted || document.hidden) return;
    const busy = queueOpen.value || runs.value.some((run) => isActive(run.status));
    timer = window.setTimeout(() => void poll(), busy ? activeInterval : idleInterval);
  }
  const wake = () => void poll();

  function runTitle(run: RunSnapshot) {
    const process = run.processId ? findProcess(run.processId) : undefined;
    if (!process) return `Run ${run.runId.slice(0, 8)}`;
    const mode = run.modeId ? findMode(process, run.modeId) : undefined;
    return mode && process.modes.length > 1 ? `${process.title} · ${mode.title}` : process.title;
  }
  function runState(run: RunSnapshot) {
    if (run.status === "queued")
      return run.queuePosition === undefined ? "Waiting" : `Waiting · #${run.queuePosition + 1}`;
    return {
      running: "Processing",
      cancelling: "Cancelling",
      completed: "Completed",
      failed: "Failed",
      cancelled: "Cancelled",
    }[run.status];
  }
  async function attempt(action: () => Promise<void>) {
    actionError.value = "";
    try {
      await action();
    } catch (error) {
      actionError.value = errorMessage(error);
    }
  }
  const cancel = (run: RunSnapshot) =>
    attempt(async () => {
      await cancelRun(run.runId);
      await refreshRuns();
    });
  const reveal = (run: RunSnapshot, index: number) =>
    attempt(() => revealArtifact(run.runId, index));

  watch(queueOpen, (open) => open && wake());
  onMounted(() => {
    mounted = true;
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("focus", wake);
    wake();
  });
  onUnmounted(() => {
    mounted = false;
    window.clearTimeout(timer);
    document.removeEventListener("visibilitychange", wake);
    window.removeEventListener("focus", wake);
  });
  return { runs, counts, queueOpen, queueError, runTitle, runState, cancel, reveal };
}
