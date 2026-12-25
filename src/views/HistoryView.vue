<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import {
  History,
  Trash2,
  BookOpen,
  Compass,
  ArrowRight,
  RefreshCw,
  User,
  LogIn,
  Search,
  Cloud
} from 'lucide-vue-next';
import { useHistoryStore } from '@/stores/history';
import { useAuthStore } from '@/stores/auth';
import { useUiStore } from '@/stores/ui';
import { describeApiError, fetchAllCloudHistory, clearCloudHistory } from '@/services/api';
import type { CloudHistoryItem } from '@/services/types';
import { usePageTitle } from '@/composables/usePageTitle';
import { confirmDialog } from '@/composables/useConfirm';
import { toast } from '@/composables/useToast';
import SmartImage from '@/components/ui/SmartImage.vue';
import UiSkeleton from '@/components/ui/UiSkeleton.vue';
import UiEmptyState from '@/components/ui/UiEmptyState.vue';
import UiButton from '@/components/ui/UiButton.vue';
import PageHeader from '@/components/ui/PageHeader.vue';
import SegmentedControl from '@/components/ui/SegmentedControl.vue';
import { cn, formatRelativeTime } from '@/lib/utils';

usePageTitle('阅读历史');

const route = useRoute();
const historyStore = useHistoryStore();
const auth = useAuthStore();
const ui = useUiStore();

const isLiulanRoute = computed(() => route.path.includes('/liulan'));
const tab = ref<'cloud' | 'local'>(
  isLiulanRoute.value || auth.isAuthenticated ? 'cloud' : 'local'
);
const cloudItems = ref<CloudHistoryItem[]>([]);
const cloudLoading = ref(true);
const cloudError = ref<string | null>(null);
const keyword = ref('');
const localSort = ref<'recent' | 'name'>('recent');
const now = Date.now();

const targetAttr = computed(() => (ui.openInNewTab ? '_blank' : undefined));
const relAttr = computed(() => (ui.openInNewTab ? 'noopener noreferrer' : undefined));

const tabOptions = computed(() => [
  { label: `云端记录 (${cloudItems.value.length})`, value: 'cloud' },
  { label: `本地断点 (${historyStore.recentList.length})`, value: 'local' }
]);

const filteredCloud = computed(() => {
  const q = keyword.value.trim().toLowerCase();
  if (!q) return cloudItems.value;
  return cloudItems.value.filter((item) => {
    const name = item.comic.name.toLowerCase();
    const authors = item.comic.author?.map((a) => a.name.toLowerCase()).join(' ') ?? '';
    return name.includes(q) || authors.includes(q);
  });
});

const filteredLocal = computed(() => {
  const q = keyword.value.trim().toLowerCase();
  const base = q
    ? historyStore.recentList.filter((item) => item.comicName.toLowerCase().includes(q))
    : historyStore.recentList;
  if (localSort.value === 'name') {
    return [...base].sort((a, b) => a.comicName.localeCompare(b.comicName, 'zh-Hans-CN'));
  }
  return base;
});

function setTab(value: string) {
  if (value === 'cloud' || value === 'local') tab.value = value;
}

function localPercent(item: { pageIndex: number; totalPages: number }): number {
  return Math.min(100, Math.round(((item.pageIndex + 1) / Math.max(1, item.totalPages)) * 100));
}

async function loadCloud() {
  cloudLoading.value = true;
  cloudError.value = null;
  try {
    const res = await fetchAllCloudHistory();
    cloudItems.value = res.list;
  } catch (err: unknown) {
    cloudError.value = describeApiError(err, '加载云端历史失败');
  } finally {
    cloudLoading.value = false;
  }
}

watch(
  () => auth.isAuthenticated,
  (authed) => {
    if (authed) {
      void loadCloud();
    } else {
      cloudLoading.value = false;
      tab.value = 'local';
    }
  },
  { immediate: true }
);

async function clearCloud() {
  const ok = await confirmDialog({
    title: '清空云端历史',
    message: '将删除 CopyManga 账号上的全部浏览记录，此操作无法撤销。',
    confirmText: '清空',
    danger: true
  });
  if (!ok) return;

  const previous = cloudItems.value;
  cloudItems.value = [];
  try {
    await clearCloudHistory();
    toast.success('云端历史已清空');
  } catch (err: unknown) {
    cloudItems.value = previous;
    toast.error(describeApiError(err, '清空失败，请重试'));
  }
}

async function clearLocal() {
  const ok = await confirmDialog({
    title: '清空本地记录',
    message: '将删除本设备保存的全部阅读断点。',
    confirmText: '清空',
    danger: true
  });
  if (!ok) return;
  historyStore.clearHistory();
  toast.success('本地记录已清空');
}
</script>

