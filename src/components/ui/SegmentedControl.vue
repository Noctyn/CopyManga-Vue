<script setup lang="ts">
import type { Component } from 'vue';
import { cn } from '@/lib/utils';

export interface SegmentedOption {
  label: string;
  value: string;
  icon?: Component;
  count?: number | string;
}

withDefaults(
  defineProps<{
    modelValue: string;
    options: SegmentedOption[];
    size?: 'sm' | 'md';
    ariaLabel?: string;
  }>(),
  {
    size: 'md',
    ariaLabel: '选项切换'
  }
);

const emit = defineEmits<{
  'update:modelValue': [value: string];
}>();
</script>

<template>
  <div
    class="inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-full border border-line bg-elevated/80 p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    role="group"
    :aria-label="ariaLabel"
  >
    <button
      v-for="opt in options"
      :key="opt.value"
      type="button"
      :aria-pressed="modelValue === opt.value"
      :class="
        cn(
          'inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full font-medium whitespace-nowrap transition-all duration-200',
          size === 'sm' ? 'h-7 px-3 text-xs' : 'h-8 px-3.5 text-[13px]',
          modelValue === opt.value
            ? 'bg-accent text-on-accent shadow-glow-sm'
            : 'text-ink-2 hover:bg-hover/70 hover:text-ink'
        )
      "
      @click="emit('update:modelValue', opt.value)"
    >
      <component :is="opt.icon" v-if="opt.icon" class="h-3.5 w-3.5" />
      <span>{{ opt.label }}</span>
      <span v-if="opt.count !== undefined" class="text-[11px] tabular-nums opacity-80">
        {{ opt.count }}
      </span>
    </button>
  </div>
</template>
