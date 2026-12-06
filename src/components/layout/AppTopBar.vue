<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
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
  ChevronDown
} from 'lucide-vue-next';
import { useAuthStore } from '@/stores/auth';
import { useThemeStore } from '@/stores/theme';
import { useUiStore } from '@/stores/ui';
import UiAvatar from '@/components/ui/UiAvatar.vue';
import { cn } from '@/lib/utils';

const route = useRoute();
const auth = useAuthStore();
const themeStore = useThemeStore();
const ui = useUiStore();

const scrolled = ref(false);
const menuOpen = ref(false);
const menuRef = ref<HTMLDivElement | null>(null);

const overHero = computed(
  () => route.path === '/' || /^\/comic\/[^/]+$/.test(route.path)
);

const isTransparent = computed(() => overHero.value && !scrolled.value);

function onScroll() {
  scrolled.value = window.scrollY > 24;
}

function onPointerDown(e: PointerEvent) {
  if (menuRef.value && !menuRef.value.contains(e.target as Node)) {
    menuOpen.value = false;
  }
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    menuOpen.value = false;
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
  <header
    :class="
      cn(
        'sticky top-0 z-30 h-14 w-full transition-colors duration-200',
        isTransparent
          ? 'border-b border-transparent bg-gradient-to-b from-black/55 to-transparent text-media-ink'
          : 'glass-bar border-b border-line text-ink'
      )
    "
  >
    <div class="mx-auto flex h-full max-w-[1440px] items-center gap-2 px-3 sm:gap-3 sm:px-6 lg:px-8">
      <!-- Mobile menu & brand -->
      <div class="flex min-w-0 items-center gap-2 lg:hidden">
        <button
          type="button"
          aria-label="打开导航菜单"
          class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line/70 bg-surface/80 text-ink transition hover:border-line-strong touch-44"
          @click="ui.mobileDrawerOpen = true"
        >
          <Menu class="h-4.5 w-4.5" />
        </button>
        <RouterLink to="/" class="flex min-w-0 items-center gap-2">
          <img
            src="/favicon.svg?v=1"
            alt="CopyManga"
            width="28"
            height="28"
            class="h-7 w-7 shrink-0 rounded-lg"
          />
          <span class="truncate text-body font-bold tracking-tight">CopyManga</span>
        </RouterLink>
      </div>

      <!-- Command Search trigger: compact icon on <sm so 390px mobile never overflows -->
      <button
        type="button"
        aria-label="打开快速搜索"
        :class="
          cn(
            'ml-auto flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border text-caption transition sm:ml-0 sm:w-72 sm:justify-start sm:gap-2 sm:px-3 md:w-80',
            isTransparent
              ? 'border-white/20 bg-black/35 text-white/85 backdrop-blur-md hover:border-white/35 hover:bg-black/45'
              : 'border-line bg-elevated/85 text-ink-3 hover:border-line-strong hover:text-ink-2'
          )
        "
        @click="ui.searchModalOpen = true"
      >
        <Search class="h-4 w-4 shrink-0 sm:h-3.5 sm:w-3.5" />
        <span class="hidden flex-1 truncate text-left sm:inline">搜索漫画、作者…</span>
        <kbd
          :class="
            cn(
              'hidden rounded px-1.5 py-0.5 text-[10px] font-medium sm:inline-block',
              isTransparent ? 'bg-white/15 text-white/85' : 'border border-line bg-surface text-ink-3'
            )
          "
        >
          ⌘K
        </kbd>
      </button>

      <div class="flex shrink-0 items-center gap-2 sm:ml-auto">
        <!-- Theme cycle -->
        <button
          type="button"
          :aria-label="`切换主题（当前：${themeStore.theme}）`"
          :class="
            cn(
              'flex h-9 w-9 items-center justify-center rounded-xl border transition touch-44',
              isTransparent
                ? 'border-white/20 bg-black/35 text-white backdrop-blur-md hover:border-white/40'
                : 'border-line bg-surface text-ink-2 hover:border-line-strong hover:text-ink'
            )
          "
          @click="themeStore.cycleTheme()"
        >
          <Sun v-if="themeStore.theme === 'light'" class="h-4 w-4 text-accent" />
          <Sparkles v-else-if="themeStore.theme === 'amoled'" class="h-4 w-4 text-accent" />
          <Moon v-else class="h-4 w-4 text-accent" />
        </button>

        <!-- Account -->
        <div v-if="auth.isAuthenticated" ref="menuRef" class="relative">
          <button
            type="button"
            aria-haspopup="menu"
            :aria-expanded="menuOpen"
            :class="
              cn(
                'flex h-9 items-center gap-2 rounded-xl border pl-1 pr-2.5 text-caption transition',
                isTransparent
                  ? 'border-white/20 bg-black/35 text-white backdrop-blur-md hover:border-white/40'
                  : 'border-line bg-surface text-ink-2 hover:border-line-strong hover:text-ink'
              )
            "
            @click="menuOpen = !menuOpen"
          >
            <UiAvatar
              :src="auth.user?.avatar"
              :name="auth.user?.nickname || auth.user?.username"
              class-name="h-7 w-7"
            />
            <span class="hidden max-w-24 truncate font-medium sm:inline">
              {{ auth.user?.nickname || auth.user?.username || '我的' }}
            </span>
            <ChevronDown
              :class="cn('h-3.5 w-3.5 transition-transform', menuOpen && 'rotate-180')"
            />
          </button>

          <div
            v-if="menuOpen"
            role="menu"
            class="absolute right-0 top-11 z-50 w-56 overflow-hidden rounded-xl border border-line-strong bg-surface p-1.5 text-ink shadow-panel"
          >
            <div class="mb-1 flex items-center gap-2.5 rounded-lg bg-elevated px-2.5 py-2">
              <UiAvatar
                :src="auth.user?.avatar"
                :name="auth.user?.nickname || auth.user?.username"
                class-name="h-8 w-8"
              />
              <div class="min-w-0">
                <p class="truncate text-caption font-semibold text-ink">
                  {{ auth.user?.nickname || auth.user?.username }}
                </p>
                <p class="truncate text-micro text-ink-3">已登录 CopyManga</p>
              </div>
            </div>

            <RouterLink
              to="/person"
              role="menuitem"
              class="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-caption text-ink-2 transition hover:bg-elevated hover:text-ink"
              @click="menuOpen = false"
            >
              <UserIcon class="h-3.5 w-3.5 text-accent" />
              个人中心
            </RouterLink>
            <RouterLink
              to="/bookshelf"
              role="menuitem"
              class="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-caption text-ink-2 transition hover:bg-elevated hover:text-ink"
              @click="menuOpen = false"
            >
              <BookMarked class="h-3.5 w-3.5 text-hot" />
              我的书架
            </RouterLink>
            <RouterLink
              to="/history"
              role="menuitem"
              class="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-caption text-ink-2 transition hover:bg-elevated hover:text-ink"
              @click="menuOpen = false"
            >
              <History class="h-3.5 w-3.5 text-complete" />
              阅读历史
            </RouterLink>

            <button
              type="button"
              class="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-caption text-ink-2 transition hover:bg-elevated hover:text-ink"
              @click="
                menuOpen = false;
                ui.loginModalOpen = true;
              "
            >
              <KeyRound class="h-3.5 w-3.5 text-ink-3" />
              切换凭证
            </button>

            <div class="my-1 h-px bg-line" />

            <button
              type="button"
              class="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-caption text-danger transition hover:bg-danger/10"
              @click="
                menuOpen = false;
                auth.logout();
              "
            >
              <LogOut class="h-3.5 w-3.5" />
              退出登录
            </button>
          </div>
        </div>

        <button
          v-else
          type="button"
          class="flex h-9 items-center gap-1.5 rounded-xl bg-accent px-3.5 text-caption font-semibold text-on-accent transition hover:bg-accent-hi active:scale-95"
          @click="ui.loginModalOpen = true"
        >
          <UserIcon class="h-3.5 w-3.5" />
          <span>登录</span>
        </button>
      </div>
    </div>
  </header>
</template>
