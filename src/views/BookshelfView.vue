<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { BookMarked, Trash2, BookOpen, Compass, RefreshCw, LogIn, Search, X, Play } from 'lucide-vue-next';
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
import UiButton from '@/components/ui/UiButton.vue';
import PageHeader from '@/components/ui/PageHeader.vue';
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
  <div class="space-y-8">
    <PageHeader
      title="我的书架"
      eyebrow="My library"
      :count="auth.isAuthenticated && items.length > 0 ? items.length : undefined"
      :description="
        auth.isAuthenticated
          ? `${auth.user?.nickname || auth.user?.username ? `${auth.user.nickname || auth.user.username} · ` : ''}与 CopyManga 账号云端同步的追更书目`
          : '登录后即可同步你的收藏'
      "
    >
      <template #icon><BookMarked class="h-5 w-5" /></template>
      <template #actions>
        <UiButton
          variant="soft"
          size="sm"
          :loading="loading && auth.isAuthenticated"
          :disabled="!auth.isAuthenticated"
          @click="load"
        >
          <RefreshCw v-if="!loading" class="h-3.5 w-3.5" />
          刷新书架
        </UiButton>
      </template>
    </PageHeader>

    <div
      v-if="auth.isAuthenticated && items.length > 0"
      class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
    >
      <div class="relative w-full sm:w-72">
        <Search
          class="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3"
        />
        <input
          v-model="keyword"
          placeholder="搜索书名或作者"
          aria-label="搜索书架"
          class="input-base h-10 rounded-full pl-10 pr-9 text-xs"
        />
        <button
          v-if="keyword"
          type="button"
          aria-label="清空搜索"
          class="absolute right-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-ink-3 hover:bg-elevated hover:text-ink"
          @click="keyword = ''"
        >
          <X class="h-3 w-3" />
        </button>
      </div>

      <div class="flex w-fit items-center gap-1 rounded-full border border-line bg-elevated p-1 text-xs">
        <button
          v-for="opt in [
            { id: 'default' as const, label: '默认排序' },
            { id: 'name' as const, label: '按名称' },
            { id: 'reading' as const, label: '有进度优先' }
          ]"
          :key="opt.id"
          type="button"
          :class="
            cn(
              'rounded-full px-3 py-1.5 font-medium transition-all',
              sortMode === opt.id
                ? 'bg-surface text-accent shadow-xs'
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
      class-name="py-20"
    >
      <template #icon><LogIn class="h-6 w-6" /></template>
      <template #action>
        <UiButton variant="primary" @click="ui.loginModalOpen = true">立即登录</UiButton>
      </template>
    </UiEmptyState>

    <MangaCardSkeleton v-else-if="loading" :count="12" mode="card" />

    <UiEmptyState v-else-if="error" title="书架加载失败" :description="error">
      <template #icon><BookMarked class="h-6 w-6" /></template>
      <template #action>
        <UiButton variant="primary" @click="load">重试</UiButton>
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
          class="inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-xs font-semibold text-on-accent transition hover:bg-accent-hi"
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
        <UiButton variant="primary" @click="keyword = ''">清空搜索</UiButton>
      </template>
    </UiEmptyState>

    <div v-else class="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(var(--card-min,104px),1fr))] sm:gap-4 sm:[--card-min:124px]">
      <div
        v-for="(item, idx) in visibleItems"
        :key="item.uuid"
        class="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-surface transition-all duration-200 hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-glow-sm"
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
            img-class="transition-transform duration-500 group-hover:scale-[1.04]"
          />
        </RouterLink>

        <button
          type="button"
          aria-label="从书架移除"
          class="absolute right-2 top-2 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white ring-1 ring-white/15 backdrop-blur-xl transition hover:bg-danger focus-visible:bg-danger md:opacity-85 md:hover:opacity-100"
          @click="handleRemove(item.comic.uuid, item.comic.name)"
        >
          <Trash2 class="h-3.5 w-3.5" />
        </button>

        <div class="flex flex-1 flex-col gap-1.5 p-3">
          <RouterLink
            :to="`/comic/${item.comic.path_word}`"
            :target="targetAttr"
            :rel="relAttr"
            class="line-clamp-1 text-[13px] font-semibold text-ink transition-colors hover:text-accent"
            :title="item.comic.name"
          >
            {{ item.comic.name }}
          </RouterLink>
          <p class="truncate text-[11px] text-ink-3">
            {{ item.comic.author.map((a) => a.name).join(' / ') || '未知作者' }}
          </p>

          <template v-if="item.last_browse">
            <p class="mt-0.5 truncate text-[11px] font-medium text-accent">
              {{ item.last_browse.chapter_name }}
            </p>
            <RouterLink
              v-if="item.last_browse.chapter_uuid"
              :to="`/comic/${item.comic.path_word}/chapter/${item.last_browse.chapter_uuid}`"
              :target="targetAttr"
              :rel="relAttr"
              class="mt-auto inline-flex w-fit items-center gap-1 rounded-full bg-accent-soft px-2.5 py-1 text-[11px] font-semibold text-accent transition hover:bg-accent hover:text-on-accent"
            >
              <Play class="h-2.5 w-2.5 fill-current" />
              继续阅读
            </RouterLink>
          </template>
          <div v-else class="mt-auto pt-0.5 text-[11px] text-ink-3/70">未开始阅读</div>
        </div>
      </div>
    </div>
  </div>
</template>
