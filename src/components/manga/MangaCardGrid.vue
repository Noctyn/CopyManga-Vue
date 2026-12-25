<script setup lang="ts">
import { computed } from 'vue';
import type { ComicItem } from '@/services/types';
import { useUiStore, type ViewMode } from '@/stores/ui';
import { cn } from '@/lib/utils';
import MangaCard from './MangaCard.vue';
import MangaCardSkeleton from './MangaCardSkeleton.vue';

const props = withDefaults(
  defineProps<{
    items?: ComicItem[];
    loading?: boolean;
    skeletonCount?: number;
    mode?: ViewMode;
    ranked?: boolean;
    rankOffset?: number;
    eagerCount?: number;
    className?: string;
  }>(),
  {
    items: () => [],
    loading: false,
    skeletonCount: 12,
    mode: undefined,
    ranked: false,
    rankOffset: 0,
    eagerCount: 6,
    className: ''
  }
);

const ui = useUiStore();
const activeMode = computed(() => props.mode ?? ui.viewMode);

const fluidCardGrid =
  'grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(var(--card-min,104px),1fr))] sm:gap-4 sm:[--card-min:124px]';

const gridClass = computed(() => {
  if (activeMode.value === 'list') return 'grid grid-cols-1 gap-3 lg:grid-cols-2';
  return fluidCardGrid;
});
</script>

<template>
  <MangaCardSkeleton v-if="loading" :count="skeletonCount" :mode="activeMode" />
  <div v-else :class="cn(gridClass, className)">
    <MangaCard
      v-for="(item, index) in items"
      :key="item.path_word"
      :comic="item"
      :mode="activeMode"
      :rank="ranked ? rankOffset + index + 1 : undefined"
      :eager="index < eagerCount"
    />
  </div>
</template>
