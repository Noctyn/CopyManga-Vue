<script setup lang="ts">
import { cn } from '@/lib/utils';

defineProps<{
  title: string;
  description?: string;
  className?: string;
}>();
</script>

<template>
  <div
    :class="
      cn(
        'flex flex-col items-center justify-center rounded-xl border border-dashed border-line bg-surface/50 px-6 py-16 text-center',
        className
      )
    "
  >
    <div
      v-if="$slots.icon"
      class="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-elevated text-ink-3"
    >
      <slot name="icon" />
    </div>
    <h3 class="text-body font-semibold text-ink">{{ title }}</h3>
    <p v-if="description" class="mt-1.5 max-w-md text-caption leading-relaxed text-ink-3">
      {{ description }}
    </p>
    <div v-if="$slots.action" class="mt-5">
      <slot name="action" />
    </div>
  </div>
</template>
