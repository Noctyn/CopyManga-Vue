<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  MessageSquareQuote,
  ArrowLeft,
  BookOpen,
  RefreshCw,
  Clock,
  MessageCircle
} from 'lucide-vue-next';
import {
  describeApiError,
  fetchChapterRoasts,
  fetchComicDetail,
  fetchComicChapters
} from '@/services/api';
import type { RoastItem, ComicDetail, ChapterItem } from '@/services/types';
import { usePageTitle } from '@/composables/usePageTitle';
import { useRetry } from '@/composables/useRetry';
import UiAvatar from '@/components/ui/UiAvatar.vue';
import UiSkeleton from '@/components/ui/UiSkeleton.vue';
import UiEmptyState from '@/components/ui/UiEmptyState.vue';
import { cn } from '@/lib/utils';

const route = useRoute();
const router = useRouter();
const { retryKey, retry } = useRetry();

const pathWord = computed(() => String(route.params.path_word || ''));
const uuid = computed(() => String(route.params.uuid || ''));

const comicDetail = ref<ComicDetail | null>(null);
const currentChapter = ref<ChapterItem | null>(null);
const roasts = ref<RoastItem[]>([]);
const total = ref(0);
const loading = ref(true);
const error = ref<string | null>(null);
const loadingMore = ref(false);

usePageTitle(
  computed(() =>
    `${comicDetail.value?.name || '漫画'} ${currentChapter.value?.name || ''} · 章节吐槽`.trim()
  )
);

let seq = 0;

watch(
  [pathWord, uuid, retryKey],
  async ([pw, chUuid]) => {
    if (!pw || !chUuid) return;
    const mySeq = ++seq;
    loading.value = true;
    error.value = null;
    try {
      const [roastRes, detail, chapters] = await Promise.all([
        fetchChapterRoasts(chUuid, 0, 100),
        fetchComicDetail(pw).catch(() => null),
        fetchComicChapters(pw).catch(() => null)
      ]);
      if (mySeq !== seq) return;
      roasts.value = roastRes.list;
      total.value = roastRes.total;
      if (detail) comicDetail.value = detail;
      if (chapters) {
        const all = [
          ...(chapters.groups.default?.chapters || []),
          ...(chapters.groups.tankobon?.chapters || []),
          ...(chapters.groups.karapeji?.chapters || [])
        ];
        const active = all.find((c) => c.id === chUuid);
        if (active) currentChapter.value = active;
      }
    } catch (err: unknown) {
      if (mySeq !== seq) return;
      error.value = describeApiError(err, '加载章节吐槽失败');
    } finally {
      if (mySeq === seq) loading.value = false;
    }
  },
  { immediate: true }
);

async function loadMore() {
  if (loadingMore.value || !uuid.value || roasts.value.length >= total.value) return;
  loadingMore.value = true;
  try {
    const res = await fetchChapterRoasts(uuid.value, roasts.value.length, 50);
    if (res.list?.length) roasts.value = [...roasts.value, ...res.list];
    total.value = res.total;
  } catch {
    // non-critical
  } finally {
    loadingMore.value = false;
  }
}
</script>

