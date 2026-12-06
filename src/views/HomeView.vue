<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  Compass,
  Trophy,
  Flame,
  Sparkles,
  ThumbsUp,
  Layers
} from 'lucide-vue-next';
import { fetchHomeData } from '@/services/api';
import type { HomeData } from '@/services/types';
import { useHistoryStore } from '@/stores/history';
import { useUiStore } from '@/stores/ui';
import { usePageTitle } from '@/composables/usePageTitle';
import { useRetry } from '@/composables/useRetry';
import MangaCard from '@/components/manga/MangaCard.vue';
import SmartImage from '@/components/ui/SmartImage.vue';
import UiSkeleton from '@/components/ui/UiSkeleton.vue';
import UiEmptyState from '@/components/ui/UiEmptyState.vue';
import RankTrendBadge from '@/components/ui/RankTrendBadge.vue';
import { cn } from '@/lib/utils';

usePageTitle('首页');

const historyStore = useHistoryStore();
const ui = useUiStore();
const { retryKey, retry } = useRetry();

const data = ref<HomeData | null>(null);
const loading = ref(true);
const error = ref<string | null>(null);
const slide = ref(0);
const paused = ref(false);
const rankPeriod = ref<'day' | 'week' | 'month' | 'total'>('day');
const rankGender = ref<'man' | 'woman'>('man');

const recommendRail = ref<HTMLDivElement | null>(null);
const newestRail = ref<HTMLDivElement | null>(null);
let touchX: number | null = null;
let autoTimer: ReturnType<typeof setInterval> | null = null;

const recentEntries = computed(() => historyStore.recentList.slice(0, 3));
const targetAttr = computed(() => (ui.openInNewTab ? '_blank' : undefined));
const relAttr = computed(() => (ui.openInNewTab ? 'noopener noreferrer' : undefined));

const banners = computed(() => data.value?.banners ?? []);
const currentBanner = computed(() => banners.value[slide.value] ?? banners.value[0] ?? null);

const activeRankGroup = computed(() => {
  return data.value?.rankings?.[rankPeriod.value]?.[rankGender.value] ?? null;
});

const rankCombinedList = computed(() => {
  const group = activeRankGroup.value;
  if (!group) return [];
  const all = [];
  if (group.top1) all.push(group.top1);
  all.push(...group.rest);
  return all;
});

async function load() {
  loading.value = true;
  error.value = null;
  try {
    data.value = await fetchHomeData();
  } catch (err: unknown) {
    error.value = err instanceof Error ? err.message : '加载首页失败';
  } finally {
    loading.value = false;
  }
}

watch(retryKey, () => {
  void load();
});

onMounted(() => {
  void load();
});

watch(
  [() => banners.value.length, paused],
  ([count, isPaused]) => {
    if (autoTimer) {
      clearInterval(autoTimer);
      autoTimer = null;
    }
    if (count > 1 && !isPaused) {
      autoTimer = setInterval(() => {
        slide.value = (slide.value + 1) % count;
      }, 6000);
    }
  },
  { immediate: true }
);

onUnmounted(() => {
  if (autoTimer) clearInterval(autoTimer);
});

function prevSlide() {
  if (banners.value.length < 2) return;
  slide.value = (slide.value - 1 + banners.value.length) % banners.value.length;
}

function nextSlide() {
  if (banners.value.length < 2) return;
  slide.value = (slide.value + 1) % banners.value.length;
}

function scrollRail(el: HTMLDivElement | null, dir: -1 | 1) {
  if (!el) return;
  el.scrollBy({ left: dir * Math.max(320, el.clientWidth * 0.72), behavior: 'smooth' });
}

const periods: Array<{ id: 'day' | 'week' | 'month' | 'total'; label: string }> = [
  { id: 'day', label: '日榜' },
  { id: 'week', label: '周榜' },
  { id: 'month', label: '月榜' },
  { id: 'total', label: '总榜' }
];
</script>

