<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { ArrowLeft, Layers, Calendar, BookOpen } from 'lucide-vue-next';
import { describeApiError, fetchTopicDetail } from '@/services/api';
import type { TopicDetail } from '@/services/types';
import { useUiStore } from '@/stores/ui';
import { usePageTitle } from '@/composables/usePageTitle';
import MangaCard from '@/components/manga/MangaCard.vue';
import MangaCardSkeleton from '@/components/manga/MangaCardSkeleton.vue';
import ViewModeToggle from '@/components/ui/ViewModeToggle.vue';
import UiSkeleton from '@/components/ui/UiSkeleton.vue';
import UiEmptyState from '@/components/ui/UiEmptyState.vue';

const route = useRoute();
const ui = useUiStore();
const pathWord = computed(() => String(route.params.path_word || ''));

const detail = ref<TopicDetail | null>(null);
const loading = ref(true);
const error = ref<string | null>(null);

usePageTitle(computed(() => (detail.value?.title ? `专题 · ${detail.value.title}` : '专题详情')));

let seq = 0;

watch(
  pathWord,
  async (pw) => {
    if (!pw) return;
    const mySeq = ++seq;
    loading.value = true;
    error.value = null;
    try {
      const res = await fetchTopicDetail(pw);
      if (mySeq !== seq) return;
      detail.value = res;
    } catch (err: unknown) {
      if (mySeq !== seq) return;
      error.value = describeApiError(err, '加载专题详情失败');
    } finally {
      if (mySeq === seq) loading.value = false;
    }
  },
  { immediate: true }
);
</script>

<template>
  <div v-if="loading" class="space-y-6">
    <div class="panel space-y-3 p-6">
      <UiSkeleton class-name="h-3 w-24 rounded" />
      <UiSkeleton class-name="h-7 w-1/2 max-w-sm rounded-lg" />
      <UiSkeleton class-name="h-3 w-3/4 rounded" />
    </div>
    <MangaCardSkeleton :count="12" />
  </div>

  <UiEmptyState
    v-else-if="error || !detail"
    title="未找到该专题"
    :description="error || undefined"
  >
    <template #icon><Layers class="h-6 w-6" /></template>
    <template #action>
      <RouterLink
        to="/topic"
        class="rounded-xl bg-accent px-4 py-2 text-caption font-semibold text-on-accent"
      >
        返回专题列表
      </RouterLink>
    </template>
  </UiEmptyState>

  <div v-else class="space-y-7">
    <div class="panel overflow-hidden p-6 sm:p-8">
      <div class="mb-5 flex items-center justify-between border-b border-line pb-4">
        <RouterLink
          to="/topic"
          class="group flex items-center gap-1.5 text-caption text-ink-3 transition hover:text-ink"
        >
          <ArrowLeft class="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
          全部专题
        </RouterLink>
        <span v-if="detail.date" class="flex items-center gap-1.5 text-caption text-ink-3">
          <Calendar class="h-3 w-3" />
          {{ detail.date }}
        </span>
      </div>

      <h1 class="text-2xl font-bold tracking-tight text-ink sm:text-display">
        {{ detail.title }}
      </h1>

      <div class="mt-2.5 flex flex-wrap items-center gap-2">
        <span class="rounded bg-accent-soft px-2 py-0.5 text-micro font-semibold text-accent">
          专题特辑
        </span>
        <span class="text-caption tabular-nums text-ink-3">
          共收录 {{ detail.list.length }} 部作品
        </span>
      </div>

      <p
        v-if="detail.intro"
        class="mt-4 max-w-3xl rounded-xl border border-line bg-elevated p-4 text-small leading-relaxed text-ink-2"
      >
        {{ detail.intro }}
      </p>
    </div>

    <UiEmptyState v-if="detail.list.length === 0" title="该专题暂未关联漫画">
      <template #icon><BookOpen class="h-6 w-6" /></template>
    </UiEmptyState>

    <section v-else class="space-y-4">
      <div class="flex items-center justify-between">
        <h2 class="flex items-center gap-2 text-lead font-semibold text-ink">
          <Layers class="h-4 w-4 text-accent" />
          <span>收录作品</span>
        </h2>
        <ViewModeToggle />
      </div>
      <div
        :class="
          ui.viewMode === 'list'
            ? 'grid grid-cols-1 gap-3 md:grid-cols-2'
            : 'grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-6'
        "
      >
        <MangaCard
          v-for="(comic, idx) in detail.list"
          :key="comic.path_word"
          :comic="comic"
          :eager="idx < 6"
        />
      </div>
    </section>
  </div>
</template>
