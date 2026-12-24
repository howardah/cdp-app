<script setup lang="ts">
import AppIcon from "./AppIcon.vue";
import { useTheme } from "../composables/useTheme";
import { desktop } from "../services/runtime";

const { theme, toggleTheme } = useTheme();
const connected = desktop();
</script>

<template>
  <header class="topbar">
    <div class="brand-mark" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
    <div class="brand-name"><strong>CDP</strong><small>Desktop Studio</small></div>
    <nav class="section-switch" aria-label="Explore">
      <RouterLink :to="{ name: 'navigator' }" exact-active-class="active">Processes</RouterLink>
      <RouterLink :to="{ name: 'recipes' }" exact-active-class="active">Recipes</RouterLink>
    </nav>
    <div class="topbar-field" aria-hidden="true"></div>
    <div
      class="runtime-status"
      :title="connected ? undefined : 'Processing needs the desktop app; browsing works here.'"
    >
      <span class="status-square" :class="connected ? 'valid' : 'waiting'"></span>
      <span>{{ connected ? "Runtime ready" : "Browser preview" }}</span>
    </div>
    <button
      class="theme-toggle"
      type="button"
      :aria-label="`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`"
      @click="toggleTheme"
    >
      <AppIcon :name="theme === 'dark' ? 'sun' : 'moon'" />
    </button>
  </header>
</template>

<style scoped>
.topbar {
  display: grid;
  grid-template-columns: 64px auto auto minmax(0, 1fr) auto 64px;
  gap: var(--rule);
  height: 64px;
  background: var(--line);
}
.topbar > * {
  background: var(--paper);
}
/* The mark is the interface in miniature: unequal modules held by one grid. */
.brand-mark {
  display: grid;
  grid-template: 3fr 2fr / 2fr 3fr;
  gap: 4px;
  background: var(--line);
}
.brand-mark i:nth-child(1) {
  background: var(--yellow);
}
.brand-mark i:nth-child(2) {
  background: var(--red);
}
.brand-mark i:nth-child(3) {
  background: var(--paper);
}
.brand-mark i:nth-child(4) {
  background: var(--blue);
}
.brand-name {
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: 0 22px 0 16px;
}
.brand-name strong {
  font-size: 18px;
  line-height: 1.1;
  letter-spacing: 0.06em;
}
.brand-name small {
  color: var(--muted);
  font-size: 12px;
}
.section-switch {
  display: flex;
  gap: var(--rule);
  background: var(--line);
}
.section-switch a {
  display: grid;
  place-items: center;
  padding: 0 24px;
  background: var(--paper);
  color: var(--ink);
  font-size: 15px;
  font-weight: 700;
}
.section-switch a:hover {
  background: var(--elevated);
}
.section-switch a.active {
  background: var(--yellow);
  color: var(--on-yellow);
}
.section-switch a:focus-visible {
  outline-offset: -5px;
}
.runtime-status {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 18px;
  color: var(--muted);
  font-size: 14px;
}
.theme-toggle {
  display: grid;
  place-items: center;
  border: 0;
  color: var(--ink);
}
.theme-toggle:hover {
  background: var(--elevated);
}
.theme-toggle:focus-visible {
  outline-offset: -5px;
}
</style>
