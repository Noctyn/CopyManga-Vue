<script setup lang="ts">
import { computed } from 'vue';
import { useUiStore, type ViewMode } from '@/stores/ui';
import UiSkeleton from '@/components/ui/UiSkeleton.vue';

const props = withDefaults(
  defineProps<{
    count?: number;
    mode?: ViewMode;
  }>(),
  {
    count: 12,
    mode: undefined
  }
);

const ui = useUiStore();
const activeMode = computed(() => props.mode ?? ui.viewMode);
</script>

<template>
  <div
    v-if="activeMode === 'list'"
    class="grid grid-cols-1 gap-3 lg:grid-cols-2"
  >
    <div
      v-for="i in count"
      :key="i"
      class="flex items-center gap-3.5 rounded-2xl border border-line bg-surface/50 p-3"
    >
      <UiSkeleton class-name="aspect-[3/4] w-16 shrink-0 rounded-xl sm:w-20" />
      <div class="flex-1 space-y-2.5">
        <UiSkeleton class-name="h-4 w-3/4 rounded-full" />
        <UiSkeleton class-name="h-3 w-1/2 rounded-full" />
        <UiSkeleton class-name="h-4 w-2/5 rounded-full" />
      </div>
    </div>
  </div>

  <div
    v-else-if="activeMode === 'grid'"
    class="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(var(--card-min,104px),1fr))] sm:gap-4 sm:[--card-min:124px]"
  >
    <UiSkeleton
      v-for="i in count"
      :key="i"
      class-name="aspect-[3/4] w-full rounded-2xl"
    />
  </div>

  <div
    v-else
    class="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(var(--card-min,104px),1fr))] sm:gap-4 sm:[--card-min:124px]"
  >
    <div v-for="i in count" :key="i" class="flex flex-col">
      <UiSkeleton class-name="aspect-[3/4] w-full rounded-2xl" />
      <div class="space-y-2 px-0.5 pt-2.5">
        <UiSkeleton class-name="h-3.5 w-4/5 rounded-full" />
        <UiSkeleton class-name="h-3 w-1/2 rounded-full" />
      </div>
    </div>
  </div>
</template>
