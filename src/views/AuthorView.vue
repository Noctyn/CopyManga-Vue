<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { User, BookOpen, Compass } from 'lucide-vue-next';
import { describeApiError, fetchAuthorComics } from '@/services/api';
import type { AuthorComicsResponse } from '@/services/types';
import { usePageTitle } from '@/composables/usePageTitle';
import MangaCardGrid from '@/components/manga/MangaCardGrid.vue';
import MangaCardSkeleton from '@/components/manga/MangaCardSkeleton.vue';
import ViewModeToggle from '@/components/ui/ViewModeToggle.vue';
import UiSkeleton from '@/components/ui/UiSkeleton.vue';
import UiEmptyState from '@/components/ui/UiEmptyState.vue';
import UiButton from '@/components/ui/UiButton.vue';
import PageHeader from '@/components/ui/PageHeader.vue';

const route = useRoute();
const router = useRouter();
const pathWord = computed(() => String(route.params.path_word || ''));

const data = ref<AuthorComicsResponse | null>(null);
const loading = ref(true);
const error = ref<string | null>(null);

usePageTitle(computed(() => (data.value?.authorName ? `作者 · ${data.value.authorName}` : '作者作品')));

const authorComics = computed(() => {
  if (!data.value) return [];
  return data.value.list.map((comic) => ({
    path_word: comic.path_word,
    name: comic.name,
    cover: comic.cover,
    author: [{ name: data.value!.authorName, path_word: pathWord.value }]
  }));
});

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
  <div v-if="loading" class="space-y-8">
    <div class="glass-panel flex items-center gap-4 p-6">
      <UiSkeleton class-name="h-12 w-12 rounded-2xl" />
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
    class-name="mt-8"
  >
    <template #icon><User class="h-6 w-6" /></template>
    <template #action>
      <UiButton variant="primary" @click="router.back()">返回上一页</UiButton>
    </template>
  </UiEmptyState>

  <div v-else class="space-y-8">
    <PageHeader
      :title="data.authorName"
      eyebrow="Mangaka"
      description="该作者收录的全部作品"
      :count="data.total || data.list.length"
      back
      fallback-to="/comics"
    >
      <template #icon><User class="h-5 w-5" /></template>
      <template #actions><ViewModeToggle /></template>
    </PageHeader>

    <UiEmptyState v-if="data.list.length === 0" title="暂无收录该作者的漫画">
      <template #icon><BookOpen class="h-6 w-6" /></template>
      <template #action>
        <RouterLink
          to="/comics"
          class="inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-xs font-semibold text-on-accent transition hover:bg-accent-hi"
        >
          <Compass class="h-3.5 w-3.5" />
          浏览发现漫画
        </RouterLink>
      </template>
    </UiEmptyState>

    <MangaCardGrid v-else :items="authorComics" />
  </div>
</template>
