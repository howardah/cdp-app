import { reactive, watch } from "vue";
import type { InspectedFile, ModeDefinition } from "../processes";
import { desktop, errorMessage, inspectFile } from "../services/runtime";

export interface Inspection {
  file?: InspectedFile;
  error?: string;
}

/**
 * Inspects chosen input files. Each inspection starts a CDP program, so paths
 * are checked once typing pauses and results are kept per path and type.
 */
export function useInspection(
  inputs: Record<string, string[]>,
  mode: () => ModeDefinition | undefined,
) {
  const results = reactive<Record<string, Inspection>>({});
  const pending = new Set<string>();
  const key = (inputId: string, path: string) =>
    `${mode()
      ?.inputs.find((input) => input.id === inputId)
      ?.fileTypes.join()}|${path}`;

  async function inspect(id: string, path: string, types: string[]) {
    pending.add(id);
    try {
      const file = await inspectFile(path, types);
      if (file) results[id] = { file };
    } catch (error) {
      results[id] = { error: errorMessage(error) };
    } finally {
      pending.delete(id);
    }
  }
  watch(
    [inputs, mode],
    (_, __, onCleanup) => {
      if (!desktop()) return;
      const timer = window.setTimeout(() => {
        for (const input of mode()?.inputs ?? [])
          for (const path of inputs[input.id] ?? []) {
            const id = key(input.id, path);
            // A path that failed may have been fixed on disk since.
            if (path.trim() && !results[id]?.file && !pending.has(id))
              void inspect(id, path, input.fileTypes);
          }
      }, 350);
      onCleanup(() => window.clearTimeout(timer));
    },
    { deep: true, immediate: true },
  );
  return (inputId: string, path: string): Inspection | undefined => results[key(inputId, path)];
}
