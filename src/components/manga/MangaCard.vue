<script setup lang="ts">
import { computed, onUnmounted } from 'vue';
import { Flame, User } from 'lucide-vue-next';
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
  <!-- Mode 1: Pure Cover Grid (MangaDex Cover-first density) -->
  <RouterLink
    v-if="activeMode === 'grid'"
    :to="`/comic/${comic.path_word}`"
    :target="targetAttr"
    :rel="relAttr"
    class="group relative block aspect-[3/4] overflow-hidden rounded-xl border border-line bg-elevated transition-colors hover:border-accent/60"
    @mouseenter="onMouseEnter"
    @mouseleave="onMouseLeave"
  >
    <SmartImage
      :src="comic.cover"
      :alt="comic.name"
      :eager="eager"
      wrapper-class="h-full w-full"
      img-class="transition-transform duration-500 group-hover:scale-[1.04]"
    />
    <div
      class="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent"
    />

    <span
      v-if="rank"
      class="absolute left-2 top-2 rounded-md bg-black/70 px-1.5 py-0.5 text-micro font-bold tabular-nums text-media-ink backdrop-blur-sm"
    >
      #{{ rank }}
    </span>
    <span
      v-if="comic.status !== undefined"
      :class="
        cn(
          'absolute right-2 top-2 h-2 w-2 rounded-full ring-2 ring-black/40',
          completed ? 'bg-complete' : 'bg-ongoing'
        )
      "
      :title="completed ? '已完结' : '连载中'"
    />

    <div class="absolute inset-x-0 bottom-0 p-2.5">
      <h3
        class="line-clamp-2 text-small font-semibold leading-snug text-media-ink transition-colors group-hover:text-accent"
      >
        {{ comic.name }}
      </h3>
    </div>
  </RouterLink>

  <!-- Mode 3: Two-Column Detail List (MangaDex Detailed Row) -->
  <RouterLink
    v-else-if="activeMode === 'list'"
    :to="`/comic/${comic.path_word}`"
    :target="targetAttr"
    :rel="relAttr"
    class="group flex items-stretch gap-3.5 rounded-xl border border-line bg-surface p-2.5 transition-colors hover:border-accent/55 hover:bg-elevated/60"
    @mouseenter="onMouseEnter"
    @mouseleave="onMouseLeave"
  >
    <div class="relative w-20 shrink-0 overflow-hidden rounded-lg bg-elevated sm:w-22">
      <SmartImage
        :src="comic.cover"
        :alt="comic.name"
        :eager="eager"
        wrapper-class="aspect-[3/4] h-full w-full"
        img-class="transition-transform duration-500 group-hover:scale-[1.04]"
      />
      <span
        v-if="rank"
        class="absolute left-1.5 top-1.5 rounded bg-black/75 px-1 py-0.5 text-micro font-bold tabular-nums text-media-ink"
      >
        {{ String(rank).padStart(2, '0') }}
      </span>
    </div>

    <div class="flex min-w-0 flex-1 flex-col justify-between py-0.5">
      <div>
        <div class="flex items-start justify-between gap-2">
          <h3
            class="line-clamp-2 text-body font-semibold leading-snug text-ink transition-colors group-hover:text-accent"
          >
            {{ comic.name }}
          </h3>
          <span
            v-if="comic.status !== undefined"
            :class="
              cn(
                'mt-0.5 shrink-0 rounded px-1.5 py-0.5 text-micro font-medium',
                completed ? 'bg-complete/15 text-complete' : 'bg-ongoing/15 text-ongoing'
              )
            "
          >
            {{ completed ? '完结' : '连载' }}
          </span>
        </div>

        <p
          v-if="authorText"
          class="mt-1 flex items-center gap-1 truncate text-caption text-ink-3"
        >
          <User class="h-3 w-3 shrink-0" />
          <span class="truncate">{{ authorText }}</span>
        </p>
      </div>

      <div class="mt-2 flex flex-wrap items-center gap-1.5">
        <span
          v-for="tag in comic.theme?.slice(0, 3)"
          :key="tag.path_word"
          class="rounded bg-elevated px-1.5 py-0.5 text-micro text-ink-2"
        >
          {{ tag.name }}
        </span>
        <span
          v-if="popText"
          class="ml-auto flex items-center gap-1 text-micro font-medium tabular-nums text-hot"
        >
          <Flame class="h-3 w-3" />
          {{ popText }}
        </span>
      </div>
    </div>
  </RouterLink>

  <!-- Mode 2: Standard Card (Default) -->
  <RouterLink
    v-else
    :to="`/comic/${comic.path_word}`"
    :target="targetAttr"
    :rel="relAttr"
    class="group flex h-full flex-col overflow-hidden rounded-xl border border-line bg-surface transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-accent/55"
    @mouseenter="onMouseEnter"
    @mouseleave="onMouseLeave"
  >
    <div class="relative aspect-[3/4] overflow-hidden bg-elevated">
      <SmartImage
        :src="comic.cover"
        :alt="comic.name"
        :eager="eager"
        wrapper-class="h-full w-full"
        img-class="transition-transform duration-500 group-hover:scale-[1.03]"
      />
      <span
        v-if="rank"
        class="absolute left-2 top-2 rounded-md bg-black/75 px-1.5 py-0.5 text-micro font-bold tabular-nums text-media-ink backdrop-blur-sm"
      >
        {{ String(rank).padStart(2, '0') }}
      </span>
      <span
        v-if="comic.status !== undefined"
        :class="
          cn(
            'absolute right-2 top-2 rounded-md px-1.5 py-0.5 text-micro font-semibold backdrop-blur-sm',
            completed ? 'bg-complete/90 text-white' : 'bg-black/65 text-media-ink'
          )
        "
      >
        {{ completed ? '完结' : '连载' }}
      </span>
      <span
        v-if="popText"
        class="absolute bottom-2 left-2 flex items-center gap-1 rounded-md bg-black/65 px-1.5 py-0.5 text-micro font-medium tabular-nums text-media-ink backdrop-blur-sm"
      >
        <Flame class="h-3 w-3 text-hot" />
        {{ popText }}
      </span>
    </div>

    <div class="flex flex-1 flex-col p-2.5">
      <h3
        class="line-clamp-2 text-small font-medium leading-snug text-ink transition-colors group-hover:text-accent"
        :title="comic.name"
      >
        {{ comic.name }}
      </h3>
      <p
        v-if="authorText"
        class="mt-auto truncate pt-1.5 text-caption text-ink-3"
      >
        {{ authorText }}
      </p>
    </div>
  </RouterLink>
</template>