<template>
  <div class="mx-auto max-w-4xl space-y-5">
    <div
      class="panel flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"
    >
      <div class="flex min-w-0 items-center gap-3">
        <button
          type="button"
          aria-label="返回"
          class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line bg-elevated text-ink-3 transition hover:border-line-strong hover:text-ink touch-44"
          @click="router.back()"
        >
          <ArrowLeft class="h-4 w-4" />
        </button>
        <div class="min-w-0">
          <h1 class="flex items-center gap-2 truncate text-lead font-semibold tracking-tight text-ink">
            <MessageSquareQuote class="h-4.5 w-4.5 shrink-0 text-accent" />
            <span class="truncate">《{{ comicDetail?.name || pathWord }}》</span>
            <span
              class="shrink-0 rounded bg-elevated px-1.5 py-0.5 text-micro font-medium text-ink-3"
            >
              {{ currentChapter?.name || '当前话' }}
            </span>
          </h1>
          <p class="mt-1 text-caption tabular-nums text-ink-3">
            共 <span class="font-medium text-ink-2">{{ total }}</span> 条吐槽
          </p>
        </div>
      </div>

      <div class="flex shrink-0 items-center gap-2">
        <button
          type="button"
          :disabled="loading"
          class="flex h-9 items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 text-caption text-ink-2 transition hover:border-line-strong hover:text-ink disabled:opacity-40"
          @click="retry"
        >
          <RefreshCw :class="cn('h-3 w-3', loading && 'animate-spin')" />
          刷新
        </button>
        <RouterLink
          :to="`/comic/${pathWord}/chapter/${uuid}`"
          class="flex h-9 items-center gap-1.5 rounded-lg bg-accent px-3.5 text-caption font-semibold text-on-accent transition hover:bg-accent-hi"
        >
          <BookOpen class="h-3.5 w-3.5" />
          阅读本话
        </RouterLink>
      </div>
    </div>

    <div class="panel flex items-start gap-2.5 p-4">
      <MessageSquareQuote class="mt-0.5 h-4 w-4 shrink-0 text-hot" />
      <p class="text-caption leading-relaxed text-ink-3">
        官方暂未开放吐槽发布接口，当前仅支持浏览本话讨论。你仍可在漫画详情页参与评论。
      </p>
    </div>

    <div class="panel p-5 sm:p-6">
      <h2 class="mb-3 border-b border-line pb-3 text-caption font-semibold text-ink">
        全部吐槽 · {{ total }}
      </h2>

      <div v-if="loading" class="space-y-2.5">
        <div
          v-for="i in 6"
          :key="i"
          class="flex items-start gap-3 rounded-xl border border-line p-3.5"
        >
          <UiSkeleton class-name="h-9 w-9 shrink-0 rounded-full" />
          <div class="flex-1 space-y-2">
            <UiSkeleton class-name="h-3 w-28 rounded" />
            <UiSkeleton class-name="h-3 w-full rounded" />
          </div>
        </div>
      </div>

      <UiEmptyState
        v-else-if="error"
        title="吐槽加载失败"
        :description="error"
        class-name="py-12"
      >
        <template #icon><MessageCircle class="h-5 w-5" /></template>
        <template #action>
          <button
            type="button"
            class="rounded-lg bg-elevated px-3 py-1.5 text-caption text-ink-2"
            @click="retry"
          >
            重试
          </button>
        </template>
      </UiEmptyState>

      <UiEmptyState
        v-else-if="roasts.length === 0"
        title="暂无本话吐槽"
        description="来抢第一张沙发吧"
        class-name="py-12"
      >
        <template #icon><MessageCircle class="h-5 w-5" /></template>
      </UiEmptyState>

      <div v-else class="space-y-2.5">
        <div
          v-for="roast in roasts"
          :key="roast.id"
          class="flex items-start gap-3 rounded-xl border border-line bg-elevated/40 p-3.5 transition hover:border-line-strong"
        >
          <UiAvatar :src="roast.user_avatar" :name="roast.user_name" class-name="mt-0.5 h-9 w-9" />
          <div class="min-w-0 flex-1">
            <div class="flex items-center justify-between gap-2">
              <span class="truncate text-caption font-semibold text-ink">
                {{ roast.user_name }}
              </span>
              <span class="flex shrink-0 items-center gap-1 text-micro text-ink-3">
                <Clock class="h-3 w-3" />
                {{ roast.create_at }}
              </span>
            </div>
            <p class="mt-1 whitespace-pre-wrap break-words text-caption leading-relaxed text-ink-2">
              {{ roast.comment }}
            </p>
          </div>
        </div>
      </div>

      <div v-if="!loading && !error && roasts.length > 0" class="pt-4 text-center">
        <button
          v-if="roasts.length < total"
          type="button"
          :disabled="loadingMore"
          class="rounded-lg border border-line px-4 py-2 text-caption text-ink-2 transition hover:border-line-strong hover:text-ink disabled:opacity-50"
          @click="loadMore"
        >
          {{ loadingMore ? '加载中…' : `加载更多（${roasts.length}/${total}）` }}
        </button>
        <p v-else class="text-micro text-ink-3">已显示全部 {{ total }} 条吐槽</p>
      </div>
    </div>
  </div>
</template>
