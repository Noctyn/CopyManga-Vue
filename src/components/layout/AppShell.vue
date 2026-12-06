<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { useUiStore } from '@/stores/ui';
import AppSidebar from './AppSidebar.vue';
import AppTopBar from './AppTopBar.vue';
import AppFooter from './AppFooter.vue';
import MobileBottomNav from './MobileBottomNav.vue';
import MobileNavDrawer from './MobileNavDrawer.vue';
import CommandSearchModal from './CommandSearchModal.vue';
import LoginModal from './LoginModal.vue';
import OfflineBanner from './OfflineBanner.vue';
import ScrollTopButton from './ScrollTopButton.vue';
import UiToastHost from '@/components/ui/UiToastHost.vue';
import UiConfirmHost from '@/components/ui/UiConfirmHost.vue';
import { cn } from '@/lib/utils';

const route = useRoute();
const ui = useUiStore();

const fullBleedRoute = computed(
  () => route.path === '/' || /^\/comic\/[^/]+$/.test(route.path)
);
</script>

<template>
  <div class="relative min-h-dvh overflow-x-clip bg-canvas text-ink">
    <OfflineBanner />
    <AppSidebar />

    <div
      :class="
        cn(
          'flex min-h-dvh flex-col pb-[calc(3.75rem+env(safe-area-inset-bottom))] transition-[padding-left] duration-200 md:pb-0',
          ui.sidebarCollapsed ? 'lg:pl-[68px]' : 'lg:pl-[236px]'
        )
      "
    >
      <AppTopBar />

      <main
        :class="
          cn(
            'mx-auto w-full max-w-[1440px] flex-1 px-4 sm:px-6 lg:px-8',
            fullBleedRoute ? 'pb-8 pt-0' : 'py-5 sm:py-7'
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
    <UiToastHost />
    <UiConfirmHost />
  </div>
</template>
