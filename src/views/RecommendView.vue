<script setup lang="ts">
import { ThumbsUp } from 'lucide-vue-next';
import { fetchRecommendComics } from '@/services/api';
import ComicCollectionView from './ComicCollectionView.vue';
</script>

<template>
  <ComicCollectionView
    title="编辑推荐"
    description="编辑团队精选的高口碑连载与经典作品"
    base-path="/recommend"
    :fetcher="fetchRecommendComics"
  >
    <template #icon>
      <ThumbsUp class="h-5 w-5 text-accent" />
    </template>
  </ComicCollectionView>
</template>
