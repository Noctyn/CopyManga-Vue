<script setup lang="ts">
import { onUnmounted, ref, watch } from 'vue';
import { RefreshCw, ImageOff } from 'lucide-vue-next';
import { cn } from '@/lib/utils';

const props = withDefaults(
  defineProps<{
    src: string;
    alt: string;
    className?: string;
    containerClassName?: string;
    eager?: boolean;
    pageIndex?: number;
    recycled?: boolean;
  }>(),
  {
    className: '',
    containerClassName: '',
    eager: false,
    pageIndex: undefined,
    recycled: false
  }
);

const emit = defineEmits<{
  dimensions: [width: number, height: number, isWide: boolean];
}>();

const loaded = ref(false);
const error = ref(false);
const retryKey = ref(0);
const imgRef = ref<HTMLImageElement | null>(null);
let watchdogTimer: ReturnType<typeof setTimeout> | null = null;

function clearWatchdog() {
  if (watchdogTimer) {
    clearTimeout(watchdogTimer);
    watchdogTimer = null;
  }
}

function handleLoad(el: HTMLImageElement) {
  clearWatchdog();
  loaded.value = true;
  error.value = false;
  if (el.naturalWidth > 0 && el.naturalHeight > 0) {
    emit('dimensions', el.naturalWidth, el.naturalHeight, el.naturalWidth > el.naturalHeight * 1.15);
  }
}

function startWatchdog() {
  clearWatchdog();
  if (props.recycled) return;
  const el = imgRef.value;
  if (el?.complete && el.naturalWidth > 0) {
    handleLoad(el);
    return;
  }
  loaded.value = false;
  error.value = false;
  watchdogTimer = setTimeout(() => {
    const current = imgRef.value;
    if (current?.complete && current.naturalWidth > 0) {
      handleLoad(current);
    } else {
      error.value = true;
    }
  }, 6000);
}

watch(
  () => [props.src, props.recycled, retryKey.value] as const,
  () => {
    startWatchdog();
  },
  { immediate: true }
);

onUnmounted(clearWatchdog);

function retryImage(e: MouseEvent) {
  e.stopPropagation();
  error.value = false;
  loaded.value = false;
  retryKey.value += 1;
}
</script>

<template>
  <div
    v-if="recycled"
    :class="cn('relative flex items-center justify-center overflow-hidden bg-reader-bg', containerClassName)"
  />
  <div
    v-else
    :class="cn('relative flex items-center justify-center overflow-hidden bg-reader-bg', containerClassName)"
  >
    <div
      v-if="!loaded && !error"
      class="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 select-none"
    >
      <div
        class="h-6 w-6 animate-spin rounded-full border-2 border-media-ink/15 border-t-media-ink/65"
      />
      <span
        v-if="typeof pageIndex === 'number'"
        class="font-mono text-micro tracking-widest text-media-ink/55"
      >
        {{ String(pageIndex + 1).padStart(2, '0') }}
      </span>
    </div>

    <div
      v-if="error"
      class="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-reader-bg p-4 text-center select-none"
    >
      <ImageOff class="h-6 w-6 text-danger/70" />
      <p class="text-caption text-danger/90">图片加载超时</p>
      <button
        type="button"
        class="flex items-center gap-1.5 rounded-lg border border-media-ink/15 bg-media-ink/10 px-2.5 py-1.5 text-caption text-media-ink/85 transition hover:bg-media-ink/15 touch-44"
        @click="retryImage"
      >
        <RefreshCw class="h-3 w-3" />
        重试
      </button>
    </div>

    <img
      ref="imgRef"
      :key="`${src}-${retryKey}`"
      :src="src"
      :alt="alt"
      referrerpolicy="no-referrer"
      :loading="eager ? 'eager' : 'lazy'"
      :decoding="eager ? 'sync' : 'async'"
      :class="
        cn(
          'pointer-events-none select-none transition-[opacity,transform] duration-400 ease-out',
          loaded ? 'scale-100 opacity-100' : 'scale-[0.995] opacity-0',
          className
        )
      "
      @load="(e) => handleLoad(e.currentTarget as HTMLImageElement)"
      @error="
        clearWatchdog();
        error = true;
        loaded = false;
      "
    />
  </div>
</template>
