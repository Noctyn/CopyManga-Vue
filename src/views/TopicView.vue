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
import UiButton from '@/components/ui/UiButton.vue';
import PageHeader from '@/components/ui/PageHeader.vue';
import { cn } from '@/lib/utils';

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
  <div class="space-y-8">
    <PageHeader
      title="漫画专题"
      eyebrow="Curated collections"
      :count="topics.length ? `${topics.length} 期` : undefined"
      description="季节新番、必看盘点与主题合集，编辑部策展带你一次看够"
    >
      <template #icon><Layers class="h-5 w-5" /></template>
    </PageHeader>

    <div v-if="loading" class="grid grid-cols-1 gap-6 md:grid-cols-2">
      <div
        v-for="i in 4"
        :key="i"
        :class="cn('overflow-hidden rounded-[24px] border border-line bg-surface', i === 1 && 'md:col-span-2')"
      >
        <UiSkeleton :class-name="cn('w-full rounded-none', i === 1 ? 'aspect-[570/145]' : 'aspect-[16/7]')" />
        <div class="space-y-2.5 p-5">
          <UiSkeleton class-name="h-4 w-3/4 rounded" />
          <UiSkeleton class-name="h-3 w-full rounded" />
        </div>
      </div>
    </div>

    <UiEmptyState v-else-if="error" title="加载专题失败" :description="error">
      <template #icon><Layers class="h-6 w-6" /></template>
      <template #action>
        <UiButton variant="primary" @click="retry">重新加载</UiButton>
      </template>
    </UiEmptyState>

    <UiEmptyState v-else-if="topics.length === 0" title="暂无专题内容">
      <template #icon><Layers class="h-6 w-6" /></template>
    </UiEmptyState>

    <div v-else class="grid grid-cols-1 gap-6 md:grid-cols-2">
      <RouterLink
        v-for="(topic, idx) in topics"
        :key="topic.path_word"
        :to="`/topic/${topic.path_word}`"
        :class="
          cn(
            'group flex h-full flex-col overflow-hidden rounded-[24px] border border-line bg-surface transition-all duration-300 hover:-translate-y-1 hover:border-accent/40 hover:shadow-glow-sm',
            idx === 0 && 'md:col-span-2'
          )
        "
      >
        <div class="relative overflow-hidden">
          <SmartImage
            :src="topic.cover"
            :alt="topic.title"
            :wrapper-class="idx === 0 ? 'aspect-[570/145] w-full min-h-[160px]' : 'aspect-[16/7] w-full'"
            img-class="transition-transform duration-700 group-hover:scale-[1.04]"
          />
          <div
            class="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/60 to-transparent"
          />
          <span
            class="absolute left-4 top-4 rounded-full bg-signal px-2.5 py-1 text-[10px] font-bold text-on-signal"
          >
            专题特辑
          </span>
          <h2
            :class="
              cn(
                'absolute inset-x-5 bottom-4 line-clamp-1 font-bold text-white',
                idx === 0 ? 'text-xl sm:text-2xl' : 'text-lg sm:text-xl'
              )
            "
          >
            {{ topic.title }}
          </h2>
        </div>

        <div class="flex flex-1 flex-col justify-between gap-4 p-5">
          <p class="line-clamp-2 text-sm leading-relaxed text-ink-3">
            {{ topic.description || '探索本期精选漫画合集' }}
          </p>
          <div class="flex items-center justify-between border-t border-line pt-3.5 text-xs">
            <span class="flex items-center gap-1.5 text-ink-3">
              <Calendar class="h-3.5 w-3.5" />
              {{ topic.date || '长期专题' }}
            </span>
            <span class="flex items-center gap-1 font-semibold text-accent">
              浏览详情
              <ArrowUpRight
                class="h-3.5 w-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
              />
            </span>
          </div>
        </div>
      </RouterLink>
    </div>
  </div>
</template>
