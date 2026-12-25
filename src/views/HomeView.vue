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
  Layers,
  Play,
  Pause,
  Clock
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
import UiButton from '@/components/ui/UiButton.vue';
import SegmentedControl from '@/components/ui/SegmentedControl.vue';
import RankTrendBadge from '@/components/ui/RankTrendBadge.vue';
import { cn, formatRelativeTime } from '@/lib/utils';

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

const recentEntries = computed(() => historyStore.recentList.slice(0, 4));
const targetAttr = computed(() => (ui.openInNewTab ? '_blank' : undefined));
const relAttr = computed(() => (ui.openInNewTab ? 'noopener noreferrer' : undefined));

const banners = computed(() => data.value?.banners ?? []);
const currentBanner = computed(() => banners.value[slide.value] ?? banners.value[0] ?? null);
const currentBannerProgress = computed(() =>
  currentBanner.value ? historyStore.getProgress(currentBanner.value.path_word) : undefined
);

const activeRankGroup = computed(() => {
  return data.value?.rankings?.[rankPeriod.value]?.[rankGender.value] ?? null;
});

const activeTopOne = computed(() => {
  const group = activeRankGroup.value;
  return group?.top1 ?? null;
});

const activeRestRank = computed(() => {
  return (activeRankGroup.value?.rest ?? []).slice(0, 9);
});

const periodOptions = [
  { label: '日榜', value: 'day' },
  { label: '周榜', value: 'week' },
  { label: '月榜', value: 'month' },
  { label: '总榜', value: 'total' }
];

const genderOptions = [
  { label: '男频', value: 'man' },
  { label: '女频', value: 'woman' }
];

function setRankPeriod(value: string) {
  if (value === 'day' || value === 'week' || value === 'month' || value === 'total') {
    rankPeriod.value = value;
  }
}

function setRankGender(value: string) {
  rankGender.value = value === 'woman' ? 'woman' : 'man';
}

