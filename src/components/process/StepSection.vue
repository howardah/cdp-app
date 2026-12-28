<script setup lang="ts">
defineProps<{ number: number; title: string; hint: string; state?: string }>();
</script>
<template>
  <section class="form-section">
    <span class="step-tile" :class="state" aria-hidden="true">{{ number }}</span>
    <div class="step-body">
      <h2>{{ title }}</h2>
      <p class="step-hint">{{ hint }}</p>
      <slot />
    </div>
  </section>
</template>
