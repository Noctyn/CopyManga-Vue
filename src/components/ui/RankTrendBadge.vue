<script setup lang="ts">
import { ArrowUp, ArrowDown, Minus } from 'lucide-vue-next';
import type { RankTrend } from '@/services/types';
import { cn } from '@/lib/utils';

defineProps<{
  trend?: RankTrend;
  className?: string;
}>();
</script>

<template>
  <span
    v-if="trend === 'up'"
    title="排名上升"
    :class="cn('inline-flex shrink-0 items-center text-accent', className)"
  >
    <ArrowUp class="h-3.5 w-3.5" />
  </span>
  <span
    v-else-if="trend === 'down'"
    title="排名下降"
    :class="cn('inline-flex shrink-0 items-center text-complete', className)"
  >
    <ArrowDown class="h-3.5 w-3.5" />
  </span>
  <span
    v-else-if="trend === 'flat'"
    title="排名持平"
    :class="cn('inline-flex shrink-0 items-center text-ink-3', className)"
  >
    <Minus class="h-3.5 w-3.5" />
  </span>
</template>
