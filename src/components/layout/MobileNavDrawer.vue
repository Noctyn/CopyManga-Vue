<script setup lang="ts">
import { onUnmounted, watch } from 'vue';
import { useRoute } from 'vue-router';
import { X, ExternalLink } from 'lucide-vue-next';
import { useUiStore } from '@/stores/ui';
import { useThemeStore, type Theme } from '@/stores/theme';
import BrandLogo from './BrandLogo.vue';
import { drawerNavGroups, isNavActive } from './navItems';
import { cn } from '@/lib/utils';

const route = useRoute();
const ui = useUiStore();
const themeStore = useThemeStore();

const themes: Array<{ id: Theme; label: string; bg: string; dot: string }> = [
  { id: 'dark', label: '暗夜', bg: '#141726', dot: '#A78BFA' },
  { id: 'light', label: '明亮', bg: '#FFFFFF', dot: '#6D28D9' },
  { id: 'amoled', label: '纯黑', bg: '#050508', dot: '#C9F73A' }
];

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && ui.mobileDrawerOpen) {
    ui.mobileDrawerOpen = false;
  }
}

watch(
  () => route.fullPath,
  () => {
    ui.mobileDrawerOpen = false;
  }
);

watch(
  () => ui.mobileDrawerOpen,
  (open) => {
    if (open) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', onKeydown);
    } else {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKeydown);
    }
  }
);

onUnmounted(() => {
  if (ui.mobileDrawerOpen) document.body.style.overflow = '';
  window.removeEventListener('keydown', onKeydown);
});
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
        class="fixed inset-0 z-[95] flex justify-end bg-black/60 p-2 backdrop-blur-sm lg:hidden"
        @click.self="ui.mobileDrawerOpen = false"
      >
        <Transition
          appear
          enter-active-class="transition duration-200 ease-[cubic-bezier(0.16,1,0.3,1)]"
          enter-from-class="translate-x-full opacity-60"
          enter-to-class="translate-x-0 opacity-100"
        >
          <div
            class="flex h-full w-[min(21rem,90vw)] flex-col overflow-hidden rounded-[24px] border border-line-strong bg-surface/95 shadow-panel backdrop-blur-xl"
            role="dialog"
            aria-modal="true"
            aria-label="导航菜单"
          >
            <div class="flex items-center justify-between border-b border-line px-4 py-3.5">
              <BrandLogo size="sm" />
              <button
                type="button"
                aria-label="关闭菜单"
                class="flex h-9 w-9 items-center justify-center rounded-full text-ink-2 transition hover:bg-elevated hover:text-ink"
                @click="ui.mobileDrawerOpen = false"
              >
                <X class="h-4 w-4" />
              </button>
            </div>

            <nav class="flex-1 space-y-5 overflow-y-auto px-3 pt-4 pb-6">
              <div v-for="group in drawerNavGroups" :key="group.title">
                <p class="mb-1.5 px-3 text-[10px] font-semibold tracking-widest text-ink-3 uppercase">
                  {{ group.title }}
                </p>
                <div class="space-y-0.5">
                  <RouterLink
                    v-for="item in group.items"
                    :key="item.path"
                    :to="item.path"
                    :aria-current="isNavActive(item.path, route.path) ? 'page' : undefined"
                    :class="
                      cn(
                        'flex min-h-11 items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-medium transition',
                        isNavActive(item.path, route.path)
                          ? 'bg-accent-soft text-accent'
                          : 'text-ink-2 hover:bg-elevated hover:text-ink'
                      )
                    "
                  >
                    <component
                      :is="item.icon"
                      :class="
                        cn(
                          'h-4 w-4',
                          isNavActive(item.path, route.path) ? 'text-accent' : 'text-ink-3'
                        )
                      "
                    />
                    <span>{{ item.label }}</span>
                  </RouterLink>
                </div>
              </div>
            </nav>

            <div class="space-y-3 border-t border-line p-4">
              <div class="grid grid-cols-3 gap-2">
                <button
                  v-for="t in themes"
                  :key="t.id"
                  type="button"
                  :class="
                    cn(
                      'flex flex-col items-center gap-1.5 rounded-2xl border p-2 text-xs font-medium transition',
                      themeStore.theme === t.id
                        ? 'border-accent bg-accent-soft text-accent'
                        : 'border-line bg-elevated/50 text-ink-3 hover:text-ink'
                    )
                  "
                  @click="themeStore.setTheme(t.id)"
                >
                  <span
                    class="flex h-8 w-full items-center justify-center rounded-xl ring-1 ring-line"
                    :style="{ backgroundColor: t.bg }"
                  >
                    <span class="h-2.5 w-2.5 rounded-full" :style="{ backgroundColor: t.dot }" />
                  </span>
                  {{ t.label }}
                </button>
              </div>

              <button
                type="button"
                role="switch"
                :aria-checked="ui.openInNewTab"
                class="flex w-full items-center justify-between rounded-2xl bg-elevated/60 px-3.5 py-2.5 text-xs text-ink-2 transition hover:bg-elevated"
                @click="ui.setOpenInNewTab(!ui.openInNewTab)"
              >
                <span class="flex items-center gap-2">
                  <ExternalLink class="h-3.5 w-3.5 text-ink-3" />
                  新标签页打开漫画
                </span>
                <span
                  :class="
                    cn(
                      'relative inline-flex h-5.5 w-10 items-center rounded-full transition-colors',
                      ui.openInNewTab ? 'bg-accent' : 'bg-line-strong'
                    )
                  "
                >
                  <span
                    :class="
                      cn(
                        'inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform',
                        ui.openInNewTab ? 'translate-x-5' : 'translate-x-0.5'
                      )
                    "
                  />
                </span>
              </button>
            </div>
          </div>
        </Transition>
      </div>
    </Transition>
  </Teleport>
</template>
