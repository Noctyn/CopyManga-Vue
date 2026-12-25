<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { useUiStore } from '@/stores/ui';
import AppTopBar from './AppTopBar.vue';
import AppFooter from './AppFooter.vue';
import MobileBottomNav from './MobileBottomNav.vue';
import MobileNavDrawer from './MobileNavDrawer.vue';
import CommandSearchModal from './CommandSearchModal.vue';
import LoginModal from './LoginModal.vue';
import OfflineBanner from './OfflineBanner.vue';
import ScrollTopButton from './ScrollTopButton.vue';
import { cn } from '@/lib/utils';

const route = useRoute();
const ui = useUiStore();

const fullBleedRoute = computed(
  () => route.path === '/' || /^\/comic\/[^/]+$/.test(route.path)
);
</script>

<template>
  <div class="relative min-h-dvh overflow-x-clip bg-canvas text-ink">
    <AppTopBar />
    <OfflineBanner />

    <div class="flex min-h-dvh flex-col">
      <main
        :class="
          cn(
            'mx-auto w-full flex-1',
            fullBleedRoute
              ? 'max-w-none px-0 pt-0 pb-0'
              : 'max-w-[1200px] px-4 pt-24 pb-20 sm:px-6 sm:pt-28 lg:px-8 lg:pb-10'
          )
        "
      >
        <RouterView />
      </main>

      <AppFooter />
    </div>

    <MobileBottomNav />
    <MobileNavDrawer />
    <ScrollTopButton />

    <CommandSearchModal :open="ui.searchModalOpen" @close="ui.searchModalOpen = false" />
    <LoginModal :open="ui.loginModalOpen" @close="ui.loginModalOpen = false" />
  </div>
</template>
