<script setup lang="ts">
import { useRoute } from 'vue-router';
import { Home, Compass, Trophy, BookMarked, User } from 'lucide-vue-next';
import { cn } from '@/lib/utils';

const route = useRoute();

const tabs = [
  { label: '首页', path: '/', icon: Home },
  { label: '发现', path: '/comics', icon: Compass },
  { label: '排行', path: '/rank', icon: Trophy },
  { label: '书架', path: '/bookshelf', icon: BookMarked },
  { label: '我的', path: '/person', icon: User }
];

function isActive(path: string): boolean {
  if (path === '/') return route.path === '/';
  if (path === '/person') {
    return route.path === '/person' || route.path === '/web/person/home';
  }
  return route.path.startsWith(path);
}
</script>

<template>
  <nav
    aria-label="移动端底部导航"
    class="glass-bar fixed inset-x-0 bottom-0 z-40 border-t border-line pb-[env(safe-area-inset-bottom)] md:hidden"
  >
    <div class="grid h-15 grid-cols-5">
      <RouterLink
        v-for="tab in tabs"
        :key="tab.path"
        :to="tab.path"
        :aria-current="isActive(tab.path) ? 'page' : undefined"
        :class="
          cn(
            'relative flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors',
            isActive(tab.path) ? 'text-accent' : 'text-ink-3 hover:text-ink'
          )
        "
      >
        <span
          v-if="isActive(tab.path)"
          class="absolute top-0 h-0.5 w-8 rounded-full bg-accent"
          aria-hidden="true"
        />
        <component :is="tab.icon" class="h-4.5 w-4.5" />
        <span>{{ tab.label }}</span>
      </RouterLink>
    </div>
  </nav>
</template>
