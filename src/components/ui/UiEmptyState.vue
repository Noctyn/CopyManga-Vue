<script setup lang="ts">
import { cn } from '@/lib/utils';

withDefaults(
  defineProps<{
    title: string;
    description?: string;
    className?: string;
  }>(),
  {
    description: '',
    className: ''
  }
);
</script>

<template>
  <div
    :class="
      cn(
        'flex flex-col items-center justify-center rounded-[24px] border border-dashed border-line-strong/70 bg-surface/40 px-6 py-14 text-center',
        className
      )
    "
  >
    <div
      v-if="$slots.icon"
      class="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-soft text-accent ring-8 ring-accent/25"
    >
      <slot name="icon" />
    </div>
    <h3 class="text-base font-semibold tracking-tight text-ink">{{ title }}</h3>
    <p v-if="description" class="mt-2 max-w-md text-balance text-small leading-relaxed text-ink-3">
      {{ description }}
    </p>
    <div v-if="$slots.action" class="mt-6 flex flex-wrap items-center justify-center gap-2.5">
      <slot name="action" />
    </div>
  </div>
</template>
