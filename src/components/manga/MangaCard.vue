<script setup lang="ts">
import { computed, onUnmounted } from 'vue';
import { Flame, Play, User } from 'lucide-vue-next';
import { prefetchComicDetail } from '@/services/api';
import type { ComicItem } from '@/services/types';
import { useUiStore, type ViewMode } from '@/stores/ui';
import SmartImage from '@/components/ui/SmartImage.vue';
import { cn, formatPopularity, isCompletedStatus } from '@/lib/utils';

const props = withDefaults(
  defineProps<{
    comic: ComicItem;
    mode?: ViewMode;
    rank?: number;
    eager?: boolean;
    subtitle?: string;
  }>(),
  {
    mode: undefined,
    rank: undefined,
    eager: false,
    subtitle: ''
  }
);

const ui = useUiStore();
const activeMode = computed(() => props.mode ?? ui.viewMode);
const completed = computed(() => isCompletedStatus(props.comic.status));
const popText = computed(() => formatPopularity(props.comic.popular));
const authorText = computed(
  () =>
    props.subtitle ||
    props.comic.author?.map((a) => a.name).join(' / ') ||
    ''
);
const targetAttr = computed(() => (ui.openInNewTab ? '_blank' : undefined));
const relAttr = computed(() => (ui.openInNewTab ? 'noopener noreferrer' : undefined));

let hoverTimer: ReturnType<typeof setTimeout> | null = null;

function onMouseEnter() {
  if (hoverTimer) clearTimeout(hoverTimer);
  hoverTimer = setTimeout(() => {
    prefetchComicDetail(props.comic.path_word);
  }, 380);
}

function onMouseLeave() {
  if (hoverTimer) {
    clearTimeout(hoverTimer);
    hoverTimer = null;
  }
}

onUnmounted(() => {
  if (hoverTimer) clearTimeout(hoverTimer);
});
</script>

