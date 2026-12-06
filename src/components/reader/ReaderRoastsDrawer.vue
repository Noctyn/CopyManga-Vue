<script setup lang="ts">
import { ref, watch } from 'vue';
import {
  MessageSquareQuote,
  X,
  RefreshCw,
  ExternalLink,
  MessageCircle,
  Clock
} from 'lucide-vue-next';
import { fetchChapterRoasts } from '@/services/api';
import type { RoastItem } from '@/services/types';
import UiAvatar from '@/components/ui/UiAvatar.vue';
import UiSkeleton from '@/components/ui/UiSkeleton.vue';
import { cn } from '@/lib/utils';

const props = defineProps<{
  open: boolean;
  chapterUuid: string;
  chapterName: string;
  comicName: string;
  pathWord: string;
}>();

const emit = defineEmits<{
  close: [];
  mouseenter: [];
  mouseleave: [];
}>();

const roasts = ref<RoastItem[]>([]);
const total = ref(0);
const loading = ref(true);
const error = ref<string | null>(null);
const loadingMore = ref(false);

async function load() {
  if (!props.chapterUuid) return;
  loading.value = true;
  error.value = null;
  try {
    const res = await fetchChapterRoasts(props.chapterUuid, 0, 100);
    roasts.value = res.list;
    total.value = res.total;
  } catch (err: unknown) {
    error.value = err instanceof Error ? err.message : '加载吐槽失败';
  } finally {
    loading.value = false;
  }
}

watch(
  () => [props.open, props.chapterUuid] as const,
  ([isOpen]) => {
    if (isOpen) void load();
  }
);

async function loadMore() {
  if (loadingMore.value || !props.chapterUuid || roasts.value.length >= total.value) return;
  loadingMore.value = true;
  try {
    const res = await fetchChapterRoasts(props.chapterUuid, roasts.value.length, 50);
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
  <aside
    :aria-hidden="!open"
    :inert="!open"
    :class="
      cn(
        'roasts-drawer fixed inset-y-0 right-0 z-50 flex w-72 flex-col border-l border-media-ink/10 bg-reader-surface text-media-ink shadow-panel transition-transform duration-300 ease-out sm:w-80',
        open ? 'translate-x-0' : 'pointer-events-none translate-x-full'
      )
    "
    @mouseenter="emit('mouseenter')"
    @mouseleave="emit('mouseleave')"
    @wheel.stop
  >
    <div class="flex items-center justify-between gap-2 border-b border-media-ink/10 p-3.5">
      <div class="min-w-0">
        <h2 class="flex items-center gap-1.5 truncate text-caption font-semibold text-media-ink">
          <MessageSquareQuote class="h-3.5 w-3.5 shrink-0 text-accent" />
          <span>章节吐槽</span>
          <span
            class="rounded bg-media-ink/10 px-1 py-0.5 text-micro font-medium tabular-nums text-media-ink/70"
          >
            {{ total }}
          </span>
        </h2>
        <p class="mt-0.5 truncate text-micro text-media-ink/55">
          {{ comicName ? `${comicName} · ` : '' }}{{ chapterName }}
        </p>
      </div>

      <div class="flex shrink-0 items-center gap-0.5">
        <button
          type="button"
          :disabled="loading"
          aria-label="刷新吐槽"
          class="rounded-md p-1.5 text-media-ink/60 transition hover:bg-media-ink/10 hover:text-media-ink"
          @click="load"
        >
          <RefreshCw :class="cn('h-3.5 w-3.5', loading && 'animate-spin')" />
        </button>
        <RouterLink
          :to="`/comic/${pathWord}/chapter/${chapterUuid}/roasts`"
          aria-label="打开独立吐槽页"
          class="rounded-md p-1.5 text-media-ink/60 transition hover:bg-media-ink/10 hover:text-accent"
        >
          <ExternalLink class="h-3.5 w-3.5" />
        </RouterLink>
        <button
          type="button"
          aria-label="关闭"
          class="rounded-md p-1.5 text-media-ink/60 transition hover:bg-media-ink/10 hover:text-media-ink"
          @click="emit('close')"
        >
          <X class="h-3.5 w-3.5" />
        </button>
      </div>
    </div>

    <div class="flex-1 space-y-2 overflow-y-auto p-3.5 custom-scroll">
      <template v-if="loading">
        <div
          v-for="i in 6"
          :key="i"
          class="flex gap-2.5 rounded-xl border border-media-ink/10 bg-media-ink/5 p-2.5"
        >
          <UiSkeleton class-name="h-7 w-7 shrink-0 rounded-full" />
          <div class="flex-1 space-y-1.5">
            <UiSkeleton class-name="h-2.5 w-20 rounded" />
            <UiSkeleton class-name="h-2.5 w-4/5 rounded" />
          </div>
        </div>
      </template>

      <div v-else-if="error" class="flex flex-col items-center gap-2 py-16 text-center">
        <p class="text-caption text-danger">{{ error }}</p>
        <button
          type="button"
          class="rounded-lg bg-media-ink/10 px-3 py-1.5 text-micro text-media-ink/80"
          @click="load"
        >
          重试
        </button>
      </div>

      <div
        v-else-if="roasts.length === 0"
        class="flex flex-col items-center gap-2 py-24 text-center text-media-ink/55"
      >
        <MessageCircle class="h-8 w-8 opacity-40" />
        <p class="text-caption">本话还没有吐槽</p>
      </div>

      <template v-else>
        <div
          v-for="roast in roasts"
          :key="roast.id"
          class="flex items-start gap-2.5 rounded-xl border border-media-ink/10 bg-media-ink/[0.04] p-2.5"
        >
          <UiAvatar
            :src="roast.user_avatar"
            :name="roast.user_name"
            class-name="mt-0.5 h-7 w-7"
          />
          <div class="min-w-0 flex-1 space-y-1">
            <div class="flex items-center justify-between gap-2">
              <span class="truncate text-caption font-medium text-media-ink/85">
                {{ roast.user_name }}
              </span>
              <span class="flex shrink-0 items-center gap-0.5 text-micro text-media-ink/50">
                <Clock class="h-2.5 w-2.5" />
                {{ roast.create_at }}
              </span>
            </div>
            <p class="whitespace-pre-wrap break-words text-caption leading-relaxed text-media-ink/75">
              {{ roast.comment }}
            </p>
          </div>
        </div>

        <button
          v-if="roasts.length < total"
          type="button"
          :disabled="loadingMore"
          class="w-full rounded-lg border border-media-ink/15 py-2 text-micro text-media-ink/70 transition hover:border-media-ink/30 hover:text-media-ink disabled:opacity-50"
          @click="loadMore"
        >
          {{ loadingMore ? '加载中…' : `加载更多（${roasts.length}/${total}）` }}
        </button>
      </template>
    </div>

    <div class="shrink-0 border-t border-media-ink/10 p-3">
      <p
        class="rounded-lg border border-dashed border-media-ink/15 px-2.5 py-2 text-center text-micro leading-relaxed text-media-ink/55"
      >
        官方暂未开放吐槽发布接口，当前仅支持浏览
      </p>
    </div>
  </aside>
</template>
