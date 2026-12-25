<script setup lang="ts">
import { CheckCircle2, ChevronLeft, ChevronRight, MessageSquareQuote, RotateCcw, Sparkles } from 'lucide-vue-next';
import type { ChapterItem, RoastItem } from '@/services/types';
import SmartImage from '@/components/ui/SmartImage.vue';
import UiAvatar from '@/components/ui/UiAvatar.vue';

withDefaults(
  defineProps<{
    pathWord: string;
    comicName?: string;
    cover?: string;
    chapterName?: string;
    nextChapter?: ChapterItem | null;
    prevChapter?: ChapterItem | null;
    roasts?: RoastItem[];
    roastsTotal?: number;
    showRoasts?: boolean;
    compact?: boolean;
  }>(),
  {
    comicName: '',
    cover: '',
    chapterName: '',
    nextChapter: null,
    prevChapter: null,
    roasts: () => [],
    roastsTotal: 0,
    showRoasts: false,
    compact: false
  }
);

const emit = defineEmits<{
  selectChapter: [chapterId: string];
  reread: [];
  openRoasts: [];
}>();
</script>

<template>
  <div
    class="relative w-full overflow-hidden rounded-[28px] border border-media-ink/12 bg-reader-surface/95 text-left text-media-ink shadow-panel"
    @click.stop
    @wheel.stop
  >
    <div class="pointer-events-none absolute -top-20 left-1/2 h-44 w-72 -translate-x-1/2 rounded-full bg-accent/15 blur-3xl" />

    <div :class="compact ? 'relative p-5 sm:p-6' : 'relative p-5 sm:p-7'">
      <!-- Completed header -->
      <div class="space-y-3 text-center">
        <span
          class="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-[11px] font-semibold text-accent"
        >
          <CheckCircle2 class="h-3.5 w-3.5" />
          本话已读完
        </span>
        <div class="space-y-1.5">
          <h3 class="line-clamp-2 text-lg font-extrabold tracking-tight text-media-ink sm:text-2xl">
            {{ chapterName || '本章阅读完毕' }}
          </h3>
          <p class="line-clamp-1 text-xs text-media-ink/55">《{{ comicName || '漫画作品' }}》</p>
        </div>
      </div>

      <!-- Next chapter spotlight -->
      <div class="mt-5 space-y-2.5">
        <button
          v-if="nextChapter"
          type="button"
          class="group flex w-full items-center gap-3.5 rounded-2xl border border-accent/30 bg-accent-soft/45 p-3 text-left transition hover:border-accent/60 hover:bg-accent-soft"
          @click="emit('selectChapter', nextChapter.id)"
        >
          <SmartImage
            :src="cover"
            :alt="comicName || '封面'"
            wrapper-class="h-20 w-14 shrink-0 rounded-xl"
          />
          <div class="min-w-0 flex-1">
            <p class="flex items-center gap-1 text-[11px] font-bold text-accent">
              <Sparkles class="h-3 w-3" />
              下一话
            </p>
            <p class="mt-1 truncate text-sm font-bold text-media-ink sm:text-base">
              {{ nextChapter.name }}
            </p>
            <p v-if="!compact" class="mt-0.5 truncate text-xs text-media-ink/50">
              点击立即继续阅读
            </p>
          </div>
          <span
            class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent text-on-accent transition-transform group-hover:translate-x-0.5"
          >
            <ChevronRight class="h-4 w-4" />
          </span>
        </button>

        <div
          v-else
          class="rounded-2xl border border-media-ink/10 bg-media-ink/[0.04] px-4 py-4 text-center"
        >
          <p class="text-xs font-medium text-media-ink/75">已经是最新一话了，感谢阅读</p>
          <RouterLink
            :to="`/comic/${pathWord}`"
            class="mt-2 inline-block text-xs font-semibold text-accent transition hover:text-accent-hi"
          >
            返回作品目录看看
          </RouterLink>
        </div>

        <div class="flex flex-wrap items-center justify-center gap-3 pt-2 text-xs">
          <button
            v-if="prevChapter"
            type="button"
            class="flex items-center gap-1 rounded-full bg-media-ink/[0.06] px-3 py-1.5 text-media-ink/75 transition hover:text-media-ink"
            @click="emit('selectChapter', prevChapter.id)"
          >
            <ChevronLeft class="h-3 w-3" />
            上一话
          </button>
          <button
            type="button"
            class="flex items-center gap-1.5 rounded-full bg-media-ink/[0.06] px-3 py-1.5 text-media-ink/80 transition hover:text-media-ink"
            @click="emit('reread')"
          >
            <RotateCcw class="h-3 w-3" />
            重新阅读
          </button>
          <RouterLink
            :to="`/comic/${pathWord}`"
            class="rounded-full bg-media-ink/[0.06] px-3 py-1.5 text-media-ink/80 transition hover:text-accent"
          >
            作品详情
          </RouterLink>
        </div>
      </div>

      <!-- Roast preview (vertical mode) -->
      <div v-if="showRoasts" class="mt-6 space-y-3 border-t border-media-ink/10 pt-5">
        <div class="flex items-center justify-between">
          <span class="flex items-center gap-2 text-xs font-bold text-media-ink">
            <MessageSquareQuote class="h-4 w-4 text-accent" />
            本话吐槽 · {{ roastsTotal }}
          </span>
          <button
            type="button"
            class="rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent transition hover:bg-accent hover:text-on-accent"
            @click="emit('openRoasts')"
          >
            打开侧栏
          </button>
        </div>

        <div class="custom-scroll max-h-60 space-y-2.5 overflow-y-auto pr-1">
          <p v-if="roasts.length === 0" class="py-6 text-center text-xs text-media-ink/50">
            本话暂无吐槽
          </p>
          <div
            v-for="roast in roasts"
            v-else
            :key="roast.id"
            class="flex items-start gap-2.5 rounded-2xl bg-media-ink/[0.04] p-3"
          >
            <UiAvatar :src="roast.user_avatar" :name="roast.user_name" class-name="h-7 w-7 shrink-0" />
            <div class="min-w-0 flex-1">
              <div class="flex items-center justify-between gap-2">
                <span class="truncate text-xs font-semibold text-media-ink/90">{{ roast.user_name }}</span>
                <span class="shrink-0 text-[10px] tabular-nums text-media-ink/45">{{ roast.create_at }}</span>
              </div>
              <p class="mt-1 break-words text-xs leading-relaxed text-media-ink/75">{{ roast.comment }}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
