<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ArrowLeft, User, BookOpen, Compass } from 'lucide-vue-next';
import { describeApiError, fetchAuthorComics } from '@/services/api';
import type { AuthorComicsResponse } from '@/services/types';
import { useUiStore } from '@/stores/ui';
import { usePageTitle } from '@/composables/usePageTitle';
import MangaCard from '@/components/manga/MangaCard.vue';
import MangaCardSkeleton from '@/components/manga/MangaCardSkeleton.vue';
import ViewModeToggle from '@/components/ui/ViewModeToggle.vue';
import UiSkeleton from '@/components/ui/UiSkeleton.vue';
import UiEmptyState from '@/components/ui/UiEmptyState.vue';

const route = useRoute();
const router = useRouter();
const ui = useUiStore();
const pathWord = computed(() => String(route.params.path_word || ''));

const data = ref<AuthorComicsResponse | null>(null);
const loading = ref(true);
const error = ref<string | null>(null);

usePageTitle(computed(() => (data.value?.authorName ? `作者 · ${data.value.authorName}` : '作者作品')));

let seq = 0;

watch(
  pathWord,
  async (pw) => {
    if (!pw) return;
    const mySeq = ++seq;
    loading.value = true;
    error.value = null;
    try {
      const res = await fetchAuthorComics(pw);
      if (mySeq !== seq) return;
      data.value = res;
    } catch (err: unknown) {
      if (mySeq !== seq) return;
      error.value = describeApiError(err, '加载作者作品失败');
    } finally {
      if (mySeq === seq) loading.value = false;
    }
  },
  { immediate: true }
);
</script>

<template>
  <div v-if="loading" class="space-y-6">
    <div class="panel flex items-center gap-4 p-5">
      <UiSkeleton class-name="h-10 w-10 rounded-xl" />
      <div class="space-y-2">
        <UiSkeleton class-name="h-5 w-40 rounded" />
        <UiSkeleton class-name="h-3 w-56 rounded" />
      </div>
    </div>
    <MangaCardSkeleton :count="12" />
  </div>

  <UiEmptyState
    v-else-if="error || !data"
    title="未找到该作者的作品"
    :description="error || undefined"
  >
    <template #icon><User class="h-6 w-6" /></template>
    <template #action>
      <button
        type="button"
        class="rounded-xl bg-accent px-4 py-2 text-caption font-semibold text-on-accent"
        @click="router.back()"
      >
        返回上一页
      </button>
    </template>
  </UiEmptyState>

  <div v-else class="space-y-6">
    <div
      class="panel flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"
    >
      <div class="flex items-center gap-3">
        <button
          type="button"
          aria-label="返回上一页"
          class="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-elevated text-ink-3 transition hover:border-line-strong hover:text-ink touch-44"
          @click="router.back()"
        >
          <ArrowLeft class="h-4 w-4" />
        </button>
        <div>
          <h1 class="flex items-center gap-2 text-title font-bold tracking-tight text-ink">
            <User class="h-4.5 w-4.5 text-accent" />
            <span>{{ data.authorName }}</span>
          </h1>
          <p class="mt-1 text-caption text-ink-3">该作者收录的全部作品</p>
        </div>
      </div>

      <div class="flex items-center gap-3">
        <span class="rounded-lg bg-elevated px-2.5 py-1 text-caption font-medium text-ink-2">
          共 {{ data.total || data.list.length }} 部作品
        </span>
        <ViewModeToggle />
      </div>
    </div>

    <UiEmptyState v-if="data.list.length === 0" title="暂无收录该作者的漫画">
      <template #icon><BookOpen class="h-6 w-6" /></template>
      <template #action>
        <RouterLink
          to="/comics"
          class="flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-caption font-semibold text-on-accent"
        >
          <Compass class="h-3.5 w-3.5" />
          浏览发现漫画
        </RouterLink>
      </template>
    </UiEmptyState>

    <div
      v-else
      :class="
        ui.viewMode === 'list'
          ? 'grid grid-cols-1 gap-3 md:grid-cols-2'
          : 'grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-6'
      "
    >
      <MangaCard
        v-for="(comic, idx) in data.list"
        :key="comic.path_word"
        :comic="{
          path_word: comic.path_word,
          name: comic.name,
          cover: comic.cover,
          author: [{ name: data.authorName, path_word: pathWord }]
        }"
        :eager="idx < 6"
      />
    </div>
  </div>
</template>
