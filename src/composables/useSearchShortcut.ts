import { onMounted, onUnmounted, ref } from "vue";

const isMac = /Mac|iPhone|iPad/.test(navigator.userAgent);
export const modifierLabel = isMac ? "⌘" : "Ctrl";

/** Binds Cmd/Ctrl+K to the visible view's search box. */
export function useSearchShortcut() {
  const search = ref<HTMLInputElement | null>(null);
  function onShortcut(event: KeyboardEvent) {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      search.value?.focus();
      search.value?.select();
    }
  }
  onMounted(() => window.addEventListener("keydown", onShortcut));
  onUnmounted(() => window.removeEventListener("keydown", onShortcut));
  return search;
}
