<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import {
  Search,
  Menu,
  Sun,
  Moon,
  Sparkles,
  User as UserIcon,
  BookMarked,
  History,
  KeyRound,
  LogOut,
  ChevronDown,
  Check
} from 'lucide-vue-next';
import { useAuthStore } from '@/stores/auth';
import { useThemeStore, type Theme } from '@/stores/theme';
import { useUiStore } from '@/stores/ui';
import UiAvatar from '@/components/ui/UiAvatar.vue';
import BrandLogo from './BrandLogo.vue';
import { isNavActive, primaryNavItems } from './navItems';
import { cn } from '@/lib/utils';

const route = useRoute();
const auth = useAuthStore();
const themeStore = useThemeStore();
const ui = useUiStore();

const scrolled = ref(false);
const accountOpen = ref(false);
const themeOpen = ref(false);
const accountRef = ref<HTMLDivElement | null>(null);
const themeRef = ref<HTMLDivElement | null>(null);

const overHero = computed(
  () => route.path === '/' || /^\/comic\/[^/]+$/.test(route.path)
);

const isTransparent = computed(() => overHero.value && !scrolled.value);

const themes: Array<{ id: Theme; label: string; desc: string; swatch: string; icon: typeof Moon }> = [
  { id: 'dark', label: '暗夜', desc: '深空紫黑', swatch: '#0B0D16', icon: Moon },
  { id: 'light', label: '明亮', desc: '微紫冷白', swatch: '#F5F6FC', icon: Sun },
  { id: 'amoled', label: '纯黑', desc: 'OLED 省电', swatch: '#000000', icon: Sparkles }
];

const activeThemeIcon = computed(() => {
  if (themeStore.theme === 'light') return Sun;
  if (themeStore.theme === 'amoled') return Sparkles;
  return Moon;
});

function onScroll() {
  scrolled.value = window.scrollY > 36;
}

function onPointerDown(e: PointerEvent) {
  const target = e.target as Node;
  if (accountRef.value && !accountRef.value.contains(target)) accountOpen.value = false;
  if (themeRef.value && !themeRef.value.contains(target)) themeOpen.value = false;
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    accountOpen.value = false;
    themeOpen.value = false;
    return;
  }
  const target = e.target as HTMLElement | null;
  const inInput =
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement ||
    target?.isContentEditable;

  if ((e.metaKey || e.ctrlKey) && (e.key.toLowerCase() === 'k' || e.code === 'KeyK')) {
    e.preventDefault();
    ui.searchModalOpen = true;
    return;
  }
  if (!inInput && !e.metaKey && !e.ctrlKey && !e.altKey && e.key === '/') {
    e.preventDefault();
    ui.searchModalOpen = true;
  }
}

watch(
  () => route.path,
  () => {
    accountOpen.value = false;
    themeOpen.value = false;
  }
);

onMounted(() => {
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });
  document.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('keydown', onKeydown, { capture: true });
});

onUnmounted(() => {
  window.removeEventListener('scroll', onScroll);
  document.removeEventListener('pointerdown', onPointerDown);
  window.removeEventListener('keydown', onKeydown, { capture: true });
});
</script>

