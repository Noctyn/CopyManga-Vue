<script setup lang="ts">
import { watch } from 'vue';
import { useRoute } from 'vue-router';
import {
  X,
  Home,
  Compass,
  Tags,
  Trophy,
  Layers,
  BookMarked,
  History,
  User,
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

const links = [
  { label: '首页精选', path: '/', icon: Home },
  { label: '漫画发现', path: '/comics', icon: Compass },
  { label: '全部题材', path: '/filter', icon: Tags },
  { label: '排行榜单', path: '/rank', icon: Trophy },
  { label: '编辑专题', path: '/topic', icon: Layers },
  { label: '我的书架', path: '/bookshelf', icon: BookMarked },
  { label: '阅读历史', path: '/history', icon: History },
  { label: '个人中心', path: '/person', icon: User }
];

const themes: Array<{ id: Theme; label: string; icon: typeof Moon }> = [
  { id: 'dark', label: '石墨', icon: Moon },
  { id: 'light', label: '日间', icon: Sun },
  { id: 'amoled', label: '纯黑', icon: Sparkles }
];

watch(
  () => route.fullPath,
  () => {
    ui.mobileDrawerOpen = false;
  }
);
</script>

<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="opacity-0"
      enter-to-class="opacity-100"
      leave-active-class="transition duration-150 ease-in"
      leave-from-class="opacity-100"
      leave-to-class="opacity-0"
    >
      <div
        v-if="ui.mobileDrawerOpen"
        class="fixed inset-0 z-[95] flex bg-black/60 backdrop-blur-xs lg:hidden"
        @click.self="ui.mobileDrawerOpen = false"
      >
        <div
          class="flex h-full w-72 max-w-[82vw] flex-col border-r border-line-strong bg-surface p-4 shadow-panel"
        >
          <div class="flex items-center justify-between border-b border-line pb-3">
            <div class="flex items-center gap-2.5">
              <img src="/favicon.svg?v=1" alt="" width="28" height="28" class="h-7 w-7 rounded-lg" />
              <span class="text-body font-bold text-ink">CopyManga Vue</span>
            </div>
            <button
              type="button"
              aria-label="关闭菜单"
              class="rounded-lg p-1.5 text-ink-3 hover:bg-elevated hover:text-ink"
              @click="ui.mobileDrawerOpen = false"
            >
              <X class="h-4 w-4" />
            </button>
          </div>

          <nav class="flex-1 space-y-1 overflow-y-auto py-4">
            <RouterLink
              v-for="item in links"
              :key="item.path"
              :to="item.path"
              :class="
                cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2.5 text-small font-medium transition',
                  route.path === item.path
                    ? 'bg-accent text-on-accent'
                    : 'text-ink-2 hover:bg-elevated hover:text-ink'
                )
              "
            >
              <component :is="item.icon" class="h-4 w-4" />
              <span>{{ item.label }}</span>
            </RouterLink>
          </nav>

          <div class="space-y-2.5 border-t border-line pt-3">
            <div class="grid grid-cols-3 gap-1 rounded-lg border border-line bg-elevated p-0.5">
              <button
                v-for="t in themes"
                :key="t.id"
                type="button"
                :class="
                  cn(
                    'flex items-center justify-center gap-1 rounded-md py-1.5 text-micro font-medium transition',
                    themeStore.theme === t.id ? 'bg-surface text-accent' : 'text-ink-3'
                  )
                "
                @click="themeStore.setTheme(t.id)"
              >
                <component :is="t.icon" class="h-3 w-3" />
                <span>{{ t.label }}</span>
              </button>
            </div>

            <button
              type="button"
              class="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-caption text-ink-2 hover:bg-elevated"
              @click="ui.setOpenInNewTab(!ui.openInNewTab)"
            >
              <span class="flex items-center gap-2">
                <ExternalLink class="h-3.5 w-3.5 text-ink-3" />
                新标签页打开漫画
              </span>
              <span class="text-micro font-semibold text-accent">
                {{ ui.openInNewTab ? '开' : '关' }}
              </span>
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
