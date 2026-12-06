<script setup lang="ts">
import { ref, watch } from 'vue';
import { Layers, Calendar, ArrowUpRight } from 'lucide-vue-next';
import { describeApiError, fetchTopicList } from '@/services/api';
import type { TopicItem } from '@/services/types';
import { usePageTitle } from '@/composables/usePageTitle';
import { useRetry } from '@/composables/useRetry';
import SmartImage from '@/components/ui/SmartImage.vue';
import UiSkeleton from '@/components/ui/UiSkeleton.vue';
import UiEmptyState from '@/components/ui/UiEmptyState.vue';

usePageTitle('漫画专题');

const { retryKey, retry } = useRetry();
const topics = ref<TopicItem[]>([]);
const loading = ref(true);
const error = ref<string | null>(null);

watch(
  retryKey,
  async () => {
    loading.value = true;
    error.value = null;
    try {
      const res = await fetchTopicList();
      topics.value = res.list;
    } catch (err: unknown) {
      error.value = describeApiError(err, '加载漫画专题失败');
    } finally {
      loading.value = false;
    }
  },
  { immediate: true }
);
</script>

<template>
  <div class="space-y-6">
    <div class="panel flex items-center justify-between p-5">
      <div>
        <h1 class="flex items-center gap-2 text-title font-bold tracking-tight text-ink">
          <Layers class="h-5 w-5 text-accent" />
          <span>漫画专题</span>
          <span
            v-if="topics.length > 0"
            class="rounded bg-elevated px-1.5 py-0.5 text-micro font-medium tabular-nums text-ink-3"
          >
            {{ topics.length }} 期
          </span>
        </h1>
        <p class="mt-1 text-caption text-ink-3">季节新番、必看盘点与主题合集</p>
      </div>
    </div>

    <div v-if="loading" class="grid grid-cols-1 gap-5 md:grid-cols-2">
      <div
        v-for="i in 4"
        :key="i"
        class="overflow-hidden rounded-xl border border-line bg-surface"
      >
        <UiSkeleton class-name="aspect-[16/7] w-full rounded-none" />
        <div class="space-y-2 p-4">
          <UiSkeleton class-name="h-4 w-3/4 rounded" />
          <UiSkeleton class-name="h-3 w-full rounded" />
        </div>
      </div>
    </div>

    <UiEmptyState v-else-if="error" title="加载专题失败" :description="error">
      <template #icon><Layers class="h-6 w-6" /></template>
      <template #action>
        <button
          type="button"
          class="rounded-xl bg-accent px-4 py-2 text-caption font-semibold text-on-accent"
          @click="retry"
        >
          重新加载
        </button>
      </template>
    </UiEmptyState>

    <UiEmptyState v-else-if="topics.length === 0" title="暂无专题内容">
      <template #icon><Layers class="h-6 w-6" /></template>
    </UiEmptyState>

    <div v-else class="grid grid-cols-1 gap-5 md:grid-cols-2">
      <RouterLink
        v-for="topic in topics"
        :key="topic.path_word"
        :to="`/topic/${topic.path_word}`"
        class="group flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-surface transition-colors hover:border-accent/55"
      >
        <div class="relative overflow-hidden">
          <SmartImage
            :src="topic.cover"
            :alt="topic.title"
            wrapper-class="aspect-[16/7] w-full"
            img-class="transition-transform duration-700 group-hover:scale-[1.04]"
          />
          <div
            class="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent"
          />
          <span
            class="absolute left-3 top-3 rounded-md bg-black/55 px-2 py-0.5 text-micro font-semibold text-white ring-1 ring-white/20 backdrop-blur-md"
          >
            专题
          </span>
          <h2 class="absolute inset-x-4 bottom-3 line-clamp-1 text-lead font-bold text-white">
            {{ topic.title }}
          </h2>
        </div>

        <div class="flex flex-1 flex-col justify-between gap-3 p-4">
          <p class="line-clamp-2 text-caption leading-relaxed text-ink-3">
            {{ topic.description || '探索本期精选漫画合集' }}
          </p>
          <div class="flex items-center justify-between border-t border-line pt-3 text-caption">
            <span class="flex items-center gap-1.5 text-ink-3">
              <Calendar class="h-3 w-3" />
              {{ topic.date || '长期专题' }}
            </span>
            <span class="flex items-center gap-1 font-medium text-accent">
              浏览详情
              <ArrowUpRight
                class="h-3 w-3 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
              />
            </span>
          </div>
        </div>
      </RouterLink>
    </div>
  </div>
</template>
