<script setup lang="ts">
import { LayoutGrid, Rows3, List } from 'lucide-vue-next';
import { useUiStore, type ViewMode } from '@/stores/ui';
import { cn } from '@/lib/utils';

const ui = useUiStore();

const options: Array<{ id: ViewMode; label: string; icon: typeof LayoutGrid }> = [
  { id: 'grid', label: '封面网格', icon: LayoutGrid },
  { id: 'card', label: '标准卡片', icon: Rows3 },
  { id: 'list', label: '双列详情', icon: List }
];
</script>

<template>
  <div
    class="inline-flex items-center rounded-lg border border-line bg-elevated p-0.5"
    role="group"
    aria-label="视图切换"
  >
    <button
      v-for="opt in options"
      :key="opt.id"
      type="button"
      :title="opt.label"
      :aria-pressed="ui.viewMode === opt.id"
      :class="
        cn(
          'flex h-7 w-7 items-center justify-center rounded-md transition',
          ui.viewMode === opt.id
            ? 'bg-surface text-accent shadow-xs'
            : 'text-ink-3 hover:text-ink'
        )
      "
      @click="ui.setViewMode(opt.id)"
    >
      <component :is="opt.icon" class="h-3.5 w-3.5" />
    </button>
  </div>
</template>
