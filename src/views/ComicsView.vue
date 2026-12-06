<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  Compass,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Check
} from 'lucide-vue-next';
import { describeApiError, fetchComicsList, fetchFilterCategories } from '@/services/api';
import type { ComicItem, FilterTag } from '@/services/types';
import { useUiStore } from '@/stores/ui';
import { usePageTitle } from '@/composables/usePageTitle';
import { useRetry } from '@/composables/useRetry';
import MangaCard from '@/components/manga/MangaCard.vue';
import MangaCardSkeleton from '@/components/manga/MangaCardSkeleton.vue';
import PaginationBar from '@/components/ui/PaginationBar.vue';
import ViewModeToggle from '@/components/ui/ViewModeToggle.vue';
import UiEmptyState from '@/components/ui/UiEmptyState.vue';
import { cn } from '@/lib/utils';

const DEFAULT_THEMES = [
  { label: '全部', value: '' },
  { label: '爱情', value: 'aiqing' },
  { label: '欢乐向', value: 'huanlexiang' },
  { label: '冒险', value: 'maoxian' },
  { label: '奇幻', value: 'qihuan' },
  { label: '百合', value: 'baihe' },
  { label: '校园', value: 'xiaoyuan' },
  { label: '科幻', value: 'kehuan' },
  { label: '东方', value: 'dongfang' },
  { label: '耽美', value: 'danmei' },
  { label: '格斗', value: 'gedou' },
  { label: '搞笑', value: 'gaoxiao' },
  { label: '竞技', value: 'jingji' },
  { label: '魔幻', value: 'mohuan' },
  { label: '热血', value: 'rexue' },
  { label: '异世界', value: 'yishijie' },
  { label: '都市', value: 'dushi' },
  { label: '治愈', value: 'zhiyu' },
  { label: '历史', value: 'lishi' },
  { label: '重生', value: 'chongsheng' }
];

const REGIONS = [
  { label: '全部', value: '' },
  { label: '日漫', value: '0' },
  { label: '韩漫', value: '1' },
  { label: '美漫', value: '2' }
];

const STATUSES = [
  { label: '全部', value: '' },
  { label: '连载中', value: '0' },
  { label: '已完结', value: '1' }
];

const SORTS = [
  { label: '最新更新', value: '-datetime_updated' },
  { label: '最受欢迎', value: '-popular' },
  { label: '最早更新', value: 'datetime_updated' }
];

const PAGE_SIZE = 50;

const route = useRoute();
const router = useRouter();
const ui = useUiStore();
const { retryKey, retry } = useRetry();

const currentTheme = computed(() => String(route.query.theme || ''));
const currentRegion = computed(() => String(route.query.region || ''));
const currentStatus = computed(() => String(route.query.status || ''));
const currentOrdering = computed(() => String(route.query.ordering || '-datetime_updated'));
const currentPage = computed(() =>
  Math.max(1, Number.parseInt(String(route.query.page || '1'), 10) || 1)
);

const comics = ref<ComicItem[]>([]);
const total = ref(0);
const loading = ref(true);
const error = ref<string | null>(null);
const dynamicTags = ref<FilterTag[]>([]);
const expanded = ref(false);

onMounted(() => {
  fetchFilterCategories()
    .then((res) => {
      if (res.allTags?.length) dynamicTags.value = res.allTags;
    })
    .catch(() => undefined);
});

const themesList = computed(() => {
  const base =
    dynamicTags.value.length === 0
      ? [...DEFAULT_THEMES]
      : [{ label: '全部', value: '' }, ...dynamicTags.value.map((t) => ({ label: t.name, value: t.theme }))];
  if (currentTheme.value && !base.some((t) => t.value === currentTheme.value)) {
    base.push({ label: currentTheme.value, value: currentTheme.value });
  }
  return base;
});

const currentThemeLabel = computed(
  () => themesList.value.find((t) => t.value === currentTheme.value)?.label
);

usePageTitle(
  computed(() => (currentTheme.value ? `发现 · ${currentThemeLabel.value || currentTheme.value}` : '发现 · 全部漫画'))
);

