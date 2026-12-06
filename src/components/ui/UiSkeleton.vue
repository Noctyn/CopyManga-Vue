<script setup lang="ts">
import { cn } from '@/lib/utils';

defineProps<{
  className?: string;
}>();
</script>

<template>
  <div
    :class="cn('animate-pulse rounded-lg bg-elevated', className)"
    aria-hidden="true"
  />
</template>
