import { useRoute, useRouter } from "vue-router";
import { openProcessWindow } from "../services/runtime";

/** Opens a process in its own window, or in place where that is not possible. */
export function useOpenProcess() {
  const route = useRoute();
  const router = useRouter();
  return async function openProcess(id: string, modeId?: string) {
    const { reusePath, reuseType } = route.query;
    // A reused result is chosen inside a process window, which may not open
    // others, so it continues in place and must carry the file with it.
    if (!reusePath) {
      try {
        if (await openProcessWindow(id, modeId)) return;
      } catch {
        // Only the main window may open process windows; continue in place.
      }
    }
    await router.push({
      name: "process",
      params: { processId: id },
      query: {
        ...(modeId ? { mode: modeId } : {}),
        ...(reusePath ? { reusePath, reuseType } : {}),
      },
    });
  };
}
