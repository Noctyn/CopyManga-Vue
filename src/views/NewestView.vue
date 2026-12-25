<script setup lang="ts">
import { Sparkles } from 'lucide-vue-next';
import { fetchNewestComics } from '@/services/api';
import ComicCollectionView from './ComicCollectionView.vue';
</script>

<template>
  <ComicCollectionView
    title="全新上架"
    eyebrow="Fresh arrivals"
    description="刚刚收录上架的新连载作品"
    base-path="/newest"
    :fetcher="fetchNewestComics"
  >
    <template #icon>
      <Sparkles class="h-5 w-5" />
    </template>
  </ComicCollectionView>
</template>