<template>
  <div class="space-y-7">
    <PageHeader
      title="阅读历史"
      eyebrow="Reading history"
      description="云端同步记录与本地精确页码断点"
    >
      <template #icon><History class="h-5 w-5" /></template>
      <template #actions>
        <template v-if="tab === 'cloud' && auth.isAuthenticated">
          <UiButton variant="soft" size="sm" :loading="cloudLoading" @click="loadCloud">
            <RefreshCw v-if="!cloudLoading" class="h-3.5 w-3.5" />
            刷新
          </UiButton>
          <button
            v-if="cloudItems.length > 0"
            type="button"
            class="inline-flex h-8 items-center gap-1.5 rounded-full border border-danger/25 bg-danger/8 px-3.5 text-xs font-medium text-danger transition hover:bg-danger/15"
            @click="clearCloud"
          >
            <Trash2 class="h-3.5 w-3.5" />
            清空云端
          </button>
        </template>
        <button
          v-if="tab === 'local' && historyStore.recentList.length > 0"
          type="button"
          class="inline-flex h-8 items-center gap-1.5 rounded-full border border-danger/25 bg-danger/8 px-3.5 text-xs font-medium text-danger transition hover:bg-danger/15"
          @click="clearLocal"
        >
          <Trash2 class="h-3.5 w-3.5" />
          清空本地
        </button>
      </template>
    </PageHeader>

    <!-- Controls bar -->
    <div class="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      <SegmentedControl
        :model-value="tab"
        :options="tabOptions"
        aria-label="历史来源"
        @update:model-value="setTab"
      />

      <div class="flex flex-wrap items-center gap-2.5">
        <div class="relative w-full sm:w-56">
          <Search
            class="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-3"
          />
          <input
            v-model="keyword"
            placeholder="搜索书名或作者"
            aria-label="搜索历史记录"
            class="input-base h-9 rounded-full pl-8.5 text-xs"
          />
        </div>
        <div v-if="tab === 'local'" class="flex rounded-full bg-elevated p-1 text-xs">
          <button
            v-for="opt in [
              { id: 'recent' as const, label: '最近' },
              { id: 'name' as const, label: '名称' }
            ]"
            :key="opt.id"
            type="button"
            :class="
              cn(
                'rounded-full px-3 py-1 font-medium transition',
                localSort === opt.id ? 'bg-surface text-accent shadow-xs' : 'text-ink-3 hover:text-ink'
              )
            "
            @click="localSort = opt.id"
          >
            {{ opt.label }}
          </button>
        </div>
      </div>
    </div>

    <!-- Cloud Tab -->
    <template v-if="tab === 'cloud'">
      <UiEmptyState
        v-if="!auth.isAuthenticated"
        title="登录后查看云端历史"
        description="与 CopyManga 账号同步你的阅读记录"
      >
        <template #icon><LogIn class="h-6 w-6" /></template>
        <template #action>
          <UiButton variant="primary" @click="ui.loginModalOpen = true">立即登录</UiButton>
        </template>
      </UiEmptyState>

      <div v-else-if="cloudLoading" class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div v-for="i in 6" :key="i" class="glass-panel flex items-center gap-4 p-4">
          <UiSkeleton class-name="aspect-[3/4] w-20 shrink-0 rounded-xl" />
          <div class="flex-1 space-y-2.5">
            <UiSkeleton class-name="h-4 w-3/5 rounded" />
            <UiSkeleton class-name="h-3 w-1/2 rounded" />
            <UiSkeleton class-name="h-3 w-4/5 rounded" />
          </div>
        </div>
      </div>

      <UiEmptyState v-else-if="cloudError" title="云端历史加载失败" :description="cloudError">
        <template #icon><Cloud class="h-6 w-6" /></template>
        <template #action>
          <UiButton variant="primary" @click="loadCloud">重试</UiButton>
        </template>
      </UiEmptyState>

      <UiEmptyState
        v-else-if="filteredCloud.length === 0"
        title="没有匹配的记录"
        :description="
          cloudItems.length === 0
            ? '云端暂无阅读记录，去发现一本漫画吧'
            : `没有与「${keyword.trim()}」相关的记录`
        "
      >
        <template #icon><Search class="h-6 w-6" /></template>
        <template #action>
          <RouterLink
            v-if="cloudItems.length === 0"
            to="/comics"
            class="inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-xs font-semibold text-on-accent transition hover:bg-accent-hi"
          >
            <Compass class="h-3.5 w-3.5" />
            浏览发现
          </RouterLink>
          <UiButton v-else variant="primary" @click="keyword = ''">清空搜索</UiButton>
        </template>
      </UiEmptyState>

      <div v-else class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div
          v-for="item in filteredCloud"
          :key="item.id"
          class="glass-panel group flex items-center gap-4 p-4 transition hover:border-accent/35"
        >
          <RouterLink
            :to="`/comic/${item.comic.path_word}/chapter/${item.last_chapter_id}`"
            :target="targetAttr"
            :rel="relAttr"
            :aria-label="`继续阅读 ${item.comic.name}`"
            class="shrink-0 overflow-hidden rounded-xl"
          >
            <SmartImage
              :src="item.comic.cover"
              :alt="item.comic.name"
              wrapper-class="aspect-[3/4] w-20 rounded-xl"
              img-class="transition-transform duration-500 group-hover:scale-105"
            />
          </RouterLink>

          <div class="min-w-0 flex-1">
            <span class="inline-block rounded-full bg-elevated px-2 py-0.5 text-[10px] text-ink-3">
              云端记录
            </span>
            <RouterLink
              :to="`/comic/${item.comic.path_word}/chapter/${item.last_chapter_id}`"
              :target="targetAttr"
              :rel="relAttr"
              class="mt-1.5 block truncate text-sm font-bold text-ink transition group-hover:text-accent"
            >
              {{ item.comic.name }}
            </RouterLink>
            <p
              v-if="item.comic.author?.length > 0"
              class="mt-1 flex items-center gap-1 truncate text-xs text-ink-3"
            >
              <User class="h-3 w-3 shrink-0" />
              {{ item.comic.author.map((a) => a.name).join(' / ') }}
            </p>
            <p class="mt-1.5 line-clamp-1 text-xs font-medium text-accent">
              看到 {{ item.last_chapter_name || '最新章节' }}
            </p>
          </div>

          <RouterLink
            :to="`/comic/${item.comic.path_word}/chapter/${item.last_chapter_id}`"
            :target="targetAttr"
            :rel="relAttr"
            aria-label="继续阅读"
            class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-elevated text-ink-3 transition group-hover:bg-accent group-hover:text-on-accent"
          >
            <ArrowRight class="h-4 w-4" />
          </RouterLink>
        </div>
      </div>
    </template>

    <!-- Local Tab -->
    <template v-else>
      <UiEmptyState
        v-if="filteredLocal.length === 0"
        :title="historyStore.recentList.length === 0 ? '暂无本地阅读断点' : '没有匹配的记录'"
        :description="
          historyStore.recentList.length === 0
            ? '阅读漫画时会自动记录精确到页码的进度'
            : `没有与「${keyword.trim()}」相关的断点`
        "
      >
        <template #icon>
          <BookOpen v-if="historyStore.recentList.length === 0" class="h-6 w-6" />
          <Search v-else class="h-6 w-6" />
        </template>
        <template #action>
          <RouterLink
            v-if="historyStore.recentList.length === 0"
            to="/comics"
            class="inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-xs font-semibold text-on-accent transition hover:bg-accent-hi"
          >
            <Compass class="h-3.5 w-3.5" />
            去阅读
          </RouterLink>
          <UiButton v-else variant="primary" @click="keyword = ''">清空搜索</UiButton>
        </template>
      </UiEmptyState>

      <div v-else class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div
          v-for="item in filteredLocal"
          :key="item.path_word"
          class="glass-panel group flex items-center gap-4 p-4 transition hover:border-accent/35"
        >
          <RouterLink
            :to="`/comic/${item.path_word}/chapter/${item.chapterId}`"
            :target="targetAttr"
            :rel="relAttr"
            :aria-label="`继续阅读 ${item.comicName}`"
            class="shrink-0 overflow-hidden rounded-xl"
          >
            <SmartImage
              :src="item.cover"
              :alt="item.comicName"
              wrapper-class="aspect-[3/4] w-20 rounded-xl"
              img-class="transition-transform duration-500 group-hover:scale-105"
            />
          </RouterLink>

          <div class="min-w-0 flex-1">
            <div class="flex items-start justify-between gap-1.5">
              <RouterLink
                :to="`/comic/${item.path_word}/chapter/${item.chapterId}`"
                :target="targetAttr"
                :rel="relAttr"
                class="line-clamp-1 text-sm font-bold text-ink transition group-hover:text-accent"
              >
                {{ item.comicName }}
              </RouterLink>
              <button
                type="button"
                aria-label="删除记录"
                class="shrink-0 rounded-full p-1.5 text-ink-3 transition hover:bg-danger/10 hover:text-danger"
                @click="historyStore.removeEntry(item.path_word)"
              >
                <Trash2 class="h-3.5 w-3.5" />
              </button>
            </div>

            <p class="mt-1 truncate text-xs font-medium text-accent">{{ item.chapterName }}</p>
            <p class="mt-0.5 text-[11px] tabular-nums text-ink-3">
              第 {{ item.pageIndex + 1 }} / {{ item.totalPages }} 页
            </p>

            <div class="mt-2 h-1.5 overflow-hidden rounded-full bg-elevated">
              <div
                :class="
                  cn(
                    'h-full rounded-full transition-[width] duration-500',
                    item.pageIndex + 1 >= item.totalPages
                      ? 'bg-complete'
                      : 'bg-gradient-to-r from-accent to-signal'
                  )
                "
                :style="{ width: `${localPercent(item)}%` }"
              />
            </div>

            <div class="mt-1.5 flex items-center justify-between text-[11px]">
              <span class="text-ink-3">{{ formatRelativeTime(item.updatedAt, now) }}</span>
              <span
                :class="
                  cn(
                    'font-semibold tabular-nums',
                    item.pageIndex + 1 >= item.totalPages ? 'text-complete' : 'text-accent'
                  )
                "
              >
                {{ localPercent(item) }}%
              </span>
            </div>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>
