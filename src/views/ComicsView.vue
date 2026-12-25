<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  Compass,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  X
} from 'lucide-vue-next';
import { describeApiError, fetchComicsList, fetchFilterCategories } from '@/services/api';
import type { ComicItem, FilterTag } from '@/services/types';
import { usePageTitle } from '@/composables/usePageTitle';
import { useRetry } from '@/composables/useRetry';
import MangaCardGrid from '@/components/manga/MangaCardGrid.vue';
import PaginationBar from '@/components/ui/PaginationBar.vue';
import ViewModeToggle from '@/components/ui/ViewModeToggle.vue';
import UiEmptyState from '@/components/ui/UiEmptyState.vue';
import UiButton from '@/components/ui/UiButton.vue';
import PageHeader from '@/components/ui/PageHeader.vue';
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
const mobileFiltersOpen = ref(false);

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

const activeFilterTags = computed(() => {
  const tags: Array<{ key: string; label: string }> = [];
  if (currentTheme.value) {
    tags.push({ key: 'theme', label: currentThemeLabel.value || currentTheme.value });
  }
  if (currentRegion.value) {
    tags.push({
      key: 'region',
      label: REGIONS.find((r) => r.value === currentRegion.value)?.label || currentRegion.value
    });
  }
  if (currentStatus.value) {
    tags.push({
      key: 'status',
      label: STATUSES.find((s) => s.value === currentStatus.value)?.label || currentStatus.value
    });
  }
  return tags;
});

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
  <div class="space-y-8">
    <PageHeader
      title="漫画发现"
      eyebrow="Explore library"
      :description="
        total > 0
          ? `共 ${total.toLocaleString()} 部作品，按题材、地区与状态自由组合`
          : '按题材、地区、状态自由组合筛选'
      "
    >
      <template #icon><Compass class="h-5 w-5" /></template>
      <template #actions>
        <UiButton
          variant="soft"
          size="sm"
          class="md:hidden"
          :aria-expanded="mobileFiltersOpen"
          @click="mobileFiltersOpen = !mobileFiltersOpen"
        >
          <SlidersHorizontal class="h-3.5 w-3.5" />
          筛选{{ activeCount > 0 ? ` (${activeCount})` : '' }}
        </UiButton>
        <ViewModeToggle />
      </template>
    </PageHeader>

    <!-- Active filter summary chips -->
    <div v-if="activeFilterTags.length > 0" class="flex flex-wrap items-center gap-2">
      <span class="text-xs text-ink-3">当前筛选：</span>
      <button
        v-for="tag in activeFilterTags"
        :key="tag.key"
        type="button"
        :aria-label="`移除筛选 ${tag.label}`"
        class="flex items-center gap-1 rounded-full bg-accent-soft px-3 py-1 text-xs font-medium text-accent transition hover:bg-accent/20"
        @click="updateQuery(tag.key, '')"
      >
        {{ tag.label }}
        <X class="h-3 w-3" />
      </button>
      <button
        type="button"
        class="flex items-center gap-1 px-2 py-1 text-xs text-ink-3 transition hover:text-ink"
        @click="resetFilters"
      >
        <RotateCcw class="h-3 w-3" />
        全部重置
      </button>
    </div>

    <!-- Filter panel -->
    <section class="glass-panel overflow-hidden" aria-label="筛选条件">
      <div class="flex items-center justify-between border-b border-line px-4 py-3 sm:px-5">
        <div class="flex items-center gap-2 text-xs font-semibold text-ink-2">
          <SlidersHorizontal class="h-3.5 w-3.5 text-accent" />
          多维筛选
          <span
            v-if="activeCount > 0"
            class="rounded-full bg-signal px-2 py-0.5 text-[10px] font-bold text-on-signal"
          >
            {{ activeCount }}
          </span>
        </div>
        <div class="flex items-center gap-2">
          <button
            v-if="activeCount > 0"
            type="button"
            class="flex items-center gap-1 rounded-full px-2.5 py-1 text-xs text-ink-3 transition hover:text-ink"
            @click="resetFilters"
          >
            <RotateCcw class="h-3 w-3" />
            重置
          </button>
          <RouterLink
            to="/filter"
            class="rounded-full bg-elevated px-3 py-1.5 text-xs text-ink-2 transition hover:bg-accent-soft hover:text-accent"
          >
            完整题材索引
          </RouterLink>
        </div>
      </div>

      <div :class="cn('divide-y divide-line px-4 sm:px-5', mobileFiltersOpen ? 'block' : 'hidden md:block')">
        <div class="flex flex-col gap-2.5 py-4 sm:flex-row sm:items-start sm:gap-4">
          <span class="w-12 shrink-0 pt-1.5 text-xs font-semibold text-ink-3">题材</span>
          <div class="flex flex-1 flex-wrap items-center gap-1.5">
            <button
              v-for="theme in visibleThemes"
              :key="theme.value"
              type="button"
              :class="
                cn(
                  'rounded-full px-3 py-1.5 text-xs transition-all duration-150',
                  currentTheme === theme.value
                    ? 'bg-accent-soft font-semibold text-accent ring-1 ring-accent/25'
                    : 'bg-elevated/70 text-ink-2 hover:bg-hover hover:text-ink'
                )
              "
              @click="updateQuery('theme', theme.value)"
            >
              {{ theme.label }}
            </button>
            <button
              v-if="themesList.length > 20"
              type="button"
              class="flex items-center gap-0.5 rounded-full bg-elevated px-2.5 py-1.5 text-xs font-medium text-accent transition hover:bg-accent-soft"
              @click="expanded = !expanded"
            >
              <span>{{ expanded ? '收起' : `更多 ${themesList.length - 20}` }}</span>
              <ChevronUp v-if="expanded" class="h-3 w-3" />
              <ChevronDown v-else class="h-3 w-3" />
            </button>
          </div>
        </div>

        <div class="flex items-center gap-4 py-3.5">
          <span class="w-12 shrink-0 text-xs font-semibold text-ink-3">地区</span>
          <div class="flex flex-1 flex-wrap items-center gap-1.5">
            <button
              v-for="region in REGIONS"
              :key="region.value"
              type="button"
              :class="
                cn(
                  'rounded-full px-3.5 py-1.5 text-xs transition-all duration-150',
                  currentRegion === region.value
                    ? 'bg-accent-soft font-semibold text-accent ring-1 ring-accent/25'
                    : 'bg-elevated/70 text-ink-2 hover:bg-hover hover:text-ink'
                )
              "
              @click="updateQuery('region', region.value)"
            >
              {{ region.label }}
            </button>
          </div>
        </div>

        <div class="flex items-center gap-4 py-3.5">
          <span class="w-12 shrink-0 text-xs font-semibold text-ink-3">状态</span>
          <div class="flex flex-1 flex-wrap items-center gap-1.5">
            <button
              v-for="st in STATUSES"
              :key="st.value"
              type="button"
              :class="
                cn(
                  'rounded-full px-3.5 py-1.5 text-xs transition-all duration-150',
                  currentStatus === st.value
                    ? 'bg-accent-soft font-semibold text-accent ring-1 ring-accent/25'
                    : 'bg-elevated/70 text-ink-2 hover:bg-hover hover:text-ink'
                )
              "
              @click="updateQuery('status', st.value)"
            >
              {{ st.label }}
            </button>
          </div>
        </div>

        <div class="flex items-center gap-4 py-3.5">
          <span class="w-12 shrink-0 text-xs font-semibold text-ink-3">排序</span>
          <div class="flex flex-1 flex-wrap items-center gap-1.5">
            <button
              v-for="sort in SORTS"
              :key="sort.value"
              type="button"
              :class="
                cn(
                  'rounded-full px-3.5 py-1.5 text-xs transition-all duration-150',
                  currentOrdering === sort.value
                    ? 'bg-accent-soft font-semibold text-accent ring-1 ring-accent/25'
                    : 'bg-elevated/70 text-ink-2 hover:bg-hover hover:text-ink'
                )
              "
              @click="updateQuery('ordering', sort.value)"
            >
              {{ sort.label }}
            </button>
          </div>
        </div>
      </div>
    </section>

    <!-- Results -->
    <MangaCardGrid :items="comics" :loading="loading" :skeleton-count="18" />

    <UiEmptyState v-if="!loading && error" title="加载失败" :description="error">
      <template #icon><Compass class="h-6 w-6" /></template>
      <template #action>
        <UiButton variant="primary" @click="retry">重新加载</UiButton>
      </template>
    </UiEmptyState>

    <UiEmptyState
      v-else-if="!loading && !error && comics.length === 0"
      title="没有符合条件的作品"
      description="试试减少筛选条件，或浏览全部题材"
    >
      <template #icon><Compass class="h-6 w-6" /></template>
      <template #action>
        <UiButton variant="primary" @click="resetFilters">清除筛选</UiButton>
      </template>
    </UiEmptyState>

    <PaginationBar
      v-if="!loading && !error && comics.length > 0"
      :current-page="currentPage"
      :total-pages="totalPages"
      @change="changePage"
    />
  </div>
</template>
