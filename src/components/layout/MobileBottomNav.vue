<script setup lang="ts">
import { useRoute } from 'vue-router';
import { mobileBottomTabs, isNavActive } from './navItems';
import { cn } from '@/lib/utils';

const route = useRoute();
</script>

<template>
  <nav
    aria-label="移动端底部导航"
    class="fixed inset-x-4 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 mx-auto max-w-md lg:hidden"
  >
    <div class="glass-bar grid grid-cols-5 rounded-full p-1.5">
      <RouterLink
        v-for="tab in mobileBottomTabs"
        :key="tab.path"
        :to="tab.path"
        :aria-current="isNavActive(tab.path, route.path) ? 'page' : undefined"
        :class="
          cn(
            'flex flex-col items-center justify-center gap-0.5 rounded-full py-1.5 text-[10px] font-medium transition-all duration-200',
            isNavActive(tab.path, route.path)
              ? 'bg-accent-soft text-accent'
              : 'text-ink-3 hover:text-ink'
          )
        "
      >
        <component :is="tab.icon" class="h-[18px] w-[18px]" />
        <span>{{ tab.label }}</span>
      </RouterLink>
    </div>
  </nav>
</template>
