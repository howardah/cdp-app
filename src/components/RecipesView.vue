<script setup lang="ts">
import AppIcon from "./AppIcon.vue";
import { computed, onMounted, ref, watch } from "vue";
import { useListbox } from "../composables/useListbox";
import { useOpenProcess } from "../composables/useOpenProcess";
import { modifierLabel, useSearchShortcut } from "../composables/useSearchShortcut";
import { findMode, findProcess } from "../processes";
import { recipeCatalog, searchRecipes } from "../recipes";

const openProcess = useOpenProcess();
const search = useSearchShortcut();
const query = ref("");
const selectedId = ref(recipeCatalog[0]?.id ?? "");
const visible = computed(() => searchRecipes(query.value));
const selected = computed(
  () => visible.value.find((recipe) => recipe.id === selectedId.value) ?? visible.value[0],
);
const steps = computed(() =>
  selected.value?.steps.map((step) => {
    const process = findProcess(step.processId);
    return {
      ...step,
      category: process?.category,
      title: process?.title ?? step.processId,
      mode: (process && findMode(process, step.modeId)?.title) ?? step.modeId,
    };
  }),
);
const detail = ref<HTMLElement | null>(null);
const { list, optionId, onKey, reveal } = useListbox({
  prefix: "recipe",
  items: visible,
  selected,
  select: (id) => (selectedId.value = id),
});

onMounted(() => reveal());
watch(query, () => list.value?.scrollTo({ top: 0 }));
watch(selected, () => detail.value?.scrollTo({ top: 0 }));
</script>

<template>
  <section class="recipes-workspace">
    <aside class="recipe-index" aria-label="Recipes">
      <div class="panel-heading">
        <h1>Combine processes.</h1>
        <p>Follow a proven route, then adapt it to your material.</p>
        <label class="search-box">
          <AppIcon name="search" />
          <input
            ref="search"
            v-model="query"
            type="search"
            placeholder="Process, outcome, or technique"
            aria-label="Search recipes"
            aria-controls="recipe-list"
            :aria-activedescendant="selected && optionId(selected.id)"
            @keydown="onKey"
            @keydown.esc="query = ''"
          />
          <kbd>{{ modifierLabel }} K</kbd>
        </label>
      </div>
      <div
        id="recipe-list"
        ref="list"
        class="recipe-list"
        tabindex="0"
        role="listbox"
        aria-label="Recipes"
        :aria-activedescendant="selected && optionId(selected.id)"
        @keydown="onKey"
      >
        <div
          v-for="recipe in visible"
          :id="optionId(recipe.id)"
          :key="recipe.id"
          class="recipe-row"
          :class="{ selected: selected?.id === recipe.id }"
          role="option"
          :aria-selected="selected?.id === recipe.id"
          @click="selectedId = recipe.id"
        >
          <span class="recipe-route" aria-hidden="true">
            <i
              v-for="(step, index) in recipe.steps"
              :key="index"
              :class="findProcess(step.processId)?.category"
            ></i>
          </span>
          <span class="recipe-copy">
            <strong>{{ recipe.title }}</strong>
            <span>{{ recipe.summary }}</span>
          </span>
        </div>
        <div v-if="!visible.length" class="empty-state">
          <strong>No matching recipes</strong>
          <p>Nothing matches “{{ query }}”.</p>
          <button type="button" class="secondary-button" @click="query = ''">Clear search</button>
        </div>
      </div>
    </aside>

    <article v-if="selected" ref="detail" class="recipe-detail" aria-label="Recipe details">
      <header class="recipe-detail-header">
        <h2>{{ selected.title }}</h2>
        <p>{{ selected.outcome }}</p>
        <div class="recipe-tags">
          <span v-for="tag in selected.tags" :key="tag">{{ tag }}</span>
        </div>
      </header>
      <section class="recipe-source">
        <h3>Start with</h3>
        <p>{{ selected.sourceGuidance }}</p>
      </section>
      <ol class="recipe-patch" aria-label="Recipe steps">
        <li v-for="(step, index) in steps" :key="index">
          <span class="patch-node" :class="step.category" aria-hidden="true">{{ index + 1 }}</span>
          <div class="patch-stage">
            <h3>{{ step.title }}</h3>
            <p class="patch-mode">{{ step.mode }}</p>
            <p>{{ step.instruction }}</p>
          </div>
          <button
            type="button"
            class="patch-open"
            :aria-label="`Open ${step.title}, ${step.mode}`"
            @click="openProcess(step.processId, step.modeId)"
          >
            Open <AppIcon name="arrow-up-right" />
          </button>
          <p class="patch-handoff">
            <AppIcon :name="index + 1 === steps?.length ? 'check' : 'arrow-down'" />{{
              step.handoff
            }}
          </p>
        </li>
      </ol>
      <section v-if="selected.cautions.length" class="recipe-cautions">
        <h3>Before you begin</h3>
        <p v-for="caution in selected.cautions" :key="caution">{{ caution }}</p>
      </section>
      <div class="recipe-field" aria-hidden="true"></div>
    </article>
    <div v-else class="recipe-detail"></div>
  </section>
</template>