function entryPercent(entry: { pageIndex: number; totalPages: number }): number {
  return Math.min(100, Math.round(((entry.pageIndex + 1) / Math.max(1, entry.totalPages)) * 100));
}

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
    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (count > 1 && !isPaused && !reduceMotion) {
      autoTimer = setInterval(() => {
        slide.value = (slide.value + 1) % count;
      }, 6500);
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
</script>

<template>
  <!-- Loading skeleton -->
  <div
    v-if="loading"
    class="mx-auto max-w-[1200px] space-y-10 px-4 pt-24 sm:px-6 sm:pt-28 lg:px-8"
  >
    <UiSkeleton class-name="h-[420px] w-full rounded-[28px] sm:h-[460px]" />
    <div class="grid grid-cols-2 gap-4 sm:grid-cols-4">
      <UiSkeleton v-for="i in 4" :key="i" class-name="h-28 w-full rounded-3xl" />
    </div>
  </div>

  <!-- Error -->
  <div v-else-if="error || !data" class="mx-auto max-w-2xl px-4 pt-32 pb-16">
    <UiEmptyState
      title="首页数据加载失败"
      :description="error || '请检查网络或稍后重试'"
    >
      <template #icon><Compass class="h-6 w-6" /></template>
      <template #action>
        <UiButton variant="primary" @click="retry">重新加载</UiButton>
      </template>
    </UiEmptyState>
  </div>

  <!-- Main Content -->
  <div v-else>
    <!-- Immersive editorial hero -->
    <section
      v-if="currentBanner"
      class="relative overflow-hidden pb-10 pt-24 sm:pt-28 lg:pb-12"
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
      <img
        :key="currentBanner.cover"
        :src="currentBanner.cover"
        alt=""
        referrerpolicy="no-referrer"
        aria-hidden="true"
        class="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-45 blur-3xl"
      />
      <div
        class="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/80 via-black/60 to-canvas"
      />
      <div
        class="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/80 via-transparent to-transparent"
      />

      <div class="relative mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        <div class="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
          <div class="space-y-5 lg:col-span-5">
            <div class="flex flex-wrap items-center gap-2.5">
              <span
                class="rounded-full bg-signal px-3 py-1 text-[10px] font-extrabold tracking-[0.16em] text-on-signal uppercase"
              >
                Featured
              </span>
              <span class="text-xs font-semibold tabular-nums text-white/75">
                {{ String(slide + 1).padStart(2, '0') }} / {{ String(banners.length).padStart(2, '0') }}
              </span>
              <span
                v-if="currentBannerProgress"
                class="rounded-full bg-white/12 px-2.5 py-0.5 text-[11px] text-signal backdrop-blur-sm"
              >
                读过此书
              </span>
            </div>

            <h1
              class="line-clamp-2 text-3xl font-extrabold leading-[1.12] tracking-tight text-white sm:text-4xl xl:text-5xl"
            >
              {{ currentBanner.title }}
            </h1>

            <p v-if="currentBannerProgress" class="line-clamp-1 text-sm text-signal">
              上次看到：{{ currentBannerProgress.chapterName }}
            </p>
            <p v-else class="max-w-lg text-sm leading-relaxed text-white/70">
              精选高人气漫画作品，支持书架同步、多端进度追踪与多种沉浸阅读模式。
            </p>

            <div class="flex flex-wrap items-center gap-3 pt-1">
              <RouterLink
                v-if="currentBannerProgress"
                :to="`/comic/${currentBanner.path_word}/chapter/${currentBannerProgress.chapterId}`"
                class="inline-flex h-11 items-center gap-2 rounded-full bg-signal px-6 text-sm font-bold text-on-signal shadow-glow-sm transition hover:brightness-105 active:scale-[0.98]"
              >
                <Play class="h-4 w-4 fill-current" />
                继续阅读
              </RouterLink>
              <RouterLink
                v-else
                :to="`/comic/${currentBanner.path_word}`"
                :target="targetAttr"
                :rel="relAttr"
                class="inline-flex h-11 items-center gap-2 rounded-full bg-signal px-6 text-sm font-bold text-on-signal shadow-glow-sm transition hover:brightness-105 active:scale-[0.98]"
              >
                <Play class="h-4 w-4 fill-current" />
                查看作品
              </RouterLink>

              <RouterLink
                :to="
                  currentBannerProgress
                    ? `/comic/${currentBanner.path_word}`
                    : '/comics'
                "
                :target="currentBannerProgress ? targetAttr : undefined"
                :rel="currentBannerProgress ? relAttr : undefined"
                class="inline-flex h-11 items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-5 text-sm font-medium text-white backdrop-blur-xl transition hover:bg-white/18"
              >
                {{ currentBannerProgress ? '作品详情' : '发现更多' }}
                <ArrowRight class="h-3.5 w-3.5" />
              </RouterLink>
            </div>
          </div>

          <div class="lg:col-span-7">
            <RouterLink
              :to="`/comic/${currentBanner.path_word}`"
              :target="targetAttr"
              :rel="relAttr"
              class="group relative block overflow-hidden rounded-[24px] ring-1 ring-white/15 shadow-panel transition-shadow duration-500 hover:ring-signal/40"
            >
              <SmartImage
                :src="currentBanner.cover"
                :alt="currentBanner.title"
                eager
                wrapper-class="aspect-[16/10] sm:aspect-[2/1]"
                img-class="group-hover:scale-[1.03] duration-700"
              />
              <div
                class="pointer-events-none absolute inset-0 rounded-[24px] ring-1 ring-inset ring-white/10"
              />
            </RouterLink>
          </div>
        </div>

        <!-- Carousel progress & thumbnail selector -->
        <div class="mt-7 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div class="flex items-center gap-3">
            <button
              type="button"
              aria-label="上一张"
              class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white backdrop-blur-xl transition hover:bg-white/20"
              @click="prevSlide"
            >
              <ChevronLeft class="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="下一张"
              class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white backdrop-blur-xl transition hover:bg-white/20"
              @click="nextSlide"
            >
              <ChevronRight class="h-4 w-4" />
            </button>

            <div v-if="banners.length > 1" class="flex w-32 items-center gap-1 sm:w-44">
              <button
                v-for="(b, idx) in banners.slice(0, 8)"
                :key="b.path_word + idx"
                type="button"
                :aria-label="`切换到第 ${idx + 1} 张`"
                class="group flex h-4 flex-1 items-center"
                @click="slide = idx"
              >
                <span
                  :class="
                    cn(
                      'h-1 w-full rounded-full transition-all duration-300',
                      idx === slide ? 'bg-signal' : 'bg-white/25 group-hover:bg-white/50'
                    )
                  "
                />
              </button>
            </div>

            <button
              v-if="banners.length > 1"
              type="button"
              :aria-label="paused ? '播放轮播' : '暂停轮播'"
              class="flex h-8 w-8 items-center justify-center rounded-full text-white/70 transition hover:bg-white/10 hover:text-white"
              @click="paused = !paused"
            >
              <Play v-if="paused" class="h-3.5 w-3.5" />
              <Pause v-else class="h-3.5 w-3.5" />
            </button>
          </div>

          <div class="flex gap-2.5 overflow-x-auto pb-1 no-scrollbar">
            <button
              v-for="(b, idx) in banners.slice(0, 6)"
              :key="`thumb-${b.path_word}`"
              type="button"
              :aria-label="`预览 ${b.title}`"
              :class="
                cn(
                  'group relative w-28 shrink-0 overflow-hidden rounded-xl text-left ring-2 transition-all duration-200 sm:w-32',
                  idx === slide
                    ? 'ring-signal opacity-100'
                    : 'ring-transparent opacity-55 hover:opacity-90'
                )
              "
              @click="slide = idx"
            >
              <SmartImage :src="b.cover" :alt="b.title" wrapper-class="aspect-[2/1] w-full" />
              <div
                class="pointer-events-none absolute inset-0 flex items-end bg-gradient-to-t from-black/80 via-black/25 to-transparent p-1.5"
              >
                <span class="line-clamp-1 text-[10px] font-medium text-white">{{ b.title }}</span>
              </div>
            </button>
          </div>
        </div>
      </div>
    </section>

    <div class="mx-auto max-w-[1200px] space-y-14 px-4 pb-10 sm:space-y-16 sm:px-6 lg:px-8 lg:pb-14">
      <!-- Continue reading bento -->
      <section v-if="recentEntries.length > 0" aria-label="继续阅读" class="space-y-4">
        <div class="flex items-end justify-between gap-3">
          <div>
            <p class="text-[10px] font-semibold tracking-[0.18em] text-accent uppercase">
              Continue reading
            </p>
            <h2 class="mt-1 flex items-center gap-2 text-xl font-bold tracking-tight text-ink sm:text-2xl">
              <BookOpen class="h-5 w-5 text-accent" />
              继续阅读
            </h2>
          </div>
          <RouterLink
            to="/history"
            class="group flex items-center gap-1 text-xs font-medium text-ink-3 transition hover:text-accent"
          >
            全部历史
            <ArrowRight class="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </RouterLink>
        </div>

        <div class="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
          <RouterLink
            :to="`/comic/${recentEntries[0].path_word}/chapter/${recentEntries[0].chapterId}`"
            :target="targetAttr"
            :rel="relAttr"
            class="glass-panel group relative flex flex-col justify-between gap-4 overflow-hidden p-5 transition hover:border-accent/40 lg:col-span-5 lg:row-span-3"
          >
            <div
              class="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-accent/15 blur-3xl transition group-hover:bg-accent/25"
            />
            <div class="relative flex items-center gap-4">
              <SmartImage
                :src="recentEntries[0].cover"
                :alt="recentEntries[0].comicName"
                wrapper-class="aspect-[3/4] w-20 shrink-0 rounded-2xl sm:w-24"
              />
              <div class="min-w-0 flex-1">
                <span
                  class="inline-flex rounded-full bg-accent-soft px-2.5 py-0.5 text-[10px] font-semibold text-accent"
                >
                  最近阅读
                </span>
                <h3 class="mt-2 line-clamp-2 text-lg font-bold leading-snug text-ink transition group-hover:text-accent">
                  {{ recentEntries[0].comicName }}
                </h3>
                <p class="mt-1 line-clamp-1 text-xs text-ink-2">{{ recentEntries[0].chapterName }}</p>
              </div>
            </div>

            <div class="relative space-y-2.5">
              <div class="flex items-center justify-between text-xs text-ink-3">
                <span class="flex items-center gap-1">
                  <Clock class="h-3 w-3" />
                  {{ formatRelativeTime(recentEntries[0].updatedAt) }}
                </span>
                <span class="font-semibold tabular-nums text-accent">
                  {{ entryPercent(recentEntries[0]) }}%
                </span>
              </div>
              <div class="h-1.5 overflow-hidden rounded-full bg-elevated">
                <div
                  class="h-full rounded-full bg-gradient-to-r from-accent to-signal transition-[width] duration-300"
                  :style="{ width: `${entryPercent(recentEntries[0])}%` }"
                />
              </div>
              <div
                class="flex items-center justify-between rounded-full bg-accent px-4 py-2 text-xs font-semibold text-on-accent"
              >
                <span>立即续读</span>
                <Play class="h-3.5 w-3.5 fill-current" />
              </div>
            </div>
          </RouterLink>

          <RouterLink
            v-for="entry in recentEntries.slice(1)"
            :key="entry.path_word"
            :to="`/comic/${entry.path_word}/chapter/${entry.chapterId}`"
            :target="targetAttr"
            :rel="relAttr"
            class="glass-panel group flex items-center gap-3.5 p-3.5 transition hover:border-accent/35 lg:col-span-7"
          >
            <SmartImage
              :src="entry.cover"
              :alt="entry.comicName"
              wrapper-class="aspect-[3/4] w-12 shrink-0 rounded-xl"
            />
            <div class="min-w-0 flex-1">
              <p class="truncate text-sm font-semibold text-ink transition group-hover:text-accent">
                {{ entry.comicName }}
              </p>
              <p class="mt-0.5 truncate text-xs text-ink-3">{{ entry.chapterName }}</p>
              <div class="mt-2 h-1 overflow-hidden rounded-full bg-elevated">
                <div
                  class="h-full rounded-full bg-accent"
                  :style="{ width: `${entryPercent(entry)}%` }"
                />
              </div>
            </div>
            <span
              class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-elevated text-accent transition group-hover:bg-accent group-hover:text-on-accent"
            >
              <Play class="h-3.5 w-3.5 fill-current" />
            </span>
          </RouterLink>
        </div>
      </section>

      <!-- Asymmetric bento: Hot updates + Rising rank -->
      <div v-if="data.hot.length > 0 || data.quickRank.length > 0" class="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
        <section v-if="data.hot.length > 0" class="min-w-0 space-y-5 lg:col-span-8">
          <div class="flex items-end justify-between gap-3">
            <div>
              <p class="text-[10px] font-semibold tracking-[0.18em] text-hot uppercase">Hot updates</p>
              <h2 class="mt-1 flex items-center gap-2.5 text-xl font-bold tracking-tight text-ink sm:text-2xl">
                <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-hot/14 text-hot">
                  <Flame class="h-4.5 w-4.5" />
                </span>
                热门更新
              </h2>
            </div>
            <RouterLink
              to="/comics?ordering=-datetime_updated"
              class="group flex items-center gap-1 text-xs font-medium text-ink-3 transition hover:text-accent"
            >
              更多更新
              <ArrowRight class="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </RouterLink>
          </div>

          <div class="grid grid-cols-2 gap-3 sm:grid-cols-5 sm:gap-3.5 xl:gap-4">
            <MangaCard
              v-for="(item, index) in data.hot.slice(0, 10)"
              :key="item.path_word"
              :comic="item"
              mode="card"
              :eager="index < 5"
            />
          </div>
        </section>

        <section v-if="data.quickRank.length > 0" class="glass-panel min-w-0 p-5 lg:col-span-4">
          <div class="mb-4 flex items-center justify-between">
            <div class="flex items-center gap-2.5">
              <span class="flex h-8 w-8 items-center justify-center rounded-xl bg-signal-soft text-signal-text">
                <Flame class="h-4 w-4" />
              </span>
              <div>
                <h2 class="text-base font-bold text-ink">今日飙升</h2>
                <p class="text-[10px] font-semibold tracking-widest text-ink-3 uppercase">Trending now</p>
              </div>
            </div>
            <RouterLink to="/rank" class="text-xs font-medium text-accent transition hover:text-accent-hi">
              完整榜单
            </RouterLink>
          </div>

          <div class="space-y-0.5">
            <RouterLink
              v-for="item in data.quickRank.slice(0, 10)"
              :key="item.path_word"
              :to="`/comic/${item.path_word}`"
              :target="targetAttr"
              :rel="relAttr"
              class="group flex items-center gap-3 rounded-xl px-2.5 py-2 transition hover:bg-elevated"
            >
              <span
                :class="
                  cn(
                    'w-6 shrink-0 text-center text-base font-extrabold tabular-nums',
                    item.rank <= 3 ? 'text-accent' : 'text-ink-3'
                  )
                "
              >
                {{ String(item.rank).padStart(2, '0') }}
              </span>
              <span class="min-w-0 flex-1 truncate text-[13px] font-medium text-ink-2 transition group-hover:text-accent">
                {{ item.name }}
              </span>
              <RankTrendBadge :trend="item.trend" />
            </RouterLink>
          </div>

          <RouterLink
            to="/rank"
            class="mt-4 flex items-center justify-center gap-1 rounded-full bg-elevated py-2.5 text-xs font-semibold text-accent transition hover:bg-accent-soft"
          >
            查看更多榜单
            <ChevronRight class="h-3.5 w-3.5" />
          </RouterLink>
        </section>
      </div>

      <!-- Recommend horizontal rail -->
      <section v-if="data.recommend.length > 0" class="space-y-5">
        <div class="flex items-end justify-between gap-3">
          <div>
            <p class="text-[10px] font-semibold tracking-[0.18em] text-accent uppercase">Editor's pick</p>
            <h2 class="mt-1 flex items-center gap-2.5 text-xl font-bold tracking-tight text-ink sm:text-2xl">
              <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-accent-soft text-accent">
                <ThumbsUp class="h-4.5 w-4.5" />
              </span>
              编辑推荐
            </h2>
          </div>
          <div class="flex items-center gap-2">
            <button
              type="button"
              aria-label="向左滚动"
              class="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface text-ink-2 transition hover:border-accent/40 hover:text-accent"
              @click="scrollRail(recommendRail, -1)"
            >
              <ChevronLeft class="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="向右滚动"
              class="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface text-ink-2 transition hover:border-accent/40 hover:text-accent"
              @click="scrollRail(recommendRail, 1)"
            >
              <ChevronRight class="h-4 w-4" />
            </button>
            <RouterLink
              to="/recommend"
              class="ml-1 flex items-center gap-0.5 rounded-full bg-elevated px-3.5 py-2 text-xs font-medium text-ink-2 transition hover:text-accent"
            >
              全部
              <ChevronRight class="h-3.5 w-3.5" />
            </RouterLink>
          </div>
        </div>

        <div
          ref="recommendRail"
          class="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-3 no-scrollbar"
        >
          <div
            v-for="(item, index) in data.recommend.slice(0, 12)"
            :key="item.path_word"
            class="w-[132px] shrink-0 snap-start sm:w-[136px] xl:w-[140px]"
          >
            <MangaCard :comic="item" mode="card" :eager="index < 6" />
          </div>
        </div>
      </section>

      <!-- Topic cinematic spotlight -->
      <section v-if="data.topic" class="space-y-4">
        <div class="flex items-end justify-between gap-3">
          <div>
            <p class="text-[10px] font-semibold tracking-[0.18em] text-signal-text uppercase">Topic spotlight</p>
            <h2 class="mt-1 flex items-center gap-2.5 text-xl font-bold tracking-tight text-ink sm:text-2xl">
              <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-signal-soft text-signal-text">
                <Layers class="h-4.5 w-4.5" />
              </span>
              本期专题
            </h2>
          </div>
          <RouterLink to="/topic" class="text-xs font-medium text-ink-3 transition hover:text-accent">
            全部专题
          </RouterLink>
        </div>

        <RouterLink
          :to="data.topic.url || '/topic'"
          class="group relative block overflow-hidden rounded-[28px] ring-1 ring-line"
        >
          <SmartImage
            :src="data.topic.cover"
            :alt="data.topic.title"
            wrapper-class="aspect-[4/3] sm:aspect-[3/1]"
            img-class="group-hover:scale-[1.03] duration-700"
          />
          <div
            class="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/80 via-black/60 to-black/10"
          />
          <div class="absolute inset-0 flex flex-col justify-end p-5 sm:justify-center sm:p-8 lg:p-10">
            <div class="flex flex-wrap items-center gap-2">
              <span class="rounded-full bg-signal px-2.5 py-1 text-[10px] font-bold text-on-signal">
                {{ data.topic.period || '精选特辑' }}
              </span>
              <span v-if="data.topic.date" class="text-xs tabular-nums text-white/70">
                {{ data.topic.date }}
              </span>
            </div>
            <h3 class="mt-3 max-w-xl text-xl font-extrabold leading-tight text-white sm:text-3xl">
              {{ data.topic.title }}
            </h3>
            <span
              class="mt-4 inline-flex w-fit items-center gap-1.5 rounded-full bg-white/15 px-4 py-2 text-xs font-semibold text-white backdrop-blur-xl transition group-hover:bg-signal group-hover:text-on-signal"
            >
              进入专栏
              <ArrowRight class="h-3.5 w-3.5" />
            </span>
          </div>
        </RouterLink>
      </section>

      <!-- Multi-period rankings -->
      <section v-if="data.rankings" class="space-y-5">
        <div class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p class="text-[10px] font-semibold tracking-[0.18em] text-accent uppercase">Top ranking</p>
            <h2 class="mt-1 flex items-center gap-2.5 text-xl font-bold tracking-tight text-ink sm:text-2xl">
              <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-accent-soft text-accent">
                <Trophy class="h-4.5 w-4.5" />
              </span>
              人气排行榜
            </h2>
          </div>
          <RouterLink
            to="/rank"
            class="flex w-fit items-center gap-1 text-xs font-medium text-ink-3 transition hover:text-accent"
          >
            完整榜单
            <ArrowRight class="h-3.5 w-3.5" />
          </RouterLink>
        </div>

        <div class="flex flex-wrap items-center gap-2.5">
          <SegmentedControl
            :model-value="rankPeriod"
            :options="periodOptions"
            size="sm"
            aria-label="榜单周期"
            @update:model-value="setRankPeriod"
          />
          <SegmentedControl
            :model-value="rankGender"
            :options="genderOptions"
            size="sm"
            aria-label="榜单频道"
            @update:model-value="setRankGender"
          />
        </div>

        <div v-if="!activeTopOne && activeRestRank.length === 0" class="glass-panel py-12 text-center text-sm text-ink-3">
          暂无排行数据
        </div>

        <div v-else class="glass-panel p-4 sm:p-5">
          <div class="grid items-start gap-3.5">
            <RouterLink
              v-if="activeTopOne"
              :to="`/comic/${activeTopOne.path_word}`"
              :target="targetAttr"
              :rel="relAttr"
              class="group relative flex items-center gap-4 overflow-hidden rounded-2xl border border-accent/25 bg-gradient-to-r from-accent/12 via-elevated to-elevated p-3.5 transition hover:border-accent/45 sm:gap-5 sm:p-4"
            >
              <div class="relative w-20 shrink-0 overflow-hidden rounded-xl ring-1 ring-accent/30 sm:w-24">
                <SmartImage
                  :src="activeTopOne.cover || ''"
                  :alt="activeTopOne.name"
                  eager
                  wrapper-class="aspect-[3/4] w-full"
                  img-class="group-hover:scale-[1.04] duration-500"
                />
              </div>
              <div class="min-w-0 flex-1">
                <span class="inline-flex items-center rounded-full bg-signal px-2.5 py-0.5 text-[10px] font-extrabold text-on-signal">
                  TOP 1
                </span>
                <p class="mt-2 line-clamp-1 text-base font-bold text-ink transition group-hover:text-accent sm:text-lg">
                  {{ activeTopOne.name }}
                </p>
                <p v-if="activeTopOne.author" class="mt-1 line-clamp-1 text-xs text-ink-3">{{ activeTopOne.author }}</p>
              </div>
              <div class="flex shrink-0 items-center gap-3">
                <span class="hidden text-4xl font-black leading-none tabular-nums text-accent/20 sm:block">01</span>
                <span class="flex h-9 w-9 items-center justify-center rounded-full bg-accent-soft text-accent transition group-hover:bg-accent group-hover:text-on-accent">
                  <ArrowRight class="h-4 w-4" />
                </span>
              </div>
            </RouterLink>

            <div
              class="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3"
            >
              <RouterLink
                v-for="item in activeRestRank"
                :key="item.path_word"
                :to="`/comic/${item.path_word}`"
                :target="targetAttr"
                :rel="relAttr"
                class="group flex items-center gap-3 rounded-2xl border border-line bg-elevated px-3 py-2.5 transition hover:border-accent/40 hover:bg-hover"
              >
                <SmartImage
                  v-if="item.cover"
                  :src="item.cover"
                  :alt="item.name"
                  wrapper-class="aspect-[3/4] w-11 shrink-0 rounded-xl"
                />
                <span
                  v-else
                  :class="
                    cn(
                      'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-base font-black tabular-nums',
                      item.rank === 2
                        ? 'bg-accent text-on-accent'
                        : item.rank === 3
                          ? 'bg-accent-soft text-accent'
                          : 'bg-surface text-ink-2 group-hover:text-accent'
                    )
                  "
                >
                  {{ String(item.rank).padStart(2, '0') }}
                </span>
                <div class="min-w-0 flex-1">
                  <p class="line-clamp-2 text-[13px] leading-snug font-semibold text-ink transition group-hover:text-accent">
                    {{ item.name }}
                  </p>
                  <p v-if="item.author" class="mt-1 truncate text-[11px] text-ink-3">{{ item.author }}</p>
                </div>
                <ArrowRight
                  class="h-3.5 w-3.5 shrink-0 text-ink-3 opacity-0 transition group-hover:translate-x-0.5 group-hover:text-accent group-hover:opacity-100"
                />
              </RouterLink>
            </div>
          </div>
        </div>
      </section>

      <!-- Newest horizontal rail -->
      <section v-if="data.newest.length > 0" class="space-y-5">
        <div class="flex items-end justify-between gap-3">
          <div>
            <p class="text-[10px] font-semibold tracking-[0.18em] text-signal-text uppercase">Fresh arrivals</p>
            <h2 class="mt-1 flex items-center gap-2.5 text-xl font-bold tracking-tight text-ink sm:text-2xl">
              <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-signal-soft text-signal-text">
                <Sparkles class="h-4.5 w-4.5" />
              </span>
              全新上架
            </h2>
          </div>
          <div class="flex items-center gap-2">
            <button
              type="button"
              aria-label="向左滚动"
              class="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface text-ink-2 transition hover:border-accent/40 hover:text-accent"
              @click="scrollRail(newestRail, -1)"
            >
              <ChevronLeft class="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="向右滚动"
              class="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface text-ink-2 transition hover:border-accent/40 hover:text-accent"
              @click="scrollRail(newestRail, 1)"
            >
              <ChevronRight class="h-4 w-4" />
            </button>
            <RouterLink
              to="/newest"
              class="ml-1 flex items-center gap-0.5 rounded-full bg-elevated px-3.5 py-2 text-xs font-medium text-ink-2 transition hover:text-accent"
            >
              全部
              <ChevronRight class="h-3.5 w-3.5" />
            </RouterLink>
          </div>
        </div>

        <div
          ref="newestRail"
          class="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-3 no-scrollbar"
        >
          <div
            v-for="item in data.newest.slice(0, 12)"
            :key="item.path_word"
            class="w-[132px] shrink-0 snap-start sm:w-[136px] xl:w-[140px]"
          >
            <MangaCard :comic="item" mode="card" />
          </div>
        </div>
      </section>
    </div>
  </div>
</template>
