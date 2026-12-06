<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import type { ComicItem } from '@/services/types';
import { describeApiError } from '@/services/api';
import { useUiStore } from '@/stores/ui';
import { usePageTitle } from '@/composables/usePageTitle';
import { useRetry } from '@/composables/useRetry';
import MangaCard from '@/components/manga/MangaCard.vue';
import MangaCardSkeleton from '@/components/manga/MangaCardSkeleton.vue';
import PaginationBar from '@/components/ui/PaginationBar.vue';
import ViewModeToggle from '@/components/ui/ViewModeToggle.vue';
import UiEmptyState from '@/components/ui/UiEmptyState.vue';

const props = defineProps<{
  title: string;
  description: string;
  basePath: string;
  fetcher: (offset: number, limit: number) => Promise<{ list: ComicItem[]; total: number }>;
}>();

const PAGE_SIZE = 60;
const route = useRoute();
const router = useRouter();
const ui = useUiStore();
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
  <div class="space-y-6">
    <div
      class="panel flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"
    >
      <div>
        <h1 class="flex items-center gap-2 text-title font-bold tracking-tight text-ink">
          <slot name="icon" />
          <span>{{ title }}</span>
        </h1>
        <p class="mt-1 text-caption text-ink-3">{{ description }}</p>
      </div>
      <ViewModeToggle />
    </div>

    <MangaCardSkeleton v-if="loading" :count="18" />

    <UiEmptyState v-else-if="error" :title="`加载${title}失败`" :description="error">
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

    <UiEmptyState v-else-if="items.length === 0" title="暂无作品" />

    <template v-else>
      <div
        :class="
          ui.viewMode === 'list'
            ? 'grid grid-cols-1 gap-3 md:grid-cols-2'
            : 'grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-6'
        "
      >
        <MangaCard
          v-for="(comic, idx) in items"
          :key="comic.path_word"
          :comic="comic"
          :eager="idx < 6"
        />
      </div>
      <PaginationBar :current-page="currentPage" :total-pages="totalPages" @change="changePage" />
    </template>
  </div>
</template>
