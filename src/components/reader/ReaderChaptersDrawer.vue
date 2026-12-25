<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { List, X, Crosshair, ArrowDownUp, Search, Check } from 'lucide-vue-next';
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
const keyword = ref('');
const activeEl = ref<HTMLButtonElement | null>(null);

const visibleChapters = computed(() => {
  const kw = keyword.value.trim().toLowerCase();
  const base = kw
    ? props.chapters.filter((ch) => ch.name.toLowerCase().includes(kw))
    : props.chapters;
  return reversed.value ? [...base].reverse() : base;
});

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
        'chapter-drawer fixed bottom-3 left-3 top-3 z-50 flex w-[min(21rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-[28px] border border-media-ink/12 bg-reader-surface/96 text-media-ink shadow-panel backdrop-blur-xl transition-all duration-300 ease-out sm:w-80',
        open ? 'translate-x-0 opacity-100' : 'pointer-events-none -translate-x-[calc(100%+1rem)] opacity-0'
      )
    "
    @mouseenter="emit('mouseenter')"
    @mouseleave="emit('mouseleave')"
    @wheel.stop
  >
    <div class="space-y-3 border-b border-media-ink/10 p-4">
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-2.5">
          <span class="flex h-8 w-8 items-center justify-center rounded-xl bg-accent-soft text-accent">
            <List class="h-4 w-4" />
          </span>
          <div>
            <h2 class="text-sm font-bold text-media-ink">章节目录</h2>
            <p class="text-[11px] tabular-nums text-media-ink/50">共 {{ chapters.length }} 话</p>
          </div>
        </div>

        <div class="flex items-center gap-1">
          <button
            type="button"
            title="定位当前话"
            aria-label="定位当前话"
            class="flex h-8 w-8 items-center justify-center rounded-full text-media-ink/65 transition hover:bg-media-ink/10 hover:text-media-ink"
            @click="jumpToCurrent"
          >
            <Crosshair class="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            :title="reversed ? '切换为正序' : '切换为倒序'"
            :aria-label="reversed ? '切换为正序' : '切换为倒序'"
            :class="
              cn(
                'flex h-8 w-8 items-center justify-center rounded-full transition',
                reversed ? 'bg-accent-soft text-accent' : 'text-media-ink/65 hover:bg-media-ink/10 hover:text-media-ink'
              )
            "
            @click="reversed = !reversed"
          >
            <ArrowDownUp class="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            aria-label="关闭目录"
            class="flex h-8 w-8 items-center justify-center rounded-full text-media-ink/65 transition hover:bg-media-ink/10 hover:text-media-ink"
            @click="emit('close')"
          >
            <X class="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div class="relative">
        <Search class="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-media-ink/45" />
        <input
          v-model="keyword"
          type="text"
          placeholder="筛选章节名称或序号…"
          aria-label="筛选章节"
          class="h-9 w-full rounded-full border border-media-ink/10 bg-media-ink/[0.06] pl-9 pr-8 text-xs text-media-ink transition placeholder:text-media-ink/40 focus:border-accent/50 focus:outline-none"
        />
        <button
          v-if="keyword"
          type="button"
          aria-label="清空筛选"
          class="absolute right-2 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full bg-media-ink/15 text-media-ink/70 hover:text-media-ink"
          @click="keyword = ''"
        >
          <X class="h-3 w-3" />
        </button>
      </div>
    </div>

    <div v-if="visibleChapters.length > 0" class="custom-scroll flex-1 space-y-1 overflow-y-auto p-2.5">
      <button
        v-for="ch in visibleChapters"
        :key="ch.id"
        :ref="
          (el) => {
            if (ch.id === activeUuid) activeEl = el as HTMLButtonElement | null;
          }
        "
        type="button"
        :class="
          cn(
            'cv-row flex w-full items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-left text-xs transition',
            ch.id === activeUuid
              ? 'bg-accent font-semibold text-on-accent shadow-glow-sm'
              : 'text-media-ink/80 hover:bg-media-ink/8 hover:text-media-ink'
          )
        "
        @click="emit('select', ch.id)"
      >
        <span class="truncate">{{ ch.name }}</span>
        <span
          v-if="ch.id === activeUuid"
          class="flex shrink-0 items-center gap-1 rounded-full bg-white/20 px-2 py-0.5 text-[10px]"
        >
          <Check class="h-2.5 w-2.5" />
          当前
        </span>
      </button>
    </div>

    <div v-else class="flex flex-1 flex-col items-center justify-center gap-2 px-4 py-12 text-center">
      <p class="text-xs text-media-ink/60">
        {{ keyword.trim() ? `未找到匹配「${keyword.trim()}」的章节` : '暂无章节数据' }}
      </p>
      <button
        v-if="keyword.trim()"
        type="button"
        class="rounded-full bg-media-ink/10 px-3 py-1.5 text-[11px] text-media-ink/80"
        @click="keyword = ''"
      >
        清空筛选
      </button>
    </div>
  </aside>
</template>
