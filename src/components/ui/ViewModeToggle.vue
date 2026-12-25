<script setup lang="ts">
import { LayoutGrid, Rows3, List } from 'lucide-vue-next';
import { useUiStore, type ViewMode } from '@/stores/ui';
import { cn } from '@/lib/utils';

const ui = useUiStore();

const options: Array<{ id: ViewMode; label: string; short: string; icon: typeof LayoutGrid }> = [
  { id: 'grid', label: '封面网格', short: '封面', icon: LayoutGrid },
  { id: 'card', label: '标准卡片', short: '卡片', icon: Rows3 },
  { id: 'list', label: '详情列表', short: '列表', icon: List }
];
</script>

<template>
  <div
    class="glass-pill inline-flex items-center gap-0.5 p-1"
    role="group"
    aria-label="视图切换"
  >
    <button
      v-for="opt in options"
      :key="opt.id"
      type="button"
      :title="opt.label"
      :aria-label="opt.label"
      :aria-pressed="ui.viewMode === opt.id"
      :class="
        cn(
          'flex h-7 items-center justify-center gap-1.5 rounded-full px-2.5 text-xs font-medium transition-all duration-200',
          ui.viewMode === opt.id
            ? 'bg-accent-soft text-accent'
            : 'text-ink-3 hover:bg-elevated hover:text-ink'
        )
      "
      @click="ui.setViewMode(opt.id)"
    >
      <component :is="opt.icon" class="h-3.5 w-3.5" />
      <span class="hidden md:inline">{{ opt.short }}</span>
    </button>
  </div>
</template>
