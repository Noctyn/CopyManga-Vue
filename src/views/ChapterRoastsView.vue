<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  MessageSquareQuote,
  ArrowLeft,
  BookOpen,
  RefreshCw,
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
import UiButton from '@/components/ui/UiButton.vue';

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
  <div class="mx-auto max-w-4xl space-y-6">
    <!-- Header -->
    <div class="flex flex-wrap items-center justify-between gap-4">
      <div class="flex min-w-0 items-center gap-3.5">
        <button
          type="button"
          aria-label="返回"
          class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink-2 transition hover:border-accent/40 hover:text-accent"
          @click="router.back()"
        >
          <ArrowLeft class="h-4 w-4" />
        </button>
        <div class="min-w-0">
          <p class="text-[10px] font-semibold tracking-[0.18em] text-accent uppercase">Chapter roasts</p>
          <h1 class="mt-0.5 truncate text-xl font-extrabold tracking-tight text-ink sm:text-2xl">
            《{{ comicDetail?.name || pathWord }}》
          </h1>
          <div class="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-ink-3">
            <span class="rounded-full bg-accent-soft px-2.5 py-0.5 font-medium text-accent">
              {{ currentChapter?.name || '当前话' }}
            </span>
            <span class="tabular-nums">共 {{ total }} 条吐槽</span>
          </div>
        </div>
      </div>

      <div class="flex shrink-0 items-center gap-2">
        <UiButton variant="soft" size="sm" :loading="loading" @click="retry">
          <RefreshCw v-if="!loading" class="h-3.5 w-3.5" />
          刷新
        </UiButton>
        <RouterLink
          :to="`/comic/${pathWord}/chapter/${uuid}`"
          class="inline-flex h-8 items-center gap-1.5 rounded-full bg-accent px-4 text-xs font-semibold text-on-accent shadow-glow-sm transition hover:bg-accent-hi"
        >
          <BookOpen class="h-3.5 w-3.5" />
          阅读本话
        </RouterLink>
      </div>
    </div>

    <!-- Notice pill -->
    <div class="flex items-start gap-2.5 rounded-2xl border border-hot/20 bg-hot/8 p-4">
      <MessageSquareQuote class="mt-0.5 h-4 w-4 shrink-0 text-hot" />
      <p class="text-xs leading-relaxed text-ink-2">
        官方暂未开放吐槽发布接口，当前仅支持浏览本话讨论。你仍可在漫画详情页参与评论。
      </p>
    </div>

    <!-- Feed -->
    <section class="glass-panel p-5 sm:p-6" aria-label="章节吐槽列表">
      <div v-if="loading" class="divide-y divide-line/60">
        <div v-for="i in 5" :key="i" class="flex items-start gap-3.5 py-5 first:pt-0">
          <UiSkeleton class-name="h-10 w-10 shrink-0 rounded-full" />
          <div class="flex-1 space-y-2.5">
            <UiSkeleton class-name="h-3 w-28 rounded" />
            <UiSkeleton class-name="h-3.5 w-full rounded" />
            <UiSkeleton class-name="h-3.5 w-2/3 rounded" />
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
          <UiButton variant="primary" size="sm" @click="retry">重试</UiButton>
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

      <div v-else class="divide-y divide-line/60">
        <article
          v-for="roast in roasts"
          :key="roast.id"
          class="flex items-start gap-3.5 py-5 first:pt-0"
        >
          <UiAvatar
            :src="roast.user_avatar"
            :name="roast.user_name"
            class-name="mt-0.5 h-10 w-10 shrink-0 ring-1 ring-line"
          />
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="truncate text-xs font-bold text-ink">{{ roast.user_name || '漫友' }}</span>
              <span class="shrink-0 text-[11px] tabular-nums text-ink-3">{{ roast.create_at }}</span>
            </div>
            <p class="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-ink">
              {{ roast.comment }}
            </p>
          </div>
        </article>
      </div>

      <div v-if="!loading && !error && roasts.length > 0" class="pt-4 text-center">
        <UiButton
          v-if="roasts.length < total"
          variant="soft"
          :loading="loadingMore"
          @click="loadMore"
        >
          {{ loadingMore ? '加载中…' : `加载更多（${roasts.length}/${total}）` }}
        </UiButton>
        <p v-else class="text-xs text-ink-3">已显示全部 {{ total }} 条吐槽</p>
      </div>
    </section>
  </div>
</template>
