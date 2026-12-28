import { nextTick, ref, type Ref } from "vue";

/**
 * Keyboard behaviour shared by the process and recipe lists. Focus stays on the
 * list (or its search box) while the selection moves, so a long catalog is one
 * tab stop rather than hundreds.
 */
export function useListbox<T extends { id: string }>(options: {
  prefix: string;
  items: Readonly<Ref<readonly T[]>>;
  selected: Readonly<Ref<T | undefined>>;
  select: (id: string) => void;
  open?: (id: string) => void;
}) {
  const list = ref<HTMLElement | null>(null);
  const optionId = (id: string) => `${options.prefix}-${id}`;

  function reveal(block: ScrollLogicalPosition = "nearest") {
    void nextTick(() => {
      const id = options.selected.value?.id;
      if (id) document.getElementById(optionId(id))?.scrollIntoView({ block });
    });
  }

  function onKey(event: KeyboardEvent) {
    const items = options.items.value;
    if (!items.length || event.isComposing || event.metaKey || event.ctrlKey || event.altKey)
      return;
    // Home and End belong to the caret while typing in the search box.
    const typing = event.target instanceof HTMLInputElement;
    const index = items.findIndex((item) => item.id === options.selected.value?.id);
    const last = items.length - 1;
    let next: number;
    if (event.key === "ArrowDown") next = index >= last ? 0 : index + 1;
    else if (event.key === "ArrowUp") next = index <= 0 ? last : index - 1;
    else if (event.key === "PageDown") next = Math.min(last, index + 8);
    else if (event.key === "PageUp") next = Math.max(0, index - 8);
    else if (event.key === "Home" && !typing) next = 0;
    else if (event.key === "End" && !typing) next = last;
    else if (event.key === "Enter" && options.open && options.selected.value) {
      event.preventDefault();
      options.open(options.selected.value.id);
      return;
    } else return;
    event.preventDefault();
    options.select(items[next].id);
    reveal();
  }

  return { list, optionId, onKey, reveal };
}
