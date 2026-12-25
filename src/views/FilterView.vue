<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { Tags, Search, ArrowUpRight } from 'lucide-vue-next';
import { describeApiError, fetchFilterCategories } from '@/services/api';
import type { FilterData } from '@/services/types';
import { usePageTitle } from '@/composables/usePageTitle';
import { useRetry } from '@/composables/useRetry';
import UiSkeleton from '@/components/ui/UiSkeleton.vue';
import UiEmptyState from '@/components/ui/UiEmptyState.vue';
import UiButton from '@/components/ui/UiButton.vue';
import PageHeader from '@/components/ui/PageHeader.vue';
import { cn } from '@/lib/utils';

usePageTitle('分类索引');

const { retryKey, retry } = useRetry();
const data = ref<FilterData | null>(null);
const activeLetter = ref('all');
const query = ref('');
const loading = ref(true);
const error = ref<string | null>(null);

watch(
  retryKey,
  async () => {
    loading.value = true;
    error.value = null;
    try {
      data.value = await fetchFilterCategories();
    } catch (err: unknown) {
      error.value = describeApiError(err, '加载分类标签失败');
    } finally {
      loading.value = false;
    }
  },
  { immediate: true }
);

const tags = computed(() => {
  if (!data.value) return [];
  const source =
    activeLetter.value === 'all'
      ? data.value.allTags
      : (data.value.groups.find((g) => g.id === activeLetter.value)?.tags ?? []);
  const keyword = query.value.trim().toLowerCase();
  if (!keyword) return source;
  return source.filter(
    (tag) => tag.name.toLowerCase().includes(keyword) || tag.theme.includes(keyword)
  );
});
</script>

<template>
  <div v-if="loading" class="space-y-8">
    <UiSkeleton class-name="h-20 w-full rounded-3xl" />
    <UiSkeleton class-name="h-12 w-full rounded-full" />
    <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
      <UiSkeleton v-for="i in 24" :key="i" class-name="h-20 rounded-2xl" />
    </div>
  </div>

  <UiEmptyState
    v-else-if="error || !data"
    title="分类数据加载异常"
    :description="error || undefined"
    class-name="mt-6"
  >
    <template #icon><Tags class="h-6 w-6" /></template>
    <template #action>
      <UiButton variant="primary" @click="retry">重新加载</UiButton>
    </template>
  </UiEmptyState>

  <div v-else class="space-y-6">
    <PageHeader
      title="全部题材"
      eyebrow="Genre index"
      :count="data.allTags.length"
      description="点击任意标签探索对应题材作品"
    >
      <template #icon><Tags class="h-5 w-5" /></template>
      <template #actions>
        <div class="relative w-full sm:w-64">
          <Search
            class="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3"
          />
          <input
            v-model="query"
            placeholder="过滤标签名称"
            aria-label="过滤题材标签"
            class="input-base h-10 rounded-full pl-10 text-xs"
          />
        </div>
      </template>
    </PageHeader>

    <!-- Sticky glass letter bar -->
    <nav
      aria-label="拼音首字母索引"
      class="glass-bar sticky top-24 z-20 flex items-center gap-1 overflow-x-auto rounded-full px-2.5 py-2 no-scrollbar"
    >
      <button
        type="button"
        :class="
          cn(
            'h-8 shrink-0 rounded-full px-3.5 text-xs font-semibold transition-all',
            activeLetter === 'all'
              ? 'bg-accent text-on-accent shadow-glow-sm'
              : 'text-ink-2 hover:bg-elevated hover:text-ink'
          )
        "
        @click="
          activeLetter = 'all';
          query = '';
        "
      >
        全部
      </button>
      <button
        v-for="group in data.groups.filter((g) => g.letter !== '全部')"
        :key="group.id"
        type="button"
        :class="
          cn(
            'h-8 min-w-8 shrink-0 rounded-full px-2.5 text-xs font-semibold transition-all',
            activeLetter === group.id
              ? 'bg-accent text-on-accent shadow-glow-sm'
              : 'text-ink-2 hover:bg-elevated hover:text-ink'
          )
        "
        @click="
          activeLetter = group.id;
          query = '';
        "
      >
        {{ group.letter }}
      </button>
    </nav>

    <div class="flex items-center justify-between px-1 text-xs text-ink-3">
      <span>
        {{ activeLetter === 'all' ? '全部题材' : `首字母 ${activeLetter.toUpperCase()}` }}
        <template v-if="query.trim()"> · 匹配「{{ query.trim() }}」</template>
      </span>
      <span class="tabular-nums">{{ tags.length }} 个标签</span>
    </div>

    <UiEmptyState
      v-if="tags.length === 0"
      title="没有匹配的题材"
      :description="query ? `没有与「${query}」匹配的分类` : undefined"
    >
      <template #icon><Tags class="h-6 w-6" /></template>
    </UiEmptyState>

    <div v-else class="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
      <RouterLink
        v-for="tag in tags"
        :key="tag.theme"
        :to="`/comics?theme=${encodeURIComponent(tag.theme)}`"
        class="group relative flex flex-col justify-between gap-3 overflow-hidden rounded-2xl border border-line bg-surface/80 p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-accent/40 hover:bg-surface hover:shadow-glow-sm"
      >
        <div
          class="pointer-events-none absolute -right-6 -top-6 h-16 w-16 rounded-full bg-accent/0 blur-xl transition-all duration-300 group-hover:bg-accent/20"
        />
        <span class="relative line-clamp-1 text-sm font-semibold text-ink transition group-hover:text-accent">
          {{ tag.name }}
        </span>
        <div class="relative flex items-center justify-between text-[11px] text-ink-3">
          <span class="tabular-nums">{{ tag.count.toLocaleString() }} 部</span>
          <span
            class="flex h-6 w-6 items-center justify-center rounded-full bg-elevated transition group-hover:bg-accent group-hover:text-on-accent"
          >
            <ArrowUpRight class="h-3 w-3" />
          </span>
        </div>
      </RouterLink>
    </div>
  </div>
</template>
