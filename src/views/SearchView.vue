<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Search, X, Sparkles } from 'lucide-vue-next';
import { describeApiError, searchComics } from '@/services/api';
import type { ComicItem } from '@/services/types';
import { useUiStore } from '@/stores/ui';
import { usePageTitle } from '@/composables/usePageTitle';
import { useRetry } from '@/composables/useRetry';
import MangaCard from '@/components/manga/MangaCard.vue';
import MangaCardSkeleton from '@/components/manga/MangaCardSkeleton.vue';
import PaginationBar from '@/components/ui/PaginationBar.vue';
import ViewModeToggle from '@/components/ui/ViewModeToggle.vue';
import UiEmptyState from '@/components/ui/UiEmptyState.vue';
import { cn } from '@/lib/utils';

const Q_TYPES = [
  { label: '全部', value: '' },
  { label: '漫画名', value: 'name' },
  { label: '原作者', value: 'author' }
];
const PAGE_SIZE = 18;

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
  <div class="space-y-6">
    <div class="panel overflow-hidden p-5 sm:p-6">
      <form class="flex flex-col gap-3 sm:flex-row" @submit.prevent="submit">
        <div class="relative flex-1">
          <Search
            class="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3"
          />
          <input
            v-model="input"
            placeholder="输入漫画名或作者名…"
            aria-label="搜索关键词"
            class="h-12 w-full rounded-xl border border-line bg-elevated pl-11 pr-10 text-body text-ink transition placeholder:text-ink-3 focus:border-accent/60 focus:bg-surface"
          />
          <button
            v-if="input"
            type="button"
            aria-label="清空"
            class="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-ink-3 transition hover:bg-hover hover:text-ink"
            @click="input = ''"
          >
            <X class="h-3.5 w-3.5" />
          </button>
        </div>
        <button
          type="submit"
          class="h-12 shrink-0 rounded-xl bg-accent px-7 text-body font-semibold text-on-accent transition hover:bg-accent-hi active:scale-[0.99]"
        >
          搜索
        </button>
      </form>

      <div
        class="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3"
      >
        <div class="flex items-center gap-1">
          <span class="mr-1 text-caption text-ink-3">搜索维度</span>
          <button
            v-for="t in Q_TYPES"
            :key="t.value"
            type="button"
            :class="
              cn(
                'rounded-lg px-2.5 py-1 text-caption transition',
                qType === t.value
                  ? 'bg-accent-soft font-semibold text-accent'
                  : 'text-ink-3 hover:bg-elevated hover:text-ink-2'
              )
            "
            @click="changeType(t.value)"
          >
            {{ t.label }}
          </button>
        </div>

        <div class="flex items-center gap-3">
          <p v-if="query && !loading" class="text-caption text-ink-3">
            「<span class="font-medium text-ink-2">{{ query }}</span>」共
            <span class="font-semibold tabular-nums text-accent">{{ total }}</span> 条结果
          </p>
          <ViewModeToggle />
        </div>
      </div>
    </div>

    <MangaCardSkeleton v-if="loading" :count="12" />

    <UiEmptyState v-else-if="error" title="搜索失败" :description="error">
      <template #icon><Search class="h-6 w-6" /></template>
      <template #action>
        <button
          type="button"
          class="rounded-xl bg-accent px-4 py-2 text-caption font-semibold text-on-accent"
          @click="retry"
        >
          重试
        </button>
      </template>
    </UiEmptyState>

    <UiEmptyState
      v-else-if="!query.trim()"
      title="开始搜索你喜欢的漫画"
      description="支持漫画名、原作者等多种维度检索"
    >
      <template #icon><Sparkles class="h-6 w-6" /></template>
    </UiEmptyState>

    <UiEmptyState
      v-else-if="results.length === 0"
      :title="`没有找到与「${query}」相关的结果`"
      description="换个关键词，或切换搜索维度再试一次"
    >
      <template #icon><Search class="h-6 w-6" /></template>
    </UiEmptyState>

    <template v-else>
      <div
        :class="
          ui.viewMode === 'list'
            ? 'grid grid-cols-1 gap-3 md:grid-cols-2'
            : 'grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-6'
        "
      >
        <MangaCard
          v-for="(comic, idx) in results"
          :key="comic.path_word"
          :comic="comic"
          :eager="idx < 6"
        />
      </div>
      <PaginationBar :current-page="currentPage" :total-pages="totalPages" @change="changePage" />
    </template>
  </div>
</template>
