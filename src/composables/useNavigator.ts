import { computed, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { categories, processCatalog, searchCatalog } from "../processes";
import type { ProcessCategory } from "../processes";

// Module state, so the search and selection survive a visit to another view.
const query = ref("");
const category = ref<ProcessCategory | undefined>();
const selectedId = ref(processCatalog[0]?.id ?? "");

const categoryCounts = Object.fromEntries(
  categories.map((item) => [item, processCatalog.filter((p) => p.category === item).length]),
);
const catalogNumbers = new Map(processCatalog.map((process, index) => [process.id, index + 1]));

export function useNavigator() {
  const route = useRoute();
  const router = useRouter();

  const reuse = computed(() => {
    const { reusePath, reuseType } = route.query;
    return typeof reusePath === "string" && typeof reuseType === "string"
      ? { name: reusePath.split(/[\\/]/).pop() ?? reusePath, type: reuseType }
      : undefined;
  });
  const visible = computed(() => {
    const matches = searchCatalog(query.value, category.value);
    const type = reuse.value?.type;
    if (!type) return matches;
    return matches.filter((process) =>
      process.modes.some((mode) =>
        mode.inputs.some((input) => input.fileTypes.includes(type as never)),
      ),
    );
  });
  /** Always one of the visible rows, so the details never describe a hidden process. */
  const selected = computed(
    () => visible.value.find((item) => item.id === selectedId.value) ?? visible.value[0],
  );
  const filtered = computed(() => Boolean(query.value.trim() || category.value));

  function select(id: string) {
    selectedId.value = id;
  }
  function clearFilters() {
    query.value = "";
    category.value = undefined;
  }
  function clearReuse() {
    void router.replace({ name: "navigator" });
  }

  return {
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
  };
}
