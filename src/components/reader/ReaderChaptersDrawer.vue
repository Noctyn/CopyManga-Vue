<script setup lang="ts">
import { nextTick, ref, watch } from 'vue';
import { List, X, Crosshair, ArrowDownUp } from 'lucide-vue-next';
import type { ChapterItem } from '@/services/types';
import { cn } from '@/lib/utils';

const props = defineProps<{
  open: boolean;
  chapters: ChapterItem[];
  activeUuid: string;
}>();

const emit = defineEmits<{
  close: [];
  select: [chapterId: string];
  mouseenter: [];
  mouseleave: [];
}>();

const reversed = ref(false);
const activeEl = ref<HTMLButtonElement | null>(null);

function jumpToCurrent() {
  activeEl.value?.scrollIntoView({ block: 'center', behavior: 'smooth' });
}

watch(
  () => props.open,
  async (isOpen) => {
    if (isOpen) {
      await nextTick();
      window.setTimeout(jumpToCurrent, 220);
    }
  }
);
</script>

<template>
  <aside
    :aria-hidden="!open"
    :inert="!open"
    :class="
      cn(
        'chapter-drawer fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-media-ink/10 bg-reader-surface text-media-ink shadow-panel transition-transform duration-300 ease-out sm:w-80',
        open ? 'translate-x-0' : 'pointer-events-none -translate-x-full'
      )
    "
    @mouseenter="emit('mouseenter')"
    @mouseleave="emit('mouseleave')"
    @wheel.stop
  >
    <div class="flex items-center justify-between gap-2 border-b border-media-ink/10 p-3.5">
      <div class="flex items-center gap-2">
        <List class="h-4 w-4 text-accent" />
        <h2 class="text-body font-semibold text-media-ink">章节目录</h2>
        <span class="rounded bg-media-ink/10 px-1.5 py-0.5 text-micro tabular-nums text-media-ink/70">
          {{ chapters.length }}
        </span>
      </div>

      <div class="flex items-center gap-1">
        <button
          type="button"
          title="定位当前话"
          class="rounded-md p-1.5 text-media-ink/65 transition hover:bg-media-ink/10 hover:text-media-ink"
          @click="jumpToCurrent"
        >
          <Crosshair class="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          title="倒序/正序"
          class="rounded-md p-1.5 text-media-ink/65 transition hover:bg-media-ink/10 hover:text-media-ink"
          @click="reversed = !reversed"
        >
          <ArrowDownUp class="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          aria-label="关闭目录"
          class="rounded-md p-1.5 text-media-ink/65 transition hover:bg-media-ink/10 hover:text-media-ink"
          @click="emit('close')"
        >
          <X class="h-3.5 w-3.5" />
        </button>
      </div>
    </div>

    <div class="flex-1 space-y-1 overflow-y-auto p-2.5 custom-scroll">
      <button
        v-for="ch in reversed ? [...chapters].reverse() : chapters"
        :key="ch.id"
        :ref="
          (el) => {
            if (ch.id === activeUuid) activeEl = el as HTMLButtonElement | null;
          }
        "
        type="button"
        :class="
          cn(
            'cv-row flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-caption transition',
            ch.id === activeUuid
              ? 'bg-accent font-semibold text-on-accent'
              : 'text-media-ink/80 hover:bg-media-ink/10 hover:text-media-ink'
          )
        "
        @click="emit('select', ch.id)"
      >
        <span class="truncate">{{ ch.name }}</span>
        <span v-if="ch.id === activeUuid" class="ml-2 shrink-0 text-[10px] opacity-85">当前</span>
      </button>
    </div>
  </aside>
</template>
