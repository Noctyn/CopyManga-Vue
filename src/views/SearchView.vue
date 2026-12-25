<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Search, X, Sparkles, Clock, ArrowUpRight } from 'lucide-vue-next';
import { describeApiError, searchComics } from '@/services/api';
import type { ComicItem } from '@/services/types';
import { useUiStore } from '@/stores/ui';
import { usePageTitle } from '@/composables/usePageTitle';
import { useRetry } from '@/composables/useRetry';
import MangaCardGrid from '@/components/manga/MangaCardGrid.vue';
import PaginationBar from '@/components/ui/PaginationBar.vue';
import ViewModeToggle from '@/components/ui/ViewModeToggle.vue';
import UiEmptyState from '@/components/ui/UiEmptyState.vue';
import UiButton from '@/components/ui/UiButton.vue';
import SegmentedControl from '@/components/ui/SegmentedControl.vue';

const Q_TYPES = [
  { label: '全部', value: '' },
  { label: '漫画名', value: 'name' },
  { label: '原作者', value: 'author' }
];
const PAGE_SIZE = 18;

const HOT_TOPICS = [
  { label: '奇幻冒险', value: 'qihuan' },
  { label: '热血格斗', value: 'rexue' },
  { label: '异世界', value: 'yishijie' },
  { label: '爱情', value: 'aiqing' },
  { label: '校园青春', value: 'xiaoyuan' },
  { label: '治愈日常', value: 'zhiyu' }
];

const route = useRoute();
const router = useRouter();
const ui = useUiStore();
const { retryKey, retry } = useRetry();

const query = computed(() => String(route.query.q || ''));
const qType = computed(() => String(route.query.q_type || ''));
const currentPage = computed(() =>
  Math.max(1, Number.parseInt(String(route.query.page || '1'), 10) || 1)
);

usePageTitle(computed(() => (query.value.trim() ? `搜索：${query.value.trim()}` : '搜索漫画')));

const input = ref(query.value);
const results = ref<ComicItem[]>([]);
const total = ref(0);
const loading = ref(false);
const error = ref<string | null>(null);

watch(query, (val) => {
  input.value = val;
});

let reqSeq = 0;

watch(
  [query, qType, currentPage, retryKey],
  async ([q, qt, page]) => {
    if (!q.trim()) {
      results.value = [];
      total.value = 0;
      loading.value = false;
      return;
    }
    const seq = ++reqSeq;
    loading.value = true;
    error.value = null;
    try {
      const res = await searchComics(q, qt, (page - 1) * PAGE_SIZE, PAGE_SIZE);
      if (seq !== reqSeq) return;
      results.value = res.list;
      total.value = res.total;
    } catch (err: unknown) {
      if (seq !== reqSeq) return;
      error.value = describeApiError(err, '搜索失败');
    } finally {
      if (seq === reqSeq) loading.value = false;
    }
  },
  { immediate: true }
);

function submit() {
  const clean = input.value.trim();
  if (clean) ui.pushRecentSearch(clean);
  const next: Record<string, string> = {};
  if (clean) next.q = clean;
  if (qType.value) next.q_type = qType.value;
  router.push({ path: '/search', query: next });
}

function searchRecent(term: string) {
  input.value = term;
  submit();
}

function changeType(type: string) {
  const next: Record<string, string> = {};
  if (query.value) next.q = query.value;
  if (type) next.q_type = type;
  next.page = '1';
  router.push({ path: '/search', query: next });
}

function changePage(page: number) {
  const next: Record<string, string> = {};
  if (query.value) next.q = query.value;
  if (qType.value) next.q_type = qType.value;
  next.page = String(page);
  router.push({ path: '/search', query: next });
}

const totalPages = computed(() => Math.ceil(total.value / PAGE_SIZE));
</script>

