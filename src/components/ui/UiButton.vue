<script setup lang="ts">
import { cn } from '@/lib/utils';

withDefaults(
  defineProps<{
    variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
    size?: 'sm' | 'md' | 'lg';
    type?: 'button' | 'submit' | 'reset';
    disabled?: boolean;
  }>(),
  {
    variant: 'secondary',
    size: 'md',
    type: 'button',
    disabled: false
  }
);
</script>

<template>
  <button
    :type="type"
    :disabled="disabled"
    :class="
      cn(
        'inline-flex items-center justify-center gap-1.5 rounded-lg font-medium transition active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45',
        size === 'sm' && 'h-8 px-2.5 text-caption',
        size === 'md' && 'h-9 px-3.5 text-small',
        size === 'lg' && 'h-10 px-5 text-body font-semibold',
        variant === 'primary' && 'bg-accent text-on-accent hover:bg-accent-hi',
        variant === 'secondary' &&
          'border border-line bg-elevated text-ink hover:border-line-strong hover:bg-hover',
        variant === 'ghost' && 'text-ink-2 hover:bg-elevated hover:text-ink',
        variant === 'danger' &&
          'border border-danger/35 bg-danger/10 text-danger hover:bg-danger/18'
      )
    "
  >
    <slot />
  </button>
</template>
