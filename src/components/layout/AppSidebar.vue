<script setup lang="ts">
import { useRoute } from 'vue-router';
import {
  Home,
  Compass,
  Tags,
  Trophy,
  Layers,
  BookMarked,
  History,
  User,
  PanelLeftClose,
  PanelLeftOpen,
  ExternalLink,
  Moon,
  Sun,
  Sparkles
} from 'lucide-vue-next';
import { useUiStore } from '@/stores/ui';
import { useThemeStore, type Theme } from '@/stores/theme';
import { cn } from '@/lib/utils';

const route = useRoute();
const ui = useUiStore();
const themeStore = useThemeStore();

const discoverLinks = [
  { label: '首页精选', path: '/', icon: Home },
  { label: '漫画发现', path: '/comics', icon: Compass },
  { label: '全部题材', path: '/filter', icon: Tags },
  { label: '排行榜单', path: '/rank', icon: Trophy },
  { label: '编辑专题', path: '/topic', icon: Layers }
];

const libraryLinks = [
  { label: '我的书架', path: '/bookshelf', icon: BookMarked },
  { label: '阅读历史', path: '/history', icon: History },
  { label: '个人中心', path: '/person', icon: User }
];

const themes: Array<{ id: Theme; label: string; icon: typeof Moon }> = [
  { id: 'dark', label: '石墨', icon: Moon },
  { id: 'light', label: '日间', icon: Sun },
  { id: 'amoled', label: '纯黑', icon: Sparkles }
];

function isActive(path: string): boolean {
  if (path === '/') return route.path === '/';
  if (path === '/history') {
    return route.path.startsWith('/history') || route.path.includes('/liulan');
  }
  if (path === '/person') {
    return route.path === '/person' || route.path === '/web/person/home';
  }
  return route.path.startsWith(path);
}
</script>

