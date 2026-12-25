<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { Layers, Calendar, BookOpen, ArrowLeft } from 'lucide-vue-next';
import { describeApiError, fetchTopicDetail } from '@/services/api';
import type { TopicDetail } from '@/services/types';
import { usePageTitle } from '@/composables/usePageTitle';
import MangaCardGrid from '@/components/manga/MangaCardGrid.vue';
import MangaCardSkeleton from '@/components/manga/MangaCardSkeleton.vue';
import ViewModeToggle from '@/components/ui/ViewModeToggle.vue';
import UiSkeleton from '@/components/ui/UiSkeleton.vue';
import UiEmptyState from '@/components/ui/UiEmptyState.vue';

const route = useRoute();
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
  <div v-if="loading" class="space-y-8">
    <UiSkeleton class-name="h-56 w-full rounded-[28px]" />
    <MangaCardSkeleton :count="12" />
  </div>

  <UiEmptyState
    v-else-if="error || !detail"
    title="未找到该专题"
    :description="error || undefined"
    class-name="mt-8"
  >
    <template #icon><Layers class="h-6 w-6" /></template>
    <template #action>
      <RouterLink
        to="/topic"
        class="inline-flex items-center rounded-full bg-accent px-5 py-2.5 text-xs font-semibold text-on-accent transition hover:bg-accent-hi"
      >
        返回专题列表
      </RouterLink>
    </template>
  </UiEmptyState>

  <div v-else class="space-y-8">
    <section
      class="relative overflow-hidden rounded-[28px] border border-line bg-gradient-to-br from-accent/20 via-surface to-signal-soft p-6 sm:p-8 lg:p-10"
    >
      <div class="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-accent/15 blur-3xl" />
      <div class="relative">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <RouterLink
            to="/topic"
            class="group inline-flex items-center gap-1.5 rounded-full bg-elevated/80 px-3.5 py-1.5 text-xs font-medium text-ink-2 ring-1 ring-line transition hover:text-accent"
          >
            <ArrowLeft class="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
            全部专题
          </RouterLink>
          <span v-if="detail.date" class="flex items-center gap-1.5 text-xs text-ink-3">
            <Calendar class="h-3.5 w-3.5" />
            {{ detail.date }}
          </span>
        </div>

        <h1 class="mt-6 max-w-4xl text-2xl font-extrabold leading-tight tracking-tight text-ink sm:text-4xl">
          {{ detail.title }}
        </h1>

        <div class="mt-4 flex flex-wrap items-center gap-2">
          <span class="rounded-full bg-accent px-3 py-1 text-xs font-semibold text-on-accent">
            专题特辑
          </span>
          <span class="rounded-full bg-elevated px-3 py-1 text-xs tabular-nums text-ink-2">
            收录 {{ detail.list.length }} 部作品
          </span>
        </div>

        <p
          v-if="detail.intro"
          class="mt-5 max-w-3xl whitespace-pre-line rounded-2xl border border-line bg-surface/70 p-4 text-sm leading-relaxed text-ink-2"
        >
          {{ detail.intro }}
        </p>
      </div>
    </section>

    <UiEmptyState v-if="detail.list.length === 0" title="该专题暂未关联漫画">
      <template #icon><BookOpen class="h-6 w-6" /></template>
    </UiEmptyState>

    <section v-else class="space-y-5">
      <div class="flex items-center justify-between">
        <h2 class="flex items-center gap-2 text-lg font-bold text-ink sm:text-xl">
          <Layers class="h-5 w-5 text-accent" />
          收录作品
        </h2>
        <ViewModeToggle />
      </div>
      <MangaCardGrid :items="detail.list" />
    </section>
  </div>
</template>