<template>
  <div class="space-y-8">
    <!-- Search hero -->
    <section class="relative overflow-hidden rounded-[28px] border border-line bg-gradient-to-br from-accent/20 via-surface to-signal-soft p-5 sm:p-8 lg:p-10">
      <div class="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-accent/15 blur-3xl" />
      <div class="relative mx-auto max-w-3xl">
        <p class="text-center text-[11px] font-semibold tracking-[0.2em] text-accent uppercase">
          Search the universe
        </p>
        <h1 class="mt-2 text-center text-2xl font-extrabold tracking-tight text-ink sm:text-4xl">
          发现下一部心头好
        </h1>
        <p class="mt-2 text-center text-xs text-ink-3 sm:text-sm">
          支持漫画名称、原作者精准检索，一键直达作品详情
        </p>

        <form
          class="glass-panel mt-6 flex items-center gap-2 rounded-full p-2 pl-4 shadow-panel sm:pl-5"
          @submit.prevent="submit"
        >
          <Search class="h-5 w-5 shrink-0 text-accent" />
          <input
            v-model="input"
            placeholder="输入漫画名或作者名…"
            aria-label="搜索关键词"
            class="h-11 min-w-0 flex-1 bg-transparent text-sm text-ink placeholder:text-ink-3 focus:outline-none sm:text-base"
          />
          <button
            v-if="input"
            type="button"
            aria-label="清空"
            class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink-3 transition hover:bg-elevated hover:text-ink"
            @click="input = ''"
          >
            <X class="h-4 w-4" />
          </button>
          <UiButton type="submit" variant="primary" shape="pill" size="lg" class="shrink-0 px-5 sm:px-7">
            搜索
          </UiButton>
        </form>

        <div class="mt-4 flex flex-wrap items-center justify-center gap-2.5">
          <SegmentedControl
            :model-value="qType"
            :options="Q_TYPES"
            size="sm"
            aria-label="搜索维度"
            @update:model-value="changeType"
          />
        </div>
      </div>
    </section>

    <!-- Discovery landing when no query -->
    <section v-if="!query.trim() && !loading" class="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <div class="glass-panel p-6">
        <div class="flex items-center justify-between">
          <h2 class="flex items-center gap-2 text-sm font-bold text-ink">
            <Clock class="h-4 w-4 text-accent" />
            最近搜索
          </h2>
          <button
            v-if="ui.recentSearches.length > 0"
            type="button"
            class="text-xs text-ink-3 transition hover:text-danger"
            @click="ui.clearRecentSearches()"
          >
            清空
          </button>
        </div>
        <div v-if="ui.recentSearches.length > 0" class="mt-4 flex flex-wrap gap-2">
          <button
            v-for="term in ui.recentSearches"
            :key="term"
            type="button"
            class="rounded-full bg-elevated px-3.5 py-1.5 text-xs text-ink-2 transition hover:bg-accent-soft hover:text-accent"
            @click="searchRecent(term)"
          >
            {{ term }}
          </button>
        </div>
        <p v-else class="mt-4 text-xs leading-relaxed text-ink-3">
          暂无搜索记录。输入作品名或作者名后，最近搜索会显示在这里，方便随时回看。
        </p>
      </div>

      <div class="glass-panel p-6">
        <h2 class="flex items-center gap-2 text-sm font-bold text-ink">
          <Sparkles class="h-4 w-4 text-signal-text" />
          热门题材直达
        </h2>
        <div class="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          <RouterLink
            v-for="topic in HOT_TOPICS"
            :key="topic.value"
            :to="{ path: '/comics', query: { theme: topic.value } }"
            class="group flex items-center justify-between rounded-2xl bg-elevated/80 px-3.5 py-3 text-xs font-medium text-ink-2 transition hover:bg-accent-soft hover:text-accent"
          >
            {{ topic.label }}
            <ArrowUpRight class="h-3.5 w-3.5 opacity-50 transition group-hover:translate-x-0.5 group-hover:opacity-100" />
          </RouterLink>
        </div>
      </div>
    </section>

    <template v-if="query.trim()">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <p v-if="!loading && !error" class="text-sm text-ink-2">
          「<span class="font-semibold text-ink">{{ query }}</span>」共找到
          <span class="font-bold tabular-nums text-accent">{{ total }}</span> 部作品
        </p>
        <p v-else class="text-sm text-ink-3">正在为你检索…</p>
        <ViewModeToggle />
      </div>

      <MangaCardGrid v-if="loading || results.length > 0" :items="results" :loading="loading" :skeleton-count="18" />

      <UiEmptyState v-else-if="error" title="搜索失败" :description="error">
        <template #icon><Search class="h-6 w-6" /></template>
        <template #action>
          <UiButton variant="primary" @click="retry">重试</UiButton>
        </template>
      </UiEmptyState>

      <UiEmptyState
        v-else-if="results.length === 0"
        :title="`没有找到与「${query}」相关的结果`"
        description="换个关键词，或切换搜索维度再试一次"
      >
        <template #icon><Search class="h-6 w-6" /></template>
      </UiEmptyState>

      <PaginationBar
        v-if="!loading && !error && results.length > 0"
        :current-page="currentPage"
        :total-pages="totalPages"
        @change="changePage"
      />
    </template>
  </div>
</template>
