<script setup lang="ts">
import AppHeader from "./AppHeader.vue";
import QueueBar from "./QueueBar.vue";
</script>

<template>
  <main class="app-shell">
    <AppHeader />
    <div class="app-content"><RouterView /></div>
    <QueueBar />
  </main>
</template>
