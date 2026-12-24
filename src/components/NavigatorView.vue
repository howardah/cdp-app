<script setup lang="ts">
import AppIcon from "./AppIcon.vue";
import { computed, onMounted, watch } from "vue";
import { useListbox } from "../composables/useListbox";
import { useNavigator } from "../composables/useNavigator";
import { useOpenProcess } from "../composables/useOpenProcess";
import { modifierLabel, useSearchShortcut } from "../composables/useSearchShortcut";
import { categoryLabel, fileTypeLabel, processCatalog, signalContract } from "../processes";

const {
  query,
  category,
  categories,
  categoryCounts,
  catalogNumbers,
  reuse,
  visible,
  selected,
  filtered,
  select,
  clearFilters,
  clearReuse,
} = useNavigator();
const openProcess = useOpenProcess();
const search = useSearchShortcut();
const { list, optionId, onKey, reveal } = useListbox({
  prefix: "process",
  items: visible,
  selected,
  select,
  open: openProcess,
});
const contract = computed(() => selected.value && signalContract(selected.value));

onMounted(() => reveal("center"));
watch([query, category], () => list.value?.scrollTo({ top: 0 }));
</script>

<template>
  <section class="workspace">
    <aside class="category-panel" aria-label="Process categories">
      <button
        type="button"
        class="category-item"
        :class="{ active: !category }"
        :aria-pressed="!category"
        @click="category = undefined"
      >
        <span class="swatch all" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
        <span>All processes</span>
        <span class="category-count">{{ processCatalog.length }}</span>
      </button>
      <button
        v-for="item in categories"
        :key="item"
        type="button"
        class="category-item"
        :class="{ active: category === item }"
        :aria-pressed="category === item"
        @click="category = item"
      >
        <span class="swatch" :class="item" aria-hidden="true"></span>
        <span>{{ categoryLabel(item) }}</span>
        <span class="category-count">{{ categoryCounts[item] }}</span>
      </button>
      <div class="category-field" aria-hidden="true"><i></i><i></i><i></i></div>
    </aside>

    <section class="process-panel" aria-label="Processes">
      <div class="panel-heading">
        <h1>Find your next sound.</h1>
        <label class="search-box">
          <AppIcon name="search" />
          <input
            ref="search"
            v-model="query"
            type="search"
            placeholder="Name, outcome, or CDP term"
            aria-label="Search processes"
            aria-controls="process-list"
            :aria-activedescendant="selected && optionId(selected.id)"
            @keydown="onKey"
            @keydown.esc="query = ''"
          />
          <kbd>{{ modifierLabel }} K</kbd>
        </label>
        <label class="category-filter">
          <span>Category</span>
          <select v-model="category">
            <option :value="undefined">All processes</option>
            <option v-for="item in categories" :key="item" :value="item">
              {{ categoryLabel(item) }} ({{ categoryCounts[item] }})
            </option>
          </select>
        </label>
      </div>
      <div v-if="reuse" class="reuse-banner" role="status">
        <span
          >Choose a process for <strong>{{ reuse.name }}</strong> ({{
            fileTypeLabel(reuse.type)
          }})</span
        >
        <button type="button" class="text-button" @click="clearReuse">Show all</button>
      </div>
      <div class="result-meta" role="status">
        <span>{{ visible.length }} {{ visible.length === 1 ? "process" : "processes" }}</span>
        <button v-if="filtered" type="button" class="text-button" @click="clearFilters">
          Clear filters
        </button>
      </div>
      <div
        id="process-list"
        ref="list"
        class="process-list"
        tabindex="0"
        role="listbox"
        aria-label="Processes"
        :aria-activedescendant="selected && optionId(selected.id)"
        @keydown="onKey"
      >
        <div
          v-for="item in visible"
          :id="optionId(item.id)"
          :key="item.id"
          v-memo="[item.id, item.id === selected?.id]"
          class="process-row"
          :class="{ selected: item.id === selected?.id }"
          role="option"
          :aria-selected="item.id === selected?.id"
          @click="select(item.id)"
          @dblclick="openProcess(item.id)"
        >
          <span class="swatch" :class="item.category" aria-hidden="true"></span>
          <span class="process-copy">
            <strong>{{ item.title }}</strong>
            <span>{{ item.summary }}</span>
          </span>
          <span class="type-badges">
            <em v-for="type in signalContract(item).inputs.slice(0, 2)" :key="type">{{ type }}</em>
            <em v-if="signalContract(item).inputs.length > 2"
              >+{{ signalContract(item).inputs.length - 2 }}</em
            >
          </span>
        </div>
        <div v-if="!visible.length" class="empty-state">
          <strong>No matching processes</strong>
          <p>
            Nothing matches<template v-if="query"> “{{ query }}”</template
            ><template v-if="category"> in {{ categoryLabel(category) }}</template
            >.
          </p>
          <button type="button" class="secondary-button" @click="clearFilters">
            Clear filters
          </button>
        </div>
      </div>
    </section>

    <article v-if="selected && contract" class="detail-panel" aria-label="Process details">
      <div class="detail-scroll">
        <header class="detail-title">
          <div>
            <h2>{{ selected.title }}</h2>
            <p class="cdp-name">
              {{ selected.identity.executable }} {{ selected.identity.operation }}
            </p>
          </div>
          <span class="detail-tile" :class="selected.category">
            <span class="sr-only">Catalog number</span>
            {{ catalogNumbers.get(selected.id) }}
          </span>
        </header>
        <p class="detail-outcome">{{ selected.description }}</p>
        <div class="detail-contract">
          <div>
            <h3>Takes</h3>
            <p>{{ contract.inputs.join(", ") || "no file" }}</p>
          </div>
          <div>
            <h3>Makes</h3>
            <p>{{ contract.outputs.join(", ") }}</p>
          </div>
        </div>
        <section class="detail-modes">
          <h3>{{ selected.modes.length === 1 ? "Mode" : "Open in a mode" }}</h3>
          <div class="mode-list">
            <button
              v-for="mode in selected.modes"
              :key="mode.id"
              type="button"
              :title="mode.summary"
              @click="openProcess(selected.id, mode.id)"
            >
              <i v-if="mode.cliMode !== undefined">{{ mode.cliMode }}</i
              >{{ mode.title }}
            </button>
          </div>
        </section>
        <section v-if="selected.useCases.length" class="detail-uses">
          <h3>Good for</h3>
          <ul>
            <li v-for="use in selected.useCases" :key="use">{{ use }}</li>
          </ul>
        </section>
        <div class="detail-field" aria-hidden="true">
          <i></i><i :class="selected.category"></i><i></i><i></i>
        </div>
      </div>
      <button
        id="open-process"
        type="button"
        class="primary-button"
        @click="openProcess(selected.id)"
      >
        Open process <AppIcon name="arrow-up-right" />
      </button>
    </article>
    <div v-else class="detail-panel"></div>
  </section>
</template>
