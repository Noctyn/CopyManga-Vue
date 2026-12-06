<script setup lang="ts">
import { computed } from 'vue';
import { ChevronLeft, ChevronRight } from 'lucide-vue-next';
import { cn } from '@/lib/utils';

const props = defineProps<{
  currentPage: number;
  totalPages: number;
}>();

const emit = defineEmits<{
  change: [page: number];
}>();

const pages = computed(() => {
  const total = Math.max(1, props.totalPages);
  const current = Math.min(Math.max(1, props.currentPage), total);
  const items: Array<number | '...'> = [];

  if (total <= 7) {
    for (let i = 1; i <= total; i += 1) items.push(i);
    return items;
  }

  items.push(1);
  if (current > 3) items.push('...');
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  for (let i = start; i <= end; i += 1) items.push(i);
  if (current < total - 2) items.push('...');
  items.push(total);
  return items;
});
</script>

<template>
  <nav
    v-if="totalPages > 1"
    aria-label="分页导航"
    class="flex flex-wrap items-center justify-center gap-1.5 pt-4"
  >
    <button
      type="button"
      :disabled="currentPage <= 1"
      aria-label="上一页"
      class="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-surface text-ink-2 transition hover:border-line-strong hover:text-ink disabled:pointer-events-none disabled:opacity-40"
      @click="emit('change', currentPage - 1)"
    >
      <ChevronLeft class="h-4 w-4" />
    </button>

    <template v-for="(item, idx) in pages" :key="`${item}-${idx}`">
      <span
        v-if="item === '...'"
        class="px-2 text-caption text-ink-3 select-none"
      >
        …
      </span>
      <button
        v-else
        type="button"
        :aria-current="item === currentPage ? 'page' : undefined"
        :class="
          cn(
            'flex h-9 min-w-9 items-center justify-center rounded-lg px-2.5 text-caption font-medium tabular-nums transition',
            item === currentPage
              ? 'bg-accent font-semibold text-on-accent'
              : 'border border-line bg-surface text-ink-2 hover:border-line-strong hover:text-ink'
          )
        "
        @click="emit('change', item)"
      >
        {{ item }}
      </button>
    </template>

    <button
      type="button"
      :disabled="currentPage >= totalPages"
      aria-label="下一页"
      class="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-surface text-ink-2 transition hover:border-line-strong hover:text-ink disabled:pointer-events-none disabled:opacity-40"
      @click="emit('change', currentPage + 1)"
    >
      <ChevronRight class="h-4 w-4" />
    </button>
  </nav>
</template>