const visibleThemes = computed(() => {
  if (expanded.value) return themesList.value;
  const head = themesList.value.slice(0, 20);
  if (currentTheme.value && !head.some((t) => t.value === currentTheme.value)) {
    const matched = themesList.value.find((t) => t.value === currentTheme.value);
    if (matched) head.push(matched);
  }
  return head;
});

const activeCount = computed(
  () => [currentTheme.value, currentRegion.value, currentStatus.value].filter(Boolean).length
);
const totalPages = computed(() => Math.ceil(total.value / PAGE_SIZE));

let reqSeq = 0;

watch(
  [currentTheme, currentRegion, currentStatus, currentOrdering, currentPage, retryKey],
  async ([theme, region, status, ordering, page]) => {
    const seq = ++reqSeq;
    loading.value = true;
    error.value = null;
    try {
      const res = await fetchComicsList({
        theme,
        region,
        status,
        ordering,
        offset: (page - 1) * PAGE_SIZE
      });
      if (seq !== reqSeq) return;
      comics.value = res.list;
      total.value = res.total;
    } catch (err: unknown) {
      if (seq !== reqSeq) return;
      error.value = describeApiError(err, '加载漫画列表失败');
    } finally {
      if (seq === reqSeq) loading.value = false;
    }
  },
  { immediate: true }
);

function updateQuery(key: string, value: string) {
  const next: Record<string, string> = {};
  for (const [k, v] of Object.entries(route.query)) {
    if (typeof v === 'string' && v) next[k] = v;
  }
  if (value) next[key] = value;
  else delete next[key];
  next.page = '1';
  router.push({ path: '/comics', query: next });
}

function changePage(page: number) {
  const next: Record<string, string> = {};
  for (const [k, v] of Object.entries(route.query)) {
    if (typeof v === 'string' && v) next[k] = v;
  }
  next.page = String(page);
  router.push({ path: '/comics', query: next });
}

function resetFilters() {
  router.push({ path: '/comics' });
}
</script>

