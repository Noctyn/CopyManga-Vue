<script setup lang="ts">
import { cn } from '@/lib/utils';

withDefaults(
  defineProps<{
    tone?: 'neutral' | 'accent' | 'complete' | 'ongoing' | 'hot' | 'danger' | 'signal';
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
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold leading-4 tracking-wide',
        tone === 'neutral' && 'bg-elevated text-ink-2',
        tone === 'accent' && 'bg-accent-soft text-accent',
        tone === 'signal' && 'bg-signal text-on-signal',
        tone === 'complete' && 'bg-complete/14 text-complete',
        tone === 'ongoing' && 'bg-ongoing/14 text-ongoing',
        tone === 'hot' && 'bg-hot/14 text-hot',
        tone === 'danger' && 'bg-danger/14 text-danger'
      )
    "
  >
    <slot />
  </span>
</template>
