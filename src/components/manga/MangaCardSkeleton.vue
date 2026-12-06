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
    class="grid grid-cols-1 gap-3 md:grid-cols-2"
  >
    <div
      v-for="i in count"
      :key="i"
      class="flex items-center gap-3.5 rounded-xl border border-line bg-surface p-2.5"
    >
      <UiSkeleton class-name="aspect-[3/4] w-20 shrink-0 rounded-lg" />
      <div class="flex-1 space-y-2">
        <UiSkeleton class-name="h-4 w-3/4 rounded" />
        <UiSkeleton class-name="h-3 w-1/2 rounded" />
        <UiSkeleton class-name="h-5 w-1/3 rounded" />
      </div>
    </div>
  </div>

  <div
    v-else
    class="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-6"
  >
    <div
      v-for="i in count"
      :key="i"
      class="overflow-hidden rounded-xl border border-line bg-surface"
    >
      <UiSkeleton class-name="aspect-[3/4] w-full rounded-none" />
      <div v-if="activeMode === 'card'" class="space-y-1.5 p-2.5">
        <UiSkeleton class-name="h-3.5 w-4/5 rounded" />
        <UiSkeleton class-name="h-3 w-1/2 rounded" />
      </div>
    </div>
  </div>
</template>
