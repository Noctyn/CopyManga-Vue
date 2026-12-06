<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { BookMarked, Trash2, BookOpen, Compass, RefreshCw, LogIn, Search, X } from 'lucide-vue-next';
import { describeApiError, fetchAllBookshelf, toggleBookshelfCollect } from '@/services/api';
import type { BookshelfItem } from '@/services/types';
import { useAuthStore } from '@/stores/auth';
import { useUiStore } from '@/stores/ui';
import { usePageTitle } from '@/composables/usePageTitle';
import { confirmDialog } from '@/composables/useConfirm';
import { toast } from '@/composables/useToast';
import MangaCardSkeleton from '@/components/manga/MangaCardSkeleton.vue';
import SmartImage from '@/components/ui/SmartImage.vue';
import UiEmptyState from '@/components/ui/UiEmptyState.vue';
import { cn } from '@/lib/utils';

usePageTitle('我的书架');

const auth = useAuthStore();
const ui = useUiStore();

const items = ref<BookshelfItem[]>([]);
const loading = ref(true);
const error = ref<string | null>(null);
const keyword = ref('');
const sortMode = ref<'default' | 'name' | 'reading'>('default');

const targetAttr = computed(() => (ui.openInNewTab ? '_blank' : undefined));
const relAttr = computed(() => (ui.openInNewTab ? 'noopener noreferrer' : undefined));

async function load() {
  loading.value = true;
  error.value = null;
  try {
    const res = await fetchAllBookshelf();
    items.value = res.list;
  } catch (err: unknown) {
    error.value = describeApiError(err, '加载书架失败');
  } finally {
    loading.value = false;
  }
}

watch(
  () => auth.isAuthenticated,
  (authed) => {
    if (authed) void load();
    else loading.value = false;
  },
  { immediate: true }
);

async function handleRemove(comicId: string, comicName: string) {
  const ok = await confirmDialog({
    title: '从书架移除',
    message: `确定要将《${comicName}》从书架中移除吗？`,
    confirmText: '移除',
    danger: true
  });
  if (!ok) return;

  const index = items.value.findIndex((item) => item.comic.uuid === comicId);
  if (index === -1) return;
  const removed = items.value[index];
  items.value = items.value.filter((item) => item.comic.uuid !== comicId);

  try {
    await toggleBookshelfCollect(comicId, false);
    toast.success('已从书架移除');
  } catch (err: unknown) {
    if (!items.value.some((item) => item.comic.uuid === comicId)) {
      const restored = [...items.value];
      restored.splice(Math.min(index, restored.length), 0, removed);
      items.value = restored;
    }
    toast.error(describeApiError(err, '移除失败，请重试'));
  }
}

const visibleItems = computed(() => {
  const q = keyword.value.trim().toLowerCase();
  const filtered = q
    ? items.value.filter((item) => {
        const name = item.comic.name.toLowerCase();
        const authors = item.comic.author?.map((a) => a.name.toLowerCase()).join(' ') ?? '';
        return name.includes(q) || authors.includes(q);
      })
    : items.value;

  if (sortMode.value === 'name') {
    return [...filtered].sort((a, b) => a.comic.name.localeCompare(b.comic.name, 'zh-Hans-CN'));
  }
  if (sortMode.value === 'reading') {
    return [...filtered].sort(
      (a, b) => Number(Boolean(b.last_browse)) - Number(Boolean(a.last_browse))
    );
  }
  return filtered;
});
</script>

