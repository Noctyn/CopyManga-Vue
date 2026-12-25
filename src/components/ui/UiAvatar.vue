<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { cn, hashHue } from '@/lib/utils';

const props = withDefaults(
  defineProps<{
    src?: string;
    name?: string;
    className?: string;
  }>(),
  {
    src: '',
    name: '',
    className: ''
  }
);

const failed = ref(false);

watch(
  () => props.src,
  () => {
    failed.value = false;
  }
);

const initial = computed(() => {
  const clean = (props.name || '').trim();
  return clean ? clean.charAt(0).toUpperCase() : '?';
});

const bgStyle = computed(() => {
  const hue = hashHue(props.name || 'user');
  return { backgroundColor: `hsl(${hue} 58% 42%)` };
});
</script>

<template>
  <div
    :class="
      cn(
        'relative flex shrink-0 select-none items-center justify-center overflow-hidden rounded-full bg-elevated text-xs font-bold text-white ring-1 ring-line',
        className
      )
    "
    :style="!src || failed ? bgStyle : undefined"
  >
    <img
      v-if="src && !failed"
      :src="src"
      :alt="name || '头像'"
      referrerpolicy="no-referrer"
      class="h-full w-full object-cover"
      @error="failed = true"
    />
    <span v-else>{{ initial }}</span>
  </div>
</template>