<template>
  <!-- Pure cover grid -->
  <RouterLink
    v-if="activeMode === 'grid'"
    :to="`/comic/${comic.path_word}`"
    :target="targetAttr"
    :rel="relAttr"
    class="group relative block aspect-[3/4] overflow-hidden rounded-2xl bg-elevated ring-1 ring-line transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-glow-sm hover:ring-accent/50 focus-visible:ring-2 focus-visible:ring-accent"
    @mouseenter="onMouseEnter"
    @mouseleave="onMouseLeave"
  >
    <SmartImage
      :src="comic.cover"
      :alt="comic.name"
      :eager="eager"
      wrapper-class="h-full w-full"
      img-class="group-hover:scale-105 duration-500"
    />
    <div
      class="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent"
    />

    <span
      v-if="rank"
      :class="
        cn(
          'absolute left-2 top-2 rounded-lg px-1.5 py-0.5 text-[11px] font-extrabold tabular-nums',
          rank === 1 ? 'bg-signal text-on-signal' : 'bg-black/65 text-white backdrop-blur-xl'
        )
      "
    >
      {{ String(rank).padStart(2, '0') }}
    </span>
    <span
      v-if="comic.status !== undefined"
      :class="
        cn(
          'absolute right-2 top-2 h-2 w-2 rounded-full ring-2 ring-black/50',
          completed ? 'bg-complete' : 'bg-signal'
        )
      "
      :title="completed ? '已完结' : '连载中'"
    />

    <div class="absolute inset-x-0 bottom-0 p-2.5 sm:p-3">
      <h3
        class="line-clamp-2 text-xs font-semibold leading-snug text-white transition-colors group-hover:text-signal sm:text-[13px]"
      >
        {{ comic.name }}
      </h3>
    </div>
  </RouterLink>

  <!-- Detail list row -->
  <RouterLink
    v-else-if="activeMode === 'list'"
    :to="`/comic/${comic.path_word}`"
    :target="targetAttr"
    :rel="relAttr"
    class="group flex items-center gap-3.5 rounded-2xl border border-line bg-surface/60 p-3 transition-all duration-200 hover:border-accent/40 hover:bg-surface hover:shadow-glow-sm"
    @mouseenter="onMouseEnter"
    @mouseleave="onMouseLeave"
  >
    <div class="relative w-16 shrink-0 overflow-hidden rounded-xl bg-elevated sm:w-20">
      <SmartImage
        :src="comic.cover"
        :alt="comic.name"
        :eager="eager"
        wrapper-class="aspect-[3/4] h-full w-full"
        img-class="group-hover:scale-105"
      />
      <span
        v-if="rank"
        class="absolute left-1.5 top-1.5 rounded-md bg-black/70 px-1 py-0.5 text-[10px] font-bold tabular-nums text-white backdrop-blur-sm"
      >
        {{ String(rank).padStart(2, '0') }}
      </span>
    </div>

    <div class="flex min-w-0 flex-1 flex-col justify-center py-0.5">
      <h3
        class="line-clamp-1 text-sm font-semibold text-ink transition-colors group-hover:text-accent sm:text-[15px]"
      >
        {{ comic.name }}
      </h3>

      <p
        v-if="authorText"
        class="mt-1 flex items-center gap-1 truncate text-xs text-ink-3"
      >
        <User class="h-3 w-3 shrink-0" />
        <span class="truncate">{{ authorText }}</span>
      </p>

      <div v-if="comic.theme?.length || popText" class="mt-2 flex flex-wrap items-center gap-1.5">
        <span
          v-for="tag in comic.theme?.slice(0, 3)"
          :key="tag.path_word"
          class="rounded-full bg-elevated px-2 py-0.5 text-[11px] text-ink-2"
        >
          {{ tag.name }}
        </span>
        <span
          v-if="popText"
          class="ml-auto flex items-center gap-1 text-[11px] font-medium tabular-nums text-hot"
        >
          <Flame class="h-3 w-3" />
          {{ popText }}
        </span>
      </div>
    </div>

    <div v-if="comic.status !== undefined" class="hidden shrink-0 self-start sm:block">
      <span
        :class="
          cn(
            'rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
            completed ? 'bg-complete/14 text-complete' : 'bg-ongoing/14 text-ongoing'
          )
        "
      >
        {{ completed ? '完结' : '连载' }}
      </span>
    </div>
  </RouterLink>

  <!-- Poster card (default, borderless info under cover) -->
  <RouterLink
    v-else
    :to="`/comic/${comic.path_word}`"
    :target="targetAttr"
    :rel="relAttr"
    class="group flex h-full flex-col rounded-2xl outline-none transition-transform duration-300 ease-out hover:-translate-y-1 focus-visible:-translate-y-1 active:scale-[0.99]"
    @mouseenter="onMouseEnter"
    @mouseleave="onMouseLeave"
  >
    <div
      class="relative aspect-[3/4] overflow-hidden rounded-2xl bg-elevated ring-1 ring-line transition-all duration-300 group-hover:shadow-glow-sm group-hover:ring-accent/50"
    >
      <SmartImage
        :src="comic.cover"
        :alt="comic.name"
        :eager="eager"
        wrapper-class="h-full w-full"
        img-class="group-hover:scale-105 duration-500"
      />
      <span
        v-if="rank"
        :class="
          cn(
            'absolute left-2 top-2 rounded-lg px-1.5 py-0.5 text-[11px] font-extrabold tabular-nums',
            rank === 1 ? 'bg-signal text-on-signal' : 'bg-black/65 text-white backdrop-blur-xl'
          )
        "
      >
        {{ String(rank).padStart(2, '0') }}
      </span>
      <span
        v-if="comic.status !== undefined"
        class="absolute right-2 top-2 flex items-center gap-1 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-medium text-white backdrop-blur-xl"
      >
        <span :class="cn('h-1.5 w-1.5 rounded-full', completed ? 'bg-complete' : 'bg-signal')" />
        {{ completed ? '完结' : '连载' }}
      </span>

      <div
        class="pointer-events-none absolute inset-x-2.5 bottom-2.5 flex translate-y-2 items-center justify-center gap-1.5 rounded-xl bg-black/65 py-1.5 text-xs font-medium text-white opacity-0 backdrop-blur-xl transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100"
      >
        <Play class="h-3 w-3 fill-current" />
        查看作品
      </div>
    </div>

    <div class="flex flex-1 flex-col px-0.5 pt-2.5">
      <h3
        class="line-clamp-1 text-[13.5px] font-semibold leading-snug text-ink transition-colors group-hover:text-accent sm:text-sm"
        :title="comic.name"
      >
        {{ comic.name }}
      </h3>
      <p
        v-if="authorText"
        class="mt-1 line-clamp-1 text-xs text-ink-3"
      >
        {{ authorText }}
      </p>
    </div>
  </RouterLink>
</template>