<template>
  <div class="space-y-6">
    <!-- Filter Panel -->
    <div class="panel overflow-hidden">
      <div
        class="flex flex-col gap-3 border-b border-line p-5 sm:flex-row sm:items-center sm:justify-between"
      >
        <div>
          <h1 class="flex items-center gap-2 text-title font-bold tracking-tight text-ink">
            <Compass class="h-5 w-5 text-accent" />
            <span>漫画发现</span>
            <span
              v-if="activeCount > 0"
              class="rounded bg-accent-soft px-1.5 py-0.5 text-micro font-semibold tabular-nums text-accent"
            >
              {{ activeCount }} 个筛选
            </span>
          </h1>
          <p class="mt-1 text-caption text-ink-3">
            <template v-if="total > 0">
              共 <span class="font-medium tabular-nums text-ink-2">{{ total.toLocaleString() }}</span>
              部作品{{ currentThemeLabel && currentTheme ? ` · ${currentThemeLabel}` : '' }}
            </template>
            <template v-else>按题材、地区、状态自由组合筛选</template>
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <button
            v-if="activeCount > 0"
            type="button"
            class="flex h-8 items-center gap-1 rounded-lg border border-line px-2.5 text-caption text-ink-3 transition hover:border-line-strong hover:text-ink"
            @click="resetFilters"
          >
            <RotateCcw class="h-3 w-3" />
            重置
          </button>
          <RouterLink
            to="/filter"
            class="flex h-8 items-center gap-1 rounded-lg border border-line bg-elevated px-2.5 text-caption text-ink-2 transition hover:border-line-strong hover:text-ink"
          >
            <SlidersHorizontal class="h-3 w-3" />
            全部题材
          </RouterLink>
          <ViewModeToggle />
        </div>
      </div>

      <div :class="cn('divide-y divide-line px-5 py-1.5', error && 'hidden')">
        <div class="flex items-start gap-3 py-2.5">
          <span class="w-10 shrink-0 pt-1.5 text-caption font-medium text-ink-3">题材</span>
          <div class="flex flex-1 flex-wrap items-center gap-1">
            <button
              v-for="theme in visibleThemes"
              :key="theme.value"
              type="button"
              :class="
                cn(
                  'rounded-md px-2.5 py-1.5 text-caption transition',
                  currentTheme === theme.value
                    ? 'bg-accent font-semibold text-on-accent'
                    : 'text-ink-2 hover:bg-elevated hover:text-ink'
                )
              "
              @click="updateQuery('theme', theme.value)"
            >
              {{ theme.label }}
            </button>
            <button
              v-if="themesList.length > 20"
              type="button"
              class="flex items-center gap-0.5 rounded-lg bg-elevated px-2 py-1.5 text-caption text-accent transition hover:bg-hover"
              @click="expanded = !expanded"
            >
              <span>{{ expanded ? '收起' : `更多 ${themesList.length - 20}` }}</span>
              <ChevronUp v-if="expanded" class="h-3 w-3" />
              <ChevronDown v-else class="h-3 w-3" />
            </button>
          </div>
        </div>

        <div class="flex items-start gap-3 py-2.5">
          <span class="w-10 shrink-0 pt-1.5 text-caption font-medium text-ink-3">地区</span>
          <div class="flex flex-1 flex-wrap items-center gap-1">
            <button
              v-for="region in REGIONS"
              :key="region.value"
              type="button"
              :class="
                cn(
                  'rounded-md px-2.5 py-1.5 text-caption transition',
                  currentRegion === region.value
                    ? 'bg-accent font-semibold text-on-accent'
                    : 'text-ink-2 hover:bg-elevated hover:text-ink'
                )
              "
              @click="updateQuery('region', region.value)"
            >
              {{ region.label }}
            </button>
          </div>
        </div>

        <div class="flex items-start gap-3 py-2.5">
          <span class="w-10 shrink-0 pt-1.5 text-caption font-medium text-ink-3">状态</span>
          <div class="flex flex-1 flex-wrap items-center gap-1">
            <button
              v-for="st in STATUSES"
              :key="st.value"
              type="button"
              :class="
                cn(
                  'rounded-md px-2.5 py-1.5 text-caption transition',
                  currentStatus === st.value
                    ? 'bg-accent font-semibold text-on-accent'
                    : 'text-ink-2 hover:bg-elevated hover:text-ink'
                )
              "
              @click="updateQuery('status', st.value)"
            >
              {{ st.label }}
            </button>
          </div>
        </div>

        <div class="flex items-start gap-3 py-2.5">
          <span class="w-10 shrink-0 pt-1.5 text-caption font-medium text-ink-3">排序</span>
          <div class="flex flex-1 flex-wrap items-center gap-1">
            <button
              v-for="sort in SORTS"
              :key="sort.value"
              type="button"
              :class="
                cn(
                  'flex items-center gap-1 rounded-md px-2.5 py-1.5 text-caption transition',
                  currentOrdering === sort.value
                    ? 'bg-accent font-semibold text-on-accent'
                    : 'text-ink-2 hover:bg-elevated hover:text-ink'
                )
              "
              @click="updateQuery('ordering', sort.value)"
            >
              <Check v-if="currentOrdering === sort.value" class="h-3 w-3" />
              {{ sort.label }}
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Results -->
    <MangaCardSkeleton v-if="loading" :count="18" />

    <UiEmptyState v-else-if="error" title="加载失败" :description="error">
      <template #icon><Compass class="h-6 w-6" /></template>
      <template #action>
        <button
          type="button"
          class="rounded-xl bg-accent px-4 py-2 text-caption font-semibold text-on-accent"
          @click="retry"
        >
          重新加载
        </button>
      </template>
    </UiEmptyState>

    <UiEmptyState
      v-else-if="comics.length === 0"
      title="没有符合条件的作品"
      description="试试减少筛选条件，或浏览全部题材"
    >
      <template #icon><Compass class="h-6 w-6" /></template>
      <template #action>
        <button
          type="button"
          class="rounded-xl bg-accent px-4 py-2 text-caption font-semibold text-on-accent"
          @click="resetFilters"
        >
          清除筛选
        </button>
      </template>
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
          v-for="(comic, idx) in comics"
          :key="comic.path_word"
          :comic="comic"
          :eager="idx < 6"
        />
      </div>
      <PaginationBar :current-page="currentPage" :total-pages="totalPages" @change="changePage" />
    </template>
  </div>
</template>
