<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import {
  History,
  Cloud,
  HardDrive,
  Trash2,
  BookOpen,
  Compass,
  ArrowRight,
  RefreshCw,
  User,
  LogIn,
  Search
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
  <div class="space-y-6">
    <div class="panel overflow-hidden">
      <div
        class="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"
      >
        <div>
          <h1 class="flex items-center gap-2 text-title font-bold tracking-tight text-ink">
            <History class="h-5 w-5 text-accent" />
            <span>阅读历史</span>
            <span
              v-if="auth.user"
              class="max-w-32 truncate rounded bg-accent-soft px-1.5 py-0.5 text-micro font-medium text-accent"
            >
              {{ auth.user.nickname || auth.user.username }}
            </span>
          </h1>
          <p class="mt-1 text-caption text-ink-3">云端同步记录与本地精确页码断点</p>
        </div>

        <div class="flex items-center gap-2.5">
          <template v-if="tab === 'cloud' && auth.isAuthenticated">
            <button
              type="button"
              :disabled="cloudLoading"
              class="flex h-8.5 items-center gap-1.5 rounded-lg border border-line bg-elevated px-3 text-caption text-ink-2 transition hover:border-line-strong hover:text-ink disabled:opacity-40"
              @click="loadCloud"
            >
              <RefreshCw :class="cn('h-3 w-3', cloudLoading && 'animate-spin')" />
              刷新
            </button>
            <button
              v-if="cloudItems.length > 0"
              type="button"
              class="flex h-8.5 items-center gap-1.5 rounded-lg border border-danger/30 px-3 text-caption text-danger transition hover:bg-danger/10"
              @click="clearCloud"
            >
              <Trash2 class="h-3 w-3" />
              清空
            </button>
          </template>
          <button
            v-if="tab === 'local' && historyStore.recentList.length > 0"
            type="button"
            class="flex h-8.5 items-center gap-1.5 rounded-lg border border-danger/30 px-3 text-caption text-danger transition hover:bg-danger/10"
            @click="clearLocal"
          >
            <Trash2 class="h-3 w-3" />
            清空本地
          </button>
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-2 border-t border-line px-4 py-2.5">
        <button
          type="button"
          :class="
            cn(
              'flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-caption font-medium transition',
              tab === 'cloud'
                ? 'bg-accent-soft text-accent'
                : 'text-ink-3 hover:bg-elevated hover:text-ink-2'
            )
          "
          @click="tab = 'cloud'"
        >
          <Cloud class="h-3.5 w-3.5" />
          云端记录
          <span class="tabular-nums opacity-75">{{ cloudItems.length }}</span>
        </button>

        <button
          type="button"
          :class="
            cn(
              'flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-caption font-medium transition',
              tab === 'local'
                ? 'bg-accent-soft text-accent'
                : 'text-ink-3 hover:bg-elevated hover:text-ink-2'
            )
          "
          @click="tab = 'local'"
        >
          <HardDrive class="h-3.5 w-3.5" />
          本地断点
          <span class="tabular-nums opacity-75">{{ historyStore.recentList.length }}</span>
        </button>

        <div class="ml-auto flex items-center gap-2">
          <div class="relative w-40 sm:w-52">
            <Search
              class="pointer-events-none absolute left-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-ink-3"
            />
            <input
              v-model="keyword"
              placeholder="搜索书名"
              aria-label="搜索历史记录"
              class="h-8 w-full rounded-lg border border-line bg-elevated pl-7.5 pr-2 text-caption text-ink transition placeholder:text-ink-3 focus:border-accent/60"
            />
          </div>

          <div
            v-if="tab === 'local'"
            class="flex rounded-lg border border-line bg-elevated p-0.5 text-micro"
          >
            <button
              v-for="opt in [
                { id: 'recent' as const, label: '最近' },
                { id: 'name' as const, label: '名称' }
              ]"
              :key="opt.id"
              type="button"
              :class="
                cn(
                  'rounded-md px-2 py-1 transition',
                  localSort === opt.id
                    ? 'bg-surface font-medium text-accent'
                    : 'text-ink-3 hover:text-ink-2'
                )
              "
              @click="localSort = opt.id"
            >
              {{ opt.label }}
            </button>
          </div>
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
          <button
            type="button"
            class="rounded-xl bg-accent px-4 py-2 text-caption font-semibold text-on-accent"
            @click="ui.loginModalOpen = true"
          >
            立即登录
          </button>
        </template>
      </UiEmptyState>

      <div v-else-if="cloudLoading" class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div
          v-for="i in 6"
          :key="i"
          class="flex items-center gap-3 rounded-xl border border-line bg-surface p-3"
        >
          <UiSkeleton class-name="aspect-[3/4] w-20 shrink-0 rounded-lg" />
          <div class="flex-1 space-y-2">
            <UiSkeleton class-name="h-4 w-3/5 rounded" />
            <UiSkeleton class-name="h-3 w-1/3 rounded" />
          </div>
        </div>
      </div>

      <UiEmptyState v-else-if="cloudError" title="云端历史加载失败" :description="cloudError">
        <template #icon><Cloud class="h-6 w-6" /></template>
        <template #action>
          <button
            type="button"
            class="rounded-xl bg-accent px-4 py-2 text-caption font-semibold text-on-accent"
            @click="loadCloud"
          >
            重试
          </button>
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
            class="flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-caption font-semibold text-on-accent"
          >
            <Compass class="h-3.5 w-3.5" />
            浏览发现
          </RouterLink>
          <button
            v-else
            type="button"
            class="rounded-xl bg-accent px-4 py-2 text-caption font-semibold text-on-accent"
            @click="keyword = ''"
          >
            清空搜索
          </button>
        </template>
      </UiEmptyState>

      <div v-else class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div
          v-for="item in filteredCloud"
          :key="item.id"
          class="group flex items-center gap-3 rounded-xl border border-line bg-surface p-3 transition-colors hover:border-accent/55"
        >
          <RouterLink
            :to="`/comic/${item.comic.path_word}/chapter/${item.last_chapter_id}`"
            :target="targetAttr"
            :rel="relAttr"
            :aria-label="`继续阅读 ${item.comic.name}`"
            class="shrink-0 overflow-hidden rounded-lg"
          >
            <SmartImage
              :src="item.comic.cover"
              :alt="item.comic.name"
              wrapper-class="aspect-[3/4] w-20 rounded-lg"
              img-class="transition-transform duration-500 group-hover:scale-105"
            />
          </RouterLink>

          <div class="min-w-0 flex-1">
            <RouterLink
              :to="`/comic/${item.comic.path_word}/chapter/${item.last_chapter_id}`"
              :target="targetAttr"
              :rel="relAttr"
              class="block truncate text-small font-semibold text-ink transition-colors group-hover:text-accent"
            >
              {{ item.comic.name }}
            </RouterLink>
            <p
              v-if="item.comic.author?.length > 0"
              class="mt-1 flex items-center gap-1 truncate text-caption text-ink-3"
            >
              <User class="h-3 w-3 shrink-0" />
              {{ item.comic.author.map((a) => a.name).join(' / ') }}
            </p>
            <p class="mt-1.5 line-clamp-2 text-caption leading-snug text-accent">
              看到 {{ item.last_chapter_name || '最新章节' }}
            </p>
          </div>

          <RouterLink
            :to="`/comic/${item.comic.path_word}/chapter/${item.last_chapter_id}`"
            :target="targetAttr"
            :rel="relAttr"
            aria-label="继续阅读"
            class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-elevated text-ink-3 transition group-hover:border-accent group-hover:bg-accent group-hover:text-on-accent"
          >
            <ArrowRight class="h-3.5 w-3.5" />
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
            class="flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-caption font-semibold text-on-accent"
          >
            <Compass class="h-3.5 w-3.5" />
            去阅读
          </RouterLink>
          <button
            v-else
            type="button"
            class="rounded-xl bg-accent px-4 py-2 text-caption font-semibold text-on-accent"
            @click="keyword = ''"
          >
            清空搜索
          </button>
        </template>
      </UiEmptyState>

      <div v-else class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div
          v-for="item in filteredLocal"
          :key="item.path_word"
          class="group flex items-center gap-3 rounded-xl border border-line bg-surface p-3 transition-colors hover:border-accent/55"
        >
          <RouterLink
            :to="`/comic/${item.path_word}/chapter/${item.chapterId}`"
            :target="targetAttr"
            :rel="relAttr"
            :aria-label="`继续阅读 ${item.comicName}`"
            class="shrink-0 overflow-hidden rounded-lg"
          >
            <SmartImage
              :src="item.cover"
              :alt="item.comicName"
              wrapper-class="aspect-[3/4] w-20 rounded-lg"
              img-class="transition-transform duration-500 group-hover:scale-105"
            />
          </RouterLink>

          <div class="min-w-0 flex-1">
            <div class="flex items-center justify-between gap-1">
              <RouterLink
                :to="`/comic/${item.path_word}/chapter/${item.chapterId}`"
                :target="targetAttr"
                :rel="relAttr"
                class="truncate text-small font-semibold text-ink transition-colors group-hover:text-accent"
              >
                {{ item.comicName }}
              </RouterLink>
              <button
                type="button"
                aria-label="删除记录"
                class="shrink-0 rounded-md p-1 text-ink-3 transition hover:bg-danger/10 hover:text-danger"
                @click="historyStore.removeEntry(item.path_word)"
              >
                <Trash2 class="h-3.5 w-3.5" />
              </button>
            </div>

            <p class="mt-1 truncate text-caption text-accent">{{ item.chapterName }}</p>
            <p class="mt-0.5 text-micro tabular-nums text-ink-3">
              第 {{ item.pageIndex + 1 }} / {{ item.totalPages }} 页
            </p>

            <div class="mt-2 h-1.5 overflow-hidden rounded-full bg-elevated">
              <div
                :class="
                  cn(
                    'h-full rounded-full transition-[width] duration-500',
                    item.pageIndex + 1 >= item.totalPages ? 'bg-complete' : 'bg-accent'
                  )
                "
                :style="{
                  width: `${Math.min(100, Math.round(((item.pageIndex + 1) / Math.max(1, item.totalPages)) * 100))}%`
                }"
              />
            </div>

            <div class="mt-1.5 flex items-center justify-between text-micro">
              <span class="text-ink-3">{{ formatRelativeTime(item.updatedAt, now) }}</span>
              <span
                :class="
                  cn(
                    'font-medium tabular-nums',
                    item.pageIndex + 1 >= item.totalPages ? 'text-complete' : 'text-accent'
                  )
                "
              >
                {{
                  Math.min(
                    100,
                    Math.round(((item.pageIndex + 1) / Math.max(1, item.totalPages)) * 100)
                  )
                }}%
              </span>
            </div>
          </div>

          <RouterLink
            :to="`/comic/${item.path_word}/chapter/${item.chapterId}`"
            :target="targetAttr"
            :rel="relAttr"
            aria-label="继续阅读"
            class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-elevated text-ink-3 transition group-hover:border-accent group-hover:bg-accent group-hover:text-on-accent"
          >
            <ArrowRight class="h-3.5 w-3.5" />
          </RouterLink>
        </div>
      </div>
    </template>
  </div>
</template>