<template>
  <header class="pointer-events-none fixed inset-x-0 top-0 z-40">
    <div
      class="pointer-events-none mx-auto mt-[max(0.75rem,env(safe-area-inset-top))] w-full max-w-[1200px] px-4 sm:px-6 lg:px-8"
    >
      <div
        :class="
          cn(
            'pointer-events-auto flex h-16 items-center gap-2 rounded-[22px] px-2.5 transition-all duration-300 sm:gap-3 sm:px-4',
            isTransparent
              ? 'border border-white/12 bg-[#0F111C]/80 text-white shadow-panel backdrop-blur-xl'
              : 'glass-bar text-ink'
          )
        "
      >
        <RouterLink to="/" aria-label="CopyManga 首页" class="flex shrink-0 items-center rounded-xl">
          <BrandLogo :light-text="isTransparent" />
        </RouterLink>

        <nav aria-label="主导航" class="hidden items-center gap-0.5 lg:flex lg:pl-3">
          <RouterLink
            v-for="item in primaryNavItems"
            :key="item.path"
            :to="item.path"
            :aria-current="isNavActive(item.path, route.path) ? 'page' : undefined"
            :class="
              cn(
                'rounded-full px-3.5 py-2 text-[13px] font-medium transition-all duration-200',
                isNavActive(item.path, route.path)
                  ? isTransparent
                    ? 'bg-white/15 font-semibold text-white'
                    : 'bg-accent-soft font-semibold text-accent'
                  : isTransparent
                    ? 'text-white/78 hover:bg-white/10 hover:text-white'
                    : 'text-ink-2 hover:bg-elevated hover:text-ink'
              )
            "
          >
            {{ item.label }}
          </RouterLink>
        </nav>

        <div class="min-w-2 flex-1" />

        <button
          type="button"
          aria-label="打开快速搜索"
          :class="
            cn(
              'hidden h-10 items-center gap-2.5 rounded-full border px-4 text-xs transition xl:flex xl:w-52 2xl:w-64',
              isTransparent
                ? 'border-white/15 bg-white/8 text-white/75 hover:border-white/30 hover:bg-white/12'
                : 'border-line bg-elevated/80 text-ink-3 hover:border-accent/35 hover:text-ink-2'
            )
          "
          @click="ui.searchModalOpen = true"
        >
          <Search class="h-3.5 w-3.5 shrink-0" />
          <span class="flex-1 truncate text-left">搜索漫画、作者…</span>
          <kbd
            :class="
              cn(
                'rounded-md px-1.5 py-0.5 font-sans text-[10px] font-medium',
                isTransparent ? 'bg-white/12 text-white/80' : 'bg-surface text-ink-3 ring-1 ring-line'
              )
            "
          >
            ⌘K
          </kbd>
        </button>

        <div class="flex shrink-0 items-center gap-1 sm:gap-1.5">
          <button
            type="button"
            aria-label="打开快速搜索"
            :class="
              cn(
                'flex h-10 w-10 items-center justify-center rounded-full transition xl:hidden',
                isTransparent
                  ? 'text-white/85 hover:bg-white/10 hover:text-white'
                  : 'text-ink-2 hover:bg-elevated hover:text-ink'
              )
            "
            @click="ui.searchModalOpen = true"
          >
            <Search class="h-[18px] w-[18px]" />
          </button>

          <div ref="themeRef" class="relative">
            <button
              type="button"
              aria-label="选择主题"
              aria-haspopup="menu"
              :aria-expanded="themeOpen"
              :class="
                cn(
                  'flex h-10 w-10 items-center justify-center rounded-full transition',
                  isTransparent
                    ? 'text-white/85 hover:bg-white/10 hover:text-white'
                    : 'text-ink-2 hover:bg-elevated hover:text-ink'
                )
              "
              @click="themeOpen = !themeOpen; accountOpen = false"
            >
              <component :is="activeThemeIcon" class="h-[18px] w-[18px]" />
            </button>

            <Transition
              enter-active-class="transition duration-150 ease-out"
              enter-from-class="translate-y-1 scale-95 opacity-0"
              enter-to-class="translate-y-0 scale-100 opacity-100"
              leave-active-class="transition duration-100 ease-in"
              leave-from-class="opacity-100"
              leave-to-class="opacity-0"
            >
              <div
                v-if="themeOpen"
                role="menu"
                class="absolute right-0 top-12 z-50 w-44 rounded-2xl border border-line-strong bg-surface p-1.5 text-ink shadow-panel"
              >
                <button
                  v-for="t in themes"
                  :key="t.id"
                  type="button"
                  role="menuitemradio"
                  :aria-checked="themeStore.theme === t.id"
                  class="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition hover:bg-elevated"
                  @click="themeStore.setTheme(t.id); themeOpen = false"
                >
                  <span
                    class="h-4 w-4 shrink-0 rounded-full ring-1 ring-line-strong"
                    :style="{ backgroundColor: t.swatch }"
                  />
                  <span class="flex-1">
                    <span class="block text-xs font-semibold text-ink">{{ t.label }}</span>
                    <span class="block text-[10px] text-ink-3">{{ t.desc }}</span>
                  </span>
                  <Check v-if="themeStore.theme === t.id" class="h-3.5 w-3.5 text-accent" />
                </button>
              </div>
            </Transition>
          </div>

          <div v-if="auth.isAuthenticated" ref="accountRef" class="relative">
            <button
              type="button"
              aria-haspopup="menu"
              :aria-expanded="accountOpen"
              :class="
                cn(
                  'flex h-10 items-center gap-2 rounded-full pl-1 pr-2 text-xs transition sm:pr-2.5',
                  isTransparent
                    ? 'text-white hover:bg-white/10'
                    : 'text-ink-2 hover:bg-elevated hover:text-ink'
                )
              "
              @click="accountOpen = !accountOpen; themeOpen = false"
            >
              <UiAvatar
                :src="auth.user?.avatar"
                :name="auth.user?.nickname || auth.user?.username"
                class-name="h-8 w-8 ring-2 ring-accent/25"
              />
              <span class="hidden max-w-24 truncate font-medium sm:inline">
                {{ auth.user?.nickname || auth.user?.username || '我的' }}
              </span>
              <ChevronDown
                :class="
                  cn(
                    'hidden h-3 w-3 transition-transform sm:block',
                    accountOpen && 'rotate-180'
                  )
                "
              />
            </button>

            <Transition
              enter-active-class="transition duration-150 ease-out"
              enter-from-class="translate-y-1 scale-95 opacity-0"
              enter-to-class="translate-y-0 scale-100 opacity-100"
              leave-active-class="transition duration-100 ease-in"
              leave-from-class="opacity-100"
              leave-to-class="opacity-0"
            >
              <div
                v-if="accountOpen"
                role="menu"
                class="absolute right-0 top-12 z-50 w-56 overflow-hidden rounded-2xl border border-line-strong bg-surface p-1.5 text-ink shadow-panel"
              >
                <div class="mb-1 flex items-center gap-2.5 rounded-xl bg-elevated px-3 py-2.5">
                  <UiAvatar
                    :src="auth.user?.avatar"
                    :name="auth.user?.nickname || auth.user?.username"
                    class-name="h-8 w-8"
                  />
                  <div class="min-w-0">
                    <p class="truncate text-xs font-semibold text-ink">
                      {{ auth.user?.nickname || auth.user?.username }}
                    </p>
                    <p class="truncate text-[11px] text-ink-3">已同步云端账号</p>
                  </div>
                </div>

                <RouterLink
                  to="/person"
                  role="menuitem"
                  class="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs text-ink-2 transition hover:bg-elevated hover:text-ink"
                >
                  <UserIcon class="h-3.5 w-3.5 text-accent" />
                  个人中心
                </RouterLink>
                <RouterLink
                  to="/bookshelf"
                  role="menuitem"
                  class="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs text-ink-2 transition hover:bg-elevated hover:text-ink"
                >
                  <BookMarked class="h-3.5 w-3.5 text-hot" />
                  我的书架
                </RouterLink>
                <RouterLink
                  to="/history"
                  role="menuitem"
                  class="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs text-ink-2 transition hover:bg-elevated hover:text-ink"
                >
                  <History class="h-3.5 w-3.5 text-complete" />
                  阅读历史
                </RouterLink>
                <button
                  type="button"
                  role="menuitem"
                  class="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs text-ink-2 transition hover:bg-elevated hover:text-ink"
                  @click="accountOpen = false; ui.loginModalOpen = true"
                >
                  <KeyRound class="h-3.5 w-3.5 text-ink-3" />
                  切换凭证
                </button>

                <div class="my-1 h-px bg-line" />

                <button
                  type="button"
                  role="menuitem"
                  class="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs text-danger transition hover:bg-danger/10"
                  @click="accountOpen = false; auth.logout()"
                >
                  <LogOut class="h-3.5 w-3.5" />
                  退出登录
                </button>
              </div>
            </Transition>
          </div>

          <button
            v-else
            type="button"
            aria-label="登录"
            :class="
              cn(
                'flex h-10 items-center justify-center gap-1.5 rounded-full px-2.5 text-xs font-semibold transition active:scale-95 sm:px-3.5',
                isTransparent
                  ? 'bg-white text-black hover:bg-white/90'
                  : 'bg-accent text-on-accent shadow-glow-sm hover:bg-accent-hi'
              )
            "
            @click="ui.loginModalOpen = true"
          >
            <UserIcon class="h-3.5 w-3.5" />
            <span class="hidden sm:inline">登录</span>
          </button>

          <button
            type="button"
            aria-label="打开导航菜单"
            :class="
              cn(
                'flex h-10 w-10 items-center justify-center rounded-full transition lg:hidden',
                isTransparent
                  ? 'text-white/85 hover:bg-white/10 hover:text-white'
                  : 'text-ink-2 hover:bg-elevated hover:text-ink'
              )
            "
            @click="ui.mobileDrawerOpen = true"
          >
            <Menu class="h-[18px] w-[18px]" />
          </button>
        </div>
      </div>
    </div>
  </header>
</template>
