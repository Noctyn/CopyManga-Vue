<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import type { ComicItem } from '@/services/types';
import { describeApiError } from '@/services/api';
import { usePageTitle } from '@/composables/usePageTitle';
import { useRetry } from '@/composables/useRetry';
import MangaCardGrid from '@/components/manga/MangaCardGrid.vue';
import PaginationBar from '@/components/ui/PaginationBar.vue';
import ViewModeToggle from '@/components/ui/ViewModeToggle.vue';
import UiEmptyState from '@/components/ui/UiEmptyState.vue';
import UiButton from '@/components/ui/UiButton.vue';
import PageHeader from '@/components/ui/PageHeader.vue';

const props = withDefaults(
  defineProps<{
    title: string;
    description: string;
    basePath: string;
    fetcher: (offset: number, limit: number) => Promise<{ list: ComicItem[]; total: number }>;
    eyebrow?: string;
  }>(),
  {
    eyebrow: 'Comic collection'
  }
);

const PAGE_SIZE = 60;
const route = useRoute();
const router = useRouter();
const { retryKey, retry } = useRetry();

usePageTitle(computed(() => props.title));

const currentPage = computed(() =>
  Math.max(1, Number.parseInt(String(route.query.page || '1'), 10) || 1)
);

const items = ref<ComicItem[]>([]);
const total = ref(0);
const loading = ref(true);
const error = ref<string | null>(null);

let reqSeq = 0;

watch(
  [currentPage, retryKey],
  async ([page]) => {
    const seq = ++reqSeq;
    loading.value = true;
    error.value = null;
    try {
      const res = await props.fetcher((page - 1) * PAGE_SIZE, PAGE_SIZE);
      if (seq !== reqSeq) return;
      items.value = res.list;
      total.value = res.total;
    } catch (err: unknown) {
      if (seq !== reqSeq) return;
      error.value = describeApiError(err, `加载${props.title}失败`);
    } finally {
      if (seq === reqSeq) loading.value = false;
    }
  },
  { immediate: true }
);

const totalPages = computed(() => Math.ceil(total.value / PAGE_SIZE));

function changePage(page: number) {
  router.push({ path: props.basePath, query: { page: String(page) } });
}
</script>

<template>
  <div class="space-y-8">
    <PageHeader
      :title="title"
      :eyebrow="eyebrow"
      :description="description"
      :count="total > 0 ? total.toLocaleString() : undefined"
    >
      <template #icon><slot name="icon" /></template>
      <template #actions><ViewModeToggle /></template>
    </PageHeader>

    <MangaCardGrid v-if="loading || items.length > 0" :items="items" :loading="loading" :skeleton-count="18" />

    <UiEmptyState v-else-if="error" :title="`加载${title}失败`" :description="error">
      <template #action>
        <UiButton variant="primary" @click="retry">重新加载</UiButton>
      </template>
    </UiEmptyState>

    <UiEmptyState v-else title="暂无作品" />

    <PaginationBar
      v-if="!loading && !error && items.length > 0"
      :current-page="currentPage"
      :total-pages="totalPages"
      @change="changePage"
    />
  </div>
</template>
