<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { Tags, Search, ArrowUpRight } from 'lucide-vue-next';
import { describeApiError, fetchFilterCategories } from '@/services/api';
import type { FilterData } from '@/services/types';
import { usePageTitle } from '@/composables/usePageTitle';
import { useRetry } from '@/composables/useRetry';
import UiSkeleton from '@/components/ui/UiSkeleton.vue';
import UiEmptyState from '@/components/ui/UiEmptyState.vue';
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
  <div v-if="loading" class="space-y-6">
    <div class="panel space-y-4 p-5">
      <UiSkeleton class-name="h-5 w-36 rounded" />
      <div class="flex flex-wrap gap-1.5">
        <UiSkeleton v-for="i in 18" :key="i" class-name="h-7 w-9 rounded-lg" />
      </div>
    </div>
    <div class="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
      <UiSkeleton v-for="i in 24" :key="i" class-name="h-12 rounded-xl" />
    </div>
  </div>

  <UiEmptyState
    v-else-if="error || !data"
    title="分类数据加载异常"
    :description="error || undefined"
  >
    <template #icon><Tags class="h-6 w-6" /></template>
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

  <div v-else class="space-y-6">
    <div class="panel overflow-hidden">
      <div
        class="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"
      >
        <div>
          <h1 class="flex items-center gap-2 text-title font-bold tracking-tight text-ink">
            <Tags class="h-5 w-5 text-accent" />
            <span>全部题材</span>
            <span
              class="rounded bg-elevated px-1.5 py-0.5 text-micro font-medium tabular-nums text-ink-3"
            >
              {{ data.allTags.length }}
            </span>
          </h1>
          <p class="mt-1 text-caption text-ink-3">点击任意标签探索对应题材作品</p>
        </div>

        <div class="relative w-full sm:w-64">
          <Search
            class="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-3"
          />
          <input
            v-model="query"
            placeholder="过滤标签"
            class="h-9 w-full rounded-lg border border-line bg-elevated pl-9 pr-3 text-caption text-ink transition placeholder:text-ink-3 focus:border-accent/60"
          />
        </div>
      </div>

      <div class="flex flex-wrap gap-1 border-t border-line p-4">
        <button
          type="button"
          :class="
            cn(
              'h-7 rounded-lg px-2.5 text-caption font-medium transition',
              activeLetter === 'all'
                ? 'bg-accent text-on-accent'
                : 'bg-elevated text-ink-3 hover:text-ink'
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
              'h-7 min-w-7 rounded-lg px-2 text-caption font-medium transition',
              activeLetter === group.id
                ? 'bg-accent text-on-accent'
                : 'bg-elevated text-ink-3 hover:text-ink'
            )
          "
          @click="
            activeLetter = group.id;
            query = '';
          "
        >
          {{ group.letter }}
        </button>
      </div>
    </div>

    <UiEmptyState
      v-if="tags.length === 0"
      title="没有匹配的题材"
      :description="query ? `没有与「${query}」匹配的分类` : undefined"
    >
      <template #icon><Tags class="h-6 w-6" /></template>
    </UiEmptyState>

    <div v-else class="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
      <RouterLink
        v-for="tag in tags"
        :key="tag.theme"
        :to="`/comics?theme=${encodeURIComponent(tag.theme)}`"
        class="group flex items-center justify-between gap-2 rounded-xl border border-line bg-surface px-3.5 py-3 transition-colors hover:border-accent/55 hover:bg-elevated/60"
      >
        <span class="truncate text-caption font-medium text-ink-2 transition-colors group-hover:text-accent">
          {{ tag.name }}
        </span>
        <span class="flex shrink-0 items-center gap-1 text-micro tabular-nums text-ink-3">
          {{ tag.count.toLocaleString() }}
          <ArrowUpRight class="h-3 w-3 opacity-0 transition-opacity group-hover:opacity-100" />
        </span>
      </RouterLink>
    </div>
  </div>
</template>