<template>
  <div class="space-y-6">
    <div
      class="panel flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"
    >
      <div>
        <h1 class="flex items-center gap-2 text-title font-bold tracking-tight text-ink">
          <BookMarked class="h-5 w-5 text-accent" />
          <span>我的书架</span>
          <span
            v-if="auth.user"
            class="max-w-32 truncate rounded bg-accent-soft px-1.5 py-0.5 text-micro font-medium text-accent"
          >
            {{ auth.user.nickname || auth.user.username }}
          </span>
        </h1>
        <p class="mt-1 text-caption text-ink-3">
          {{ auth.isAuthenticated ? '与 CopyManga 账号云端同步的追更书目' : '登录后即可同步你的收藏' }}
        </p>
      </div>

      <div class="flex items-center gap-2.5">
        <span v-if="items.length > 0" class="text-caption tabular-nums text-ink-3">
          {{ items.length }} 部收藏
        </span>
        <button
          type="button"
          :disabled="loading || !auth.isAuthenticated"
          class="flex h-8.5 items-center gap-1.5 rounded-lg border border-line bg-elevated px-3 text-caption text-ink-2 transition hover:border-line-strong hover:text-ink disabled:opacity-40"
          @click="load"
        >
          <RefreshCw :class="cn('h-3 w-3', loading && 'animate-spin')" />
          刷新
        </button>
      </div>
    </div>

    <div
      v-if="auth.isAuthenticated && items.length > 0"
      class="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between"
    >
      <div class="relative w-full sm:w-64">
        <Search
          class="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-3"
        />
        <input
          v-model="keyword"
          placeholder="搜索书名或作者"
          class="h-9 w-full rounded-lg border border-line bg-surface pl-9 pr-8 text-caption text-ink transition placeholder:text-ink-3 focus:border-accent/60"
        />
        <button
          v-if="keyword"
          type="button"
          aria-label="清空搜索"
          class="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-ink-3 hover:text-ink"
          @click="keyword = ''"
        >
          <X class="h-3 w-3" />
        </button>
      </div>

      <div class="flex items-center gap-1 rounded-lg border border-line bg-elevated p-0.5 text-caption">
        <button
          v-for="opt in [
            { id: 'default' as const, label: '默认' },
            { id: 'name' as const, label: '按名称' },
            { id: 'reading' as const, label: '有进度优先' }
          ]"
          :key="opt.id"
          type="button"
          :class="
            cn(
              'rounded-md px-2.5 py-1.5 transition',
              sortMode === opt.id
                ? 'bg-surface font-medium text-accent'
                : 'text-ink-3 hover:text-ink-2'
            )
          "
          @click="sortMode = opt.id"
        >
          {{ opt.label }}
        </button>
      </div>
    </div>

    <UiEmptyState
      v-if="!auth.isAuthenticated"
      title="登录后查看云端书架"
      description="同步你的收藏、阅读进度与评论记录"
    >
      <template #icon><LogIn class="h-6 w-6" /></template>
      <template #action>
        <button
          type="button"
          class="rounded-xl bg-accent px-4 py-2 text-caption font-semibold text-on-accent transition hover:bg-accent-hi"
          @click="ui.loginModalOpen = true"
        >
          立即登录
        </button>
      </template>
    </UiEmptyState>

    <MangaCardSkeleton v-else-if="loading" :count="6" mode="card" />

    <UiEmptyState v-else-if="error" title="书架加载失败" :description="error">
      <template #icon><BookMarked class="h-6 w-6" /></template>
      <template #action>
        <button
          type="button"
          class="rounded-xl bg-accent px-4 py-2 text-caption font-semibold text-on-accent"
          @click="load"
        >
          重试
        </button>
      </template>
    </UiEmptyState>

    <UiEmptyState
      v-else-if="items.length === 0"
      title="书架空空如也"
      description="去发现页面收藏喜欢的漫画吧"
    >
      <template #icon><BookOpen class="h-6 w-6" /></template>
      <template #action>
        <RouterLink
          to="/comics"
          class="flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-caption font-semibold text-on-accent"
        >
          <Compass class="h-3.5 w-3.5" />
          浏览发现
        </RouterLink>
      </template>
    </UiEmptyState>

    <UiEmptyState
      v-else-if="visibleItems.length === 0"
      title="没有匹配的收藏"
      :description="`书架里没有与「${keyword.trim()}」相关的作品`"
    >
      <template #icon><Search class="h-6 w-6" /></template>
      <template #action>
        <button
          type="button"
          class="rounded-xl bg-accent px-4 py-2 text-caption font-semibold text-on-accent"
          @click="keyword = ''"
        >
          清空搜索
        </button>
      </template>
    </UiEmptyState>

    <div v-else class="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-6">
      <div
        v-for="(item, idx) in visibleItems"
        :key="item.uuid"
        class="group relative flex h-full flex-col overflow-hidden rounded-xl border border-line bg-surface transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-accent/55"
      >
        <RouterLink
          :to="`/comic/${item.comic.path_word}`"
          :target="targetAttr"
          :rel="relAttr"
          class="relative block aspect-[3/4] overflow-hidden bg-elevated"
        >
          <SmartImage
            :src="item.comic.cover"
            :alt="item.comic.name"
            :eager="idx < 6"
            wrapper-class="h-full w-full"
            img-class="transition-transform duration-500 group-hover:scale-[1.03]"
          />
        </RouterLink>

        <button
          type="button"
          aria-label="从书架移除"
          class="absolute right-2 top-2 z-10 rounded-md bg-black/70 p-1.5 text-white opacity-0 ring-1 ring-white/15 backdrop-blur-sm transition hover:bg-danger focus:opacity-100 group-hover:opacity-100"
          @click="handleRemove(item.comic.uuid, item.comic.name)"
        >
          <Trash2 class="h-3.5 w-3.5" />
        </button>

        <div class="flex flex-1 flex-col p-2.5">
          <RouterLink
            :to="`/comic/${item.comic.path_word}`"
            :target="targetAttr"
            :rel="relAttr"
            class="line-clamp-1 text-small font-medium text-ink transition-colors hover:text-accent"
            :title="item.comic.name"
          >
            {{ item.comic.name }}
          </RouterLink>
          <p class="mt-1 truncate text-caption text-ink-3">
            {{ item.comic.author.map((a) => a.name).join(' / ') || '未知作者' }}
          </p>
          <p v-if="item.last_browse" class="mt-auto truncate pt-1.5 text-micro font-medium text-accent">
            看到 {{ item.last_browse.chapter_name }}
          </p>
        </div>
      </div>
    </div>
  </div>
</template>
