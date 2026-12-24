import { ref, watch } from "vue";

export type Theme = "light" | "dark";
const storageKey = "cdp-theme";
const isTheme = (value: unknown): value is Theme => value === "light" || value === "dark";

const stored = localStorage.getItem(storageKey);
const theme = ref<Theme>(
  isTheme(stored)
    ? stored
    : window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light",
);

watch(
  theme,
  (value) => {
    document.documentElement.classList.toggle("dark", value === "dark");
    document.documentElement.style.colorScheme = value;
  },
  { immediate: true },
);
// Every native window has its own webview; keep open ones in step.
window.addEventListener("storage", (event) => {
  if (event.key === storageKey && isTheme(event.newValue)) theme.value = event.newValue;
});

export function useTheme() {
  function toggleTheme() {
    theme.value = theme.value === "dark" ? "light" : "dark";
    localStorage.setItem(storageKey, theme.value);
  }
  return { theme, toggleTheme };
}