<template>
  <!-- Loading skeleton -->
  <div v-if="loading" class="space-y-8 pt-4">
    <UiSkeleton class-name="h-[340px] w-full rounded-2xl sm:h-[400px]" />
    <div class="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
      <UiSkeleton v-for="i in 6" :key="i" class-name="aspect-[3/4] rounded-xl" />
    </div>
  </div>

  <!-- Error -->
  <UiEmptyState
    v-else-if="error || !data"
    title="首页数据加载失败"
    :description="error || '请检查网络或稍后重试'"
    class-name="my-12"
  >
    <template #icon><Compass class="h-6 w-6" /></template>
    <template #action>
      <button
        type="button"
        class="rounded-xl bg-accent px-4 py-2 text-caption font-semibold text-on-accent transition hover:bg-accent-hi"
        @click="retry"
      >
        重新加载
      </button>
    </template>
  </UiEmptyState>

  <!-- Main Content -->
  <div v-else class="space-y-10">
    <!-- ============ Full-Bleed MangaDex Editorial Hero ============ -->
    <section
      v-if="currentBanner"
      class="relative -mx-4 -mt-14 overflow-hidden border-b border-line bg-media pt-14 sm:-mx-6 lg:-mx-8"
      @mouseenter="paused = true"
      @mouseleave="paused = false"
      @touchstart="(e) => (touchX = e.touches[0].clientX)"
      @touchend="
        (e) => {
          if (touchX === null || banners.length < 2) return;
          const delta = e.changedTouches[0].clientX - touchX;
          if (Math.abs(delta) > 40) delta > 0 ? prevSlide() : nextSlide();
          touchX = null;
        }
      "
    >
      <!-- Blurred ambient cover backdrop -->
      <img
        :src="currentBanner.cover"
        alt=""
        referrerpolicy="no-referrer"
        aria-hidden="true"
        class="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-30 blur-2xl transition-opacity duration-500"
      />
      <div
        class="pointer-events-none absolute inset-0 bg-gradient-to-t from-canvas via-black/55 to-black/40"
      />

      <div
        class="relative mx-auto flex max-w-[1440px] flex-col gap-6 px-4 pb-6 pt-5 sm:px-6 md:flex-row md:items-end lg:px-8 lg:pb-8 lg:pt-8"
      >
        <!-- Crisp Wide Banner Preview matching upstream ~2:1 aspect -->
        <RouterLink
          :to="`/comic/${currentBanner.path_word}`"
          :target="targetAttr"
          :rel="relAttr"
          class="group mx-auto w-full max-w-md shrink-0 overflow-hidden rounded-xl border border-white/20 shadow-panel md:mx-0 md:w-[360px] lg:w-[440px]"
        >
          <SmartImage
            :src="currentBanner.cover"
            :alt="currentBanner.title"
            eager
            wrapper-class="aspect-[16/8]"
            img-class="transition-transform duration-500 group-hover:scale-[1.03]"
          />
        </RouterLink>

        <!-- Headline & Controls -->
        <div class="flex min-w-0 flex-1 flex-col justify-between gap-5 text-center md:text-left">
          <div class="space-y-2.5">
            <div class="flex flex-wrap items-center justify-center gap-2 md:justify-start">
              <span class="rounded-md bg-accent px-2 py-0.5 text-micro font-bold tabular-nums text-on-accent">
                NO. {{ String(slide + 1).padStart(2, '0') }}
              </span>
              <span class="text-caption font-medium text-white/75">编辑精选作品</span>
            </div>

            <h1 class="line-clamp-2 text-2xl font-bold tracking-tight text-white sm:text-display">
              {{ currentBanner.title }}
            </h1>
            <p class="max-w-xl text-small text-white/70">
              点击查看完整章节目录、作品简介与漫友热评，随时开启沉浸式漫画阅读。
            </p>
          </div>

          <div class="flex flex-wrap items-center justify-center gap-3 md:justify-between">
            <RouterLink
              :to="`/comic/${currentBanner.path_word}`"
              :target="targetAttr"
              :rel="relAttr"
              class="inline-flex h-10 items-center gap-2 rounded-xl bg-accent px-5 text-small font-semibold text-on-accent transition hover:bg-accent-hi active:scale-[0.99]"
            >
              <span>立即阅读</span>
              <ArrowRight class="h-4 w-4" />
            </RouterLink>

            <div v-if="banners.length > 1" class="flex items-center gap-2">
              <button
                type="button"
                aria-label="上一张"
                class="flex h-9 w-9 items-center justify-center rounded-xl border border-white/20 bg-black/40 text-white transition hover:bg-black/65"
                @click="prevSlide"
              >
                <ChevronLeft class="h-4 w-4" />
              </button>
              <div class="flex items-center gap-1.5 rounded-xl border border-white/15 bg-black/40 px-2.5 py-2">
                <button
                  v-for="(b, idx) in banners"
                  :key="b.path_word + idx"
                  type="button"
                  :aria-label="`切换到第 ${idx + 1} 张`"
                  :class="
                    cn(
                      'h-1.5 rounded-full transition-all',
                      idx === slide ? 'w-6 bg-accent' : 'w-1.5 bg-white/45 hover:bg-white/75'
                    )
                  "
                  @click="slide = idx"
                />
              </div>
              <button
                type="button"
                aria-label="下一张"
                class="flex h-9 w-9 items-center justify-center rounded-xl border border-white/20 bg-black/40 text-white transition hover:bg-black/65"
                @click="nextSlide"
              >
                <ChevronRight class="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- ============ Continue Reading Dock ============ -->
    <section v-if="recentEntries.length > 0" aria-label="继续阅读" class="panel p-4 sm:p-5">
      <div class="mb-3.5 flex items-center justify-between gap-3">
        <h2 class="flex items-center gap-2 text-body font-semibold text-ink">
          <BookOpen class="h-4 w-4 text-accent" />
          <span>继续阅读</span>
        </h2>
        <RouterLink
          to="/history"
          class="group flex items-center gap-1 text-caption text-ink-3 transition hover:text-accent"
        >
          <span>全部历史</span>
          <ArrowRight class="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
        </RouterLink>
      </div>

      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <RouterLink
          v-for="entry in recentEntries"
          :key="entry.path_word"
          :to="`/comic/${entry.path_word}/chapter/${entry.chapterId}`"
          :target="targetAttr"
          :rel="relAttr"
          class="group flex items-center gap-3 rounded-xl border border-line bg-elevated/60 p-2.5 transition hover:border-accent/55 hover:bg-elevated"
        >
          <SmartImage
            :src="entry.cover"
            :alt="entry.comicName"
            wrapper-class="aspect-[3/4] w-12 shrink-0 rounded-lg"
          />
          <div class="min-w-0 flex-1">
            <p class="truncate text-small font-semibold text-ink transition-colors group-hover:text-accent">
              {{ entry.comicName }}
            </p>
            <p class="mt-0.5 flex items-center justify-between gap-2 text-caption text-ink-3">
              <span class="truncate">{{ entry.chapterName }}</span>
              <span class="shrink-0 tabular-nums">
                {{ entry.pageIndex + 1 }}/{{ entry.totalPages }}
              </span>
            </p>
            <div class="mt-2 h-1.5 overflow-hidden rounded-full bg-hover">
              <div
                :class="
                  cn(
                    'h-full rounded-full transition-[width] duration-300',
                    entry.pageIndex + 1 >= entry.totalPages ? 'bg-complete' : 'bg-accent'
                  )
                "
                :style="{
                  width: `${Math.min(100, Math.round(((entry.pageIndex + 1) / Math.max(1, entry.totalPages)) * 100))}%`
                }"
              />
            </div>
          </div>
        </RouterLink>
      </div>
    </section>

    <!-- ============ Horizontal Shelf: Recommend ============ -->
    <section v-if="data.recommend.length > 0" class="space-y-3.5">
      <div class="flex items-center justify-between gap-3">
        <h2 class="flex items-center gap-2 text-title font-bold tracking-tight text-ink">
          <ThumbsUp class="h-4.5 w-4.5 text-accent" />
          <span>编辑推荐</span>
        </h2>
        <div class="flex items-center gap-2">
          <button
            type="button"
            aria-label="向左滚动"
            class="hidden h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface text-ink-2 transition hover:border-line-strong hover:text-ink sm:flex"
            @click="scrollRail(recommendRail, -1)"
          >
            <ChevronLeft class="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="向右滚动"
            class="hidden h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface text-ink-2 transition hover:border-line-strong hover:text-ink sm:flex"
            @click="scrollRail(recommendRail, 1)"
          >
            <ChevronRight class="h-4 w-4" />
          </button>
          <RouterLink
            to="/recommend"
            class="flex items-center gap-1 rounded-lg border border-line bg-surface px-3 py-1.5 text-caption text-ink-2 transition hover:border-accent/50 hover:text-accent"
          >
            全部
            <ChevronRight class="h-3.5 w-3.5" />
          </RouterLink>
        </div>
      </div>

      <div
        ref="recommendRail"
        class="flex snap-x snap-mandatory gap-3.5 overflow-x-auto pb-2 no-scrollbar"
      >
        <div
          v-for="(item, index) in data.recommend.slice(0, 12)"
          :key="item.path_word"
          class="w-[148px] shrink-0 snap-start sm:w-[172px] lg:w-[188px]"
        >
          <MangaCard
            :comic="{ path_word: item.path_word, name: item.name, cover: item.cover }"
            mode="card"
            :eager="index < 6"
          />
        </div>
      </div>
    </section>

    <!-- ============ Dual-Column Latest Updates Feed ============ -->
    <section v-if="data.hot.length > 0" class="space-y-3.5">
      <div class="flex items-center justify-between gap-3">
        <h2 class="flex items-center gap-2 text-title font-bold tracking-tight text-ink">
          <Flame class="h-4.5 w-4.5 text-hot" />
          <span>热门更新</span>
        </h2>
        <RouterLink
          to="/comics?ordering=-datetime_updated"
          class="flex items-center gap-1 rounded-lg border border-line bg-surface px-3 py-1.5 text-caption text-ink-2 transition hover:border-accent/50 hover:text-accent"
        >
          更多更新
          <ChevronRight class="h-3.5 w-3.5" />
        </RouterLink>
      </div>

      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <RouterLink
          v-for="item in data.hot.slice(0, 12)"
          :key="item.path_word"
          :to="`/comic/${item.path_word}`"
          :target="targetAttr"
          :rel="relAttr"
          class="group flex items-center gap-3 rounded-xl border border-line bg-surface p-2.5 transition-colors hover:border-accent/55 hover:bg-elevated/60"
        >
          <SmartImage
            :src="item.cover"
            :alt="item.name"
            wrapper-class="aspect-[3/4] w-16 shrink-0 rounded-lg"
            img-class="transition-transform duration-500 group-hover:scale-[1.04]"
          />
          <div class="min-w-0 flex-1">
            <h3
              class="line-clamp-2 text-small font-semibold leading-snug text-ink transition-colors group-hover:text-accent"
            >
              {{ item.name }}
            </h3>
            <span class="mt-2 inline-flex items-center gap-1 rounded bg-elevated px-1.5 py-0.5 text-micro text-ink-3">
              正在热更
            </span>
          </div>
          <ChevronRight class="h-4 w-4 shrink-0 text-ink-3 opacity-60 transition group-hover:translate-x-0.5 group-hover:text-accent group-hover:opacity-100" />
        </RouterLink>
      </div>
    </section>

    <!-- ============ Topic Spotlight Banner ============ -->
    <section
      v-if="data.topic"
      class="panel overflow-hidden p-5 sm:p-6"
    >
      <div class="flex flex-col items-center gap-5 md:flex-row md:justify-between">
        <div class="flex w-full min-w-0 flex-col items-center gap-4 sm:flex-row sm:gap-5">
          <RouterLink
            v-if="data.topic.cover"
            :to="data.topic.url || '/topic'"
            class="group w-full shrink-0 overflow-hidden rounded-xl border border-line sm:w-64 md:w-72"
          >
            <SmartImage
              :src="data.topic.cover"
              :alt="data.topic.title"
              wrapper-class="aspect-[570/145]"
              img-class="transition-transform duration-500 group-hover:scale-[1.03]"
            />
          </RouterLink>

          <div class="min-w-0 flex-1 space-y-1.5 text-center sm:text-left">
            <h3 class="truncate text-lead font-bold tracking-tight text-ink">
              {{ data.topic.title }}
            </h3>
            <div class="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
              <span class="rounded bg-accent-soft px-2 py-0.5 text-micro font-semibold text-accent">
                {{ data.topic.period || '本季特辑' }}
              </span>
              <span v-if="data.topic.date" class="text-micro tabular-nums text-ink-3">
                {{ data.topic.date }}
              </span>
            </div>
            <p class="hidden max-w-lg text-caption leading-relaxed text-ink-3 md:block">
              编辑部策展特辑，汇集高口碑连载与经典必看佳作。
            </p>
          </div>
        </div>

        <div class="flex shrink-0 items-center gap-3">
          <RouterLink
            to="/topic"
            class="hidden text-caption text-ink-3 transition hover:text-ink lg:block"
          >
            全部专题
          </RouterLink>
          <RouterLink
            :to="data.topic.url || '/topic'"
            class="flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-caption font-semibold text-on-accent transition hover:bg-accent-hi"
          >
            <Layers class="h-3.5 w-3.5" />
            进入专栏
          </RouterLink>
        </div>
      </div>
    </section>

    <!-- ============ Horizontal Shelf: Newest ============ -->
    <section v-if="data.newest.length > 0" class="space-y-3.5">
      <div class="flex items-center justify-between gap-3">
        <h2 class="flex items-center gap-2 text-title font-bold tracking-tight text-ink">
          <Sparkles class="h-4.5 w-4.5 text-complete" />
          <span>全新上架</span>
        </h2>
        <div class="flex items-center gap-2">
          <button
            type="button"
            aria-label="向左滚动"
            class="hidden h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface text-ink-2 transition hover:border-line-strong hover:text-ink sm:flex"
            @click="scrollRail(newestRail, -1)"
          >
            <ChevronLeft class="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="向右滚动"
            class="hidden h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface text-ink-2 transition hover:border-line-strong hover:text-ink sm:flex"
            @click="scrollRail(newestRail, 1)"
          >
            <ChevronRight class="h-4 w-4" />
          </button>
          <RouterLink
            to="/newest"
            class="flex items-center gap-1 rounded-lg border border-line bg-surface px-3 py-1.5 text-caption text-ink-2 transition hover:border-accent/50 hover:text-accent"
          >
            全部
            <ChevronRight class="h-3.5 w-3.5" />
          </RouterLink>
        </div>
      </div>

      <div
        ref="newestRail"
        class="flex snap-x snap-mandatory gap-3.5 overflow-x-auto pb-2 no-scrollbar"
      >
        <div
          v-for="item in data.newest.slice(0, 12)"
          :key="item.path_word"
          class="w-[148px] shrink-0 snap-start sm:w-[172px] lg:w-[188px]"
        >
          <MangaCard
            :comic="{ path_word: item.path_word, name: item.name, cover: item.cover }"
            mode="card"
          />
        </div>
      </div>
    </section>

    <!-- ============ Unified Rankings & Quick Trend ============ -->
    <section v-if="data.rankings" class="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <!-- Unified Multi-Dimensional Rank Board -->
      <div class="panel p-5 lg:col-span-8">
        <div
          class="mb-4 flex flex-col gap-3 border-b border-line pb-3.5 sm:flex-row sm:items-center sm:justify-between"
        >
          <div class="flex items-center gap-2">
            <Trophy class="h-4.5 w-4.5 text-hot" />
            <h2 class="text-lead font-bold text-ink">人气排行榜</h2>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <div class="flex rounded-lg border border-line bg-elevated p-0.5">
              <button
                v-for="p in periods"
                :key="p.id"
                type="button"
                :class="
                  cn(
                    'rounded-md px-2.5 py-1 text-caption font-medium transition',
                    rankPeriod === p.id ? 'bg-accent text-on-accent' : 'text-ink-3 hover:text-ink'
                  )
                "
                @click="rankPeriod = p.id"
              >
                {{ p.label }}
              </button>
            </div>

            <div class="flex rounded-lg border border-line bg-elevated p-0.5">
              <button
                type="button"
                :class="
                  cn(
                    'rounded-md px-2.5 py-1 text-caption font-medium transition',
                    rankGender === 'man' ? 'bg-surface text-accent' : 'text-ink-3 hover:text-ink'
                  )
                "
                @click="rankGender = 'man'"
              >
                男频
              </button>
              <button
                type="button"
                :class="
                  cn(
                    'rounded-md px-2.5 py-1 text-caption font-medium transition',
                    rankGender === 'woman'
                      ? 'bg-surface text-accent'
                      : 'text-ink-3 hover:text-ink'
                  )
                "
                @click="rankGender = 'woman'"
              >
                女频
              </button>
            </div>
          </div>
        </div>

        <div
          v-if="rankCombinedList.length === 0"
          class="py-12 text-center text-caption text-ink-3"
        >
          暂无排行数据
        </div>

        <div v-else class="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <RouterLink
            v-for="item in rankCombinedList"
            :key="item.path_word"
            :to="`/comic/${item.path_word}`"
            :target="targetAttr"
            :rel="relAttr"
            :class="
              cn(
                'group flex items-center gap-3 rounded-xl border p-2.5 transition-colors hover:border-accent/55 hover:bg-elevated/60',
                item.rank === 1 ? 'border-accent/40 bg-accent-soft/40 sm:col-span-2' : 'border-line bg-elevated/30'
              )
            "
          >
            <span
              :class="
                cn(
                  'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-caption font-bold tabular-nums',
                  item.rank === 1
                    ? 'bg-accent text-on-accent'
                    : item.rank <= 3
                      ? 'bg-hot/20 text-hot'
                      : 'bg-elevated text-ink-3'
                )
              "
            >
              {{ String(item.rank).padStart(2, '0') }}
            </span>

            <SmartImage
              v-if="item.cover"
              :src="item.cover"
              :alt="item.name"
              wrapper-class="aspect-[3/4] w-12 shrink-0 rounded-lg"
            />

            <div class="min-w-0 flex-1">
              <p class="truncate text-small font-semibold text-ink transition-colors group-hover:text-accent">
                {{ item.name }}
              </p>
              <p class="mt-0.5 truncate text-caption text-ink-3">{{ item.author }}</p>
            </div>
          </RouterLink>
        </div>

        <div class="mt-4 flex justify-end">
          <RouterLink
            to="/rank"
            class="flex items-center gap-1 text-caption font-medium text-accent transition hover:text-accent-hi"
          >
            查看完整 Top 榜
            <ChevronRight class="h-3.5 w-3.5" />
          </RouterLink>
        </div>
      </div>

      <!-- Today's Quick Trend Sidebar -->
      <div class="panel flex flex-col p-5 lg:col-span-4">
        <div class="mb-3.5 flex items-center justify-between border-b border-line pb-3">
          <h2 class="flex items-center gap-2 text-body font-bold text-ink">
            <Flame class="h-4 w-4 text-hot" />
            今日飙升榜
          </h2>
          <RouterLink to="/rank" class="text-caption text-ink-3 transition hover:text-accent">
            完整榜单
          </RouterLink>
        </div>

        <div class="flex-1 space-y-1">
          <RouterLink
            v-for="item in data.quickRank.slice(0, 10)"
            :key="item.path_word"
            :to="`/comic/${item.path_word}`"
            :target="targetAttr"
            :rel="relAttr"
            class="group flex items-center gap-2.5 rounded-lg px-2 py-2 transition hover:bg-elevated"
          >
            <span
              :class="
                cn(
                  'flex h-5 w-6 shrink-0 items-center justify-center rounded text-micro font-bold tabular-nums',
                  item.rank <= 3 ? 'bg-accent-soft text-accent' : 'text-ink-3'
                )
              "
            >
              {{ String(item.rank).padStart(2, '0') }}
            </span>
            <span class="min-w-0 flex-1 truncate text-caption text-ink-2 transition group-hover:text-accent">
              {{ item.name }}
            </span>
            <RankTrendBadge :trend="item.trend" />
          </RouterLink>
        </div>
      </div>
    </section>
  </div>
</template>
