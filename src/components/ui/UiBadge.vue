<script setup lang="ts">
import { cn } from '@/lib/utils';

withDefaults(
  defineProps<{
    tone?: 'neutral' | 'accent' | 'complete' | 'ongoing' | 'hot' | 'danger';
  }>(),
  {
    tone: 'neutral'
  }
);
</script>

<template>
  <span
    :class="
      cn(
        'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-micro font-semibold',
        tone === 'neutral' && 'bg-elevated text-ink-2',
        tone === 'accent' && 'bg-accent-soft text-accent',
        tone === 'complete' && 'bg-complete/15 text-complete',
        tone === 'ongoing' && 'bg-ongoing/15 text-ongoing',
        tone === 'hot' && 'bg-hot/15 text-hot',
        tone === 'danger' && 'bg-danger/15 text-danger'
      )
    "
  >
    <slot />
  </span>
</template>