<template>
  <aside
    :class="
      cn(
        'fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-line bg-surface transition-[width] duration-200 ease-out lg:flex',
        ui.sidebarCollapsed ? 'w-[68px]' : 'w-[236px]'
      )
    "
    aria-label="主导航侧栏"
  >
    <!-- Brand -->
    <div class="flex h-14 items-center justify-between border-b border-line px-3.5">
      <RouterLink
        to="/"
        class="flex min-w-0 items-center gap-2.5 overflow-hidden"
        :title="ui.sidebarCollapsed ? 'CopyManga 首页' : undefined"
      >
        <img
          src="/favicon.svg?v=1"
          alt="CopyManga"
          width="32"
          height="32"
          class="h-8 w-8 shrink-0 rounded-lg"
        />
        <span
          v-if="!ui.sidebarCollapsed"
          class="truncate text-[15px] font-bold tracking-tight text-ink"
        >
          CopyManga
        </span>
      </RouterLink>

      <button
        v-if="!ui.sidebarCollapsed"
        type="button"
        aria-label="收起侧栏"
        class="rounded-lg p-1.5 text-ink-3 transition hover:bg-elevated hover:text-ink"
        @click="ui.toggleSidebar()"
      >
        <PanelLeftClose class="h-4 w-4" />
      </button>
    </div>

    <!-- Expand button when collapsed -->
    <div v-if="ui.sidebarCollapsed" class="flex justify-center border-b border-line py-2">
      <button
        type="button"
        aria-label="展开侧栏"
        class="rounded-lg p-2 text-ink-3 transition hover:bg-elevated hover:text-ink"
        @click="ui.toggleSidebar()"
      >
        <PanelLeftOpen class="h-4 w-4" />
      </button>
    </div>

    <!-- Links -->
    <nav class="flex-1 space-y-5 overflow-y-auto px-2.5 py-4 custom-scroll">
      <div>
        <p
          v-if="!ui.sidebarCollapsed"
          class="mb-1.5 px-2.5 text-micro font-semibold text-ink-3"
        >
          浏览发现
        </p>
        <div class="space-y-0.5">
          <RouterLink
            v-for="item in discoverLinks"
            :key="item.path"
            :to="item.path"
            :title="ui.sidebarCollapsed ? item.label : undefined"
            :aria-current="isActive(item.path) ? 'page' : undefined"
            :class="
              cn(
                'flex items-center gap-3 rounded-lg px-2.5 py-2 text-small font-medium transition-colors',
                ui.sidebarCollapsed && 'justify-center px-0',
                isActive(item.path)
                  ? 'bg-accent text-on-accent'
                  : 'text-ink-2 hover:bg-elevated hover:text-ink'
              )
            "
          >
            <component :is="item.icon" class="h-4 w-4 shrink-0" />
            <span v-if="!ui.sidebarCollapsed" class="truncate">{{ item.label }}</span>
          </RouterLink>
        </div>
      </div>

      <div>
        <p
          v-if="!ui.sidebarCollapsed"
          class="mb-1.5 px-2.5 text-micro font-semibold text-ink-3"
        >
          个人书库
        </p>
        <div class="space-y-0.5">
          <RouterLink
            v-for="item in libraryLinks"
            :key="item.path"
            :to="item.path"
            :title="ui.sidebarCollapsed ? item.label : undefined"
            :aria-current="isActive(item.path) ? 'page' : undefined"
            :class="
              cn(
                'flex items-center gap-3 rounded-lg px-2.5 py-2 text-small font-medium transition-colors',
                ui.sidebarCollapsed && 'justify-center px-0',
                isActive(item.path)
                  ? 'bg-accent text-on-accent'
                  : 'text-ink-2 hover:bg-elevated hover:text-ink'
              )
            "
          >
            <component :is="item.icon" class="h-4 w-4 shrink-0" />
            <span v-if="!ui.sidebarCollapsed" class="truncate">{{ item.label }}</span>
          </RouterLink>
        </div>
      </div>
    </nav>

    <!-- Bottom preferences -->
    <div class="space-y-2.5 border-t border-line p-3">
      <div
        v-if="!ui.sidebarCollapsed"
        class="grid grid-cols-3 gap-1 rounded-lg border border-line bg-elevated p-0.5"
        role="group"
        aria-label="主题切换"
      >
        <button
          v-for="t in themes"
          :key="t.id"
          type="button"
          :class="
            cn(
              'flex items-center justify-center gap-1 rounded-md py-1 text-micro font-medium transition',
              themeStore.theme === t.id
                ? 'bg-surface text-accent shadow-xs'
                : 'text-ink-3 hover:text-ink'
            )
          "
          @click="themeStore.setTheme(t.id)"
        >
          <component :is="t.icon" class="h-3 w-3" />
          <span>{{ t.label }}</span>
        </button>
      </div>

      <button
        v-if="!ui.sidebarCollapsed"
        type="button"
        class="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-caption text-ink-2 transition hover:bg-elevated hover:text-ink"
        @click="ui.setOpenInNewTab(!ui.openInNewTab)"
      >
        <span class="flex items-center gap-2">
          <ExternalLink class="h-3.5 w-3.5 text-ink-3" />
          <span>新标签页打开</span>
        </span>
        <span
          :class="
            cn(
              'rounded px-1.5 py-0.5 text-micro font-semibold',
              ui.openInNewTab ? 'bg-accent-soft text-accent' : 'bg-elevated text-ink-3'
            )
          "
        >
          {{ ui.openInNewTab ? '开' : '关' }}
        </span>
      </button>

      <button
        v-else
        type="button"
        title="切换主题"
        class="flex w-full items-center justify-center rounded-lg p-2 text-ink-2 transition hover:bg-elevated hover:text-accent"
        @click="themeStore.cycleTheme()"
      >
        <Sun v-if="themeStore.theme === 'light'" class="h-4 w-4" />
        <Sparkles v-else-if="themeStore.theme === 'amoled'" class="h-4 w-4" />
        <Moon v-else class="h-4 w-4" />
      </button>
    </div>
  </aside>
</template>
