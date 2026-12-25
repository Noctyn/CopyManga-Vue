<script setup lang="ts">
import { cn } from '@/lib/utils';

withDefaults(
  defineProps<{
    className?: string;
  }>(),
  {
    className: ''
  }
);
</script>

<template>
  <div :class="cn('skeleton', className)" aria-hidden="true" />
</template>
