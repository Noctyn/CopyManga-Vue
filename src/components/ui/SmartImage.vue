<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { ImageOff } from 'lucide-vue-next';
import { cn, hashHue } from '@/lib/utils';

const props = withDefaults(
  defineProps<{
    src?: string;
    alt: string;
    wrapperClass?: string;
    imgClass?: string;
    eager?: boolean;
  }>(),
  {
    src: '',
    wrapperClass: '',
    imgClass: '',
    eager: false
  }
);

const loaded = ref(false);
const failed = ref(false);
const imgEl = ref<HTMLImageElement | null>(null);

watch(
  () => props.src,
  () => {
    loaded.value = false;
    failed.value = false;
  }
);

const placeholderBg = computed(() => {
  const hue = hashHue(props.src || props.alt || 'comic');
  return `hsl(${hue} 40% 52% / 0.14)`;
});

function onLoad() {
  loaded.value = true;
  failed.value = false;
}

function onError() {
  failed.value = true;
  loaded.value = false;
}

watch(imgEl, (el) => {
  if (el && el.complete && el.naturalWidth > 0) {
    loaded.value = true;
  }
});
</script>

<template>
  <div
    :class="cn('relative overflow-hidden bg-elevated', wrapperClass)"
    :style="!loaded && !failed ? { backgroundColor: placeholderBg } : undefined"
  >
    <img
      v-if="src && !failed"
      ref="imgEl"
      :src="src"
      :alt="alt"
      referrerpolicy="no-referrer"
      :loading="eager ? 'eager' : 'lazy'"
      :decoding="eager ? 'sync' : 'async'"
      :class="
        cn(
          'h-full w-full object-cover transition-opacity duration-500 ease-out',
          loaded ? 'opacity-100' : 'opacity-0',
          imgClass
        )
      "
      @load="onLoad"
      @error="onError"
    />
    <div
      v-else-if="failed || !src"
      class="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-accent/20 via-elevated to-signal/20 text-ink-3"
      :aria-label="alt"
    >
      <ImageOff class="h-5 w-5 opacity-45" />
    </div>
  </div>
</template>
