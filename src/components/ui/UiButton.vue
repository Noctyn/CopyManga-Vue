<script setup lang="ts">
import { Loader2 } from 'lucide-vue-next';
import { cn } from '@/lib/utils';

withDefaults(
  defineProps<{
    variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'signal' | 'glass' | 'soft';
    size?: 'sm' | 'md' | 'lg' | 'icon';
    shape?: 'rounded' | 'pill';
    type?: 'button' | 'submit' | 'reset';
    disabled?: boolean;
    loading?: boolean;
  }>(),
  {
    variant: 'secondary',
    size: 'md',
    shape: 'rounded',
    type: 'button',
    disabled: false,
    loading: false
  }
);
</script>

<template>
  <button
    :type="type"
    :disabled="disabled || loading"
    :class="
      cn(
        'inline-flex select-none items-center justify-center gap-1.5 font-medium transition-all duration-200 ease-out focus-visible:ring-2 focus-visible:ring-accent/50 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50',
        shape === 'pill' ? 'rounded-full' : 'rounded-xl',
        size === 'sm' && 'h-8 px-3 text-caption',
        size === 'md' && 'h-10 px-4 text-small',
        size === 'lg' && 'h-11 px-6 text-body font-semibold',
        size === 'icon' && 'h-10 w-10 shrink-0 p-0',
        variant === 'primary' && 'bg-accent text-on-accent shadow-glow-sm hover:bg-accent-hi',
        variant === 'signal' && 'bg-signal text-on-signal hover:brightness-105',
        variant === 'secondary' &&
          'border border-line bg-elevated text-ink hover:border-line-strong hover:bg-hover',
        variant === 'glass' && 'glass-bar text-ink hover:border-accent/40 hover:text-accent',
        variant === 'soft' && 'bg-accent-soft text-accent hover:bg-accent/25',
        variant === 'ghost' && 'text-ink-2 hover:bg-elevated hover:text-ink',
        variant === 'danger' &&
          'border border-danger/30 bg-danger/12 text-danger hover:bg-danger/20'
      )
    "
  >
    <Loader2 v-if="loading" class="h-4 w-4 shrink-0 animate-spin" />
    <slot />
  </button>
</template>
