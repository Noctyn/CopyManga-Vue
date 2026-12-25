<script setup lang="ts">
import { nextTick, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { Search, X, ArrowRight, Clock, Loader2, Trash2, CornerDownLeft } from 'lucide-vue-next';
import { searchComics } from '@/services/api';
import type { ComicItem } from '@/services/types';
import { useUiStore } from '@/stores/ui';
import { useDebounce } from '@/composables/useDebounce';
import UiModal from '@/components/ui/UiModal.vue';
import SmartImage from '@/components/ui/SmartImage.vue';
import { cn } from '@/lib/utils';

const props = defineProps<{
  open: boolean;
}>();

const emit = defineEmits<{
  close: [];
}>();

const router = useRouter();
const ui = useUiStore();

const query = ref('');
const debouncedQuery = useDebounce(query, 280);
const results = ref<ComicItem[]>([]);
const loading = ref(false);
const activeIdx = ref(-1);
const inputRef = ref<HTMLInputElement | null>(null);

watch(
  () => props.open,
  async (isOpen) => {
    if (isOpen) {
      activeIdx.value = -1;
      await nextTick();
      inputRef.value?.focus();
    }
  }
);

watch(debouncedQuery, async (val) => {
  const clean = val.trim();
  if (!clean) {
    results.value = [];
    loading.value = false;
    return;
  }
  loading.value = true;
  try {
    const res = await searchComics(clean, '', 0, 6);
    if (debouncedQuery.value.trim() === clean) {
      results.value = res.list || [];
      activeIdx.value = results.value.length > 0 ? 0 : -1;
    }
  } catch {
    results.value = [];
  } finally {
    loading.value = false;
  }
});

function goToComic(pathWord: string) {
  if (query.value.trim()) ui.pushRecentSearch(query.value.trim());
  emit('close');
  router.push(`/comic/${pathWord}`);
}

function submitFullSearch(term?: string) {
  const clean = (term ?? query.value).trim();
  if (!clean) return;
  ui.pushRecentSearch(clean);
  emit('close');
  router.push(`/search?q=${encodeURIComponent(clean)}`);
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'ArrowDown') {
    e.preventDefault();
    if (results.value.length > 0) {
      activeIdx.value = (activeIdx.value + 1) % results.value.length;
    }
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    if (results.value.length > 0) {
      activeIdx.value = (activeIdx.value - 1 + results.value.length) % results.value.length;
    }
  } else if (e.key === 'Enter') {
    e.preventDefault();
    const selected = results.value[activeIdx.value];
    if (selected && query.value.trim()) {
      goToComic(selected.path_word);
    } else {
      submitFullSearch();
    }
  }
}
</script>

<template>
  <UiModal
    :open="open"
    hide-close
    placement="top"
    panel-class="max-w-2xl p-0"
    aria-label="快速搜索漫画"
    @close="emit('close')"
  >
    <div class="flex items-center gap-3 border-b border-line px-4 py-3.5 sm:px-5">
      <Search class="h-5 w-5 shrink-0 text-accent" />
      <input
        ref="inputRef"
        v-model="query"
        type="text"
        placeholder="搜索漫画名称、作者…"
        aria-label="全局快速搜索"
        class="h-8 min-w-0 flex-1 bg-transparent text-[15px] text-ink placeholder:text-ink-3 focus:outline-none"
        @keydown="onKeydown"
      />
      <Loader2 v-if="loading" class="h-4 w-4 shrink-0 animate-spin text-accent" />
      <button
        v-if="query"
        type="button"
        aria-label="清空输入"
        class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-ink-3 transition hover:bg-elevated hover:text-ink"
        @click="query = ''"
      >
        <X class="h-3.5 w-3.5" />
      </button>
      <kbd
        class="hidden shrink-0 rounded-md bg-elevated px-2 py-1 text-[10px] font-semibold tracking-wider text-ink-3 sm:inline-block"
      >
        ESC
      </kbd>
    </div>

    <div class="max-h-[min(58vh,26rem)] overflow-y-auto p-3">
      <template v-if="query.trim()">
        <div v-if="results.length > 0" class="space-y-1">
          <button
            v-for="(item, idx) in results"
            :key="item.path_word"
            type="button"
            :class="
              cn(
                'flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition-all duration-150',
                idx === activeIdx
                  ? 'bg-accent-soft ring-1 ring-accent/25'
                  : 'hover:bg-elevated'
              )
            "
            @mouseenter="activeIdx = idx"
            @click="goToComic(item.path_word)"
          >
            <SmartImage
              :src="item.cover"
              :alt="item.name"
              wrapper-class="aspect-[3/4] w-11 shrink-0 rounded-lg"
            />
            <div class="min-w-0 flex-1">
              <p class="truncate text-sm font-semibold text-ink">{{ item.name }}</p>
              <p class="mt-0.5 truncate text-xs text-ink-3">
                {{ item.author?.map((a) => a.name).join(' / ') || 'CopyManga 收录作品' }}
              </p>
            </div>
            <span
              v-if="idx === activeIdx"
              class="hidden items-center gap-1 rounded-md bg-surface px-1.5 py-0.5 text-[10px] text-accent sm:inline-flex"
            >
              <CornerDownLeft class="h-3 w-3" />
              打开
            </span>
            <ArrowRight v-else class="h-4 w-4 shrink-0 text-ink-3" />
          </button>

          <button
            type="button"
            class="mt-2 flex w-full items-center justify-center gap-1.5 rounded-full bg-accent-soft py-2.5 text-xs font-semibold text-accent transition hover:bg-accent/20"
            @click="submitFullSearch()"
          >
            查看「{{ query.trim() }}」的全部搜索结果
            <ArrowRight class="h-3.5 w-3.5" />
          </button>
        </div>

        <div v-else-if="!loading" class="px-4 py-12 text-center">
          <p class="text-sm text-ink-2">未找到与「{{ query.trim() }}」直接匹配的联想结果</p>
          <p class="mt-1.5 text-xs text-ink-3">按回车进入完整搜索页，支持按作者与题材查找</p>
          <button
            type="button"
            class="mt-4 rounded-full bg-accent px-4 py-2 text-xs font-semibold text-on-accent transition hover:bg-accent-hi"
            @click="submitFullSearch()"
          >
            在搜索页继续查找
          </button>
        </div>
      </template>

      <template v-else>
        <div v-if="ui.recentSearches.length > 0" class="space-y-3 p-2">
          <div class="flex items-center justify-between text-xs text-ink-3">
            <span class="flex items-center gap-1.5 font-medium">
              <Clock class="h-3.5 w-3.5" />
              最近搜索
            </span>
            <button
              type="button"
              class="flex items-center gap-1 transition hover:text-danger"
              @click="ui.clearRecentSearches()"
            >
              <Trash2 class="h-3 w-3" />
              清空记录
            </button>
          </div>
          <div class="flex flex-wrap gap-2">
            <button
              v-for="term in ui.recentSearches"
              :key="term"
              type="button"
              class="rounded-full bg-elevated px-3.5 py-1.5 text-xs text-ink-2 transition hover:bg-accent-soft hover:text-accent"
              @click="submitFullSearch(term)"
            >
              {{ term }}
            </button>
          </div>
        </div>

        <div v-else class="px-4 py-12 text-center">
          <p class="text-sm font-medium text-ink-2">发现下一部心头好</p>
          <p class="mt-2 text-xs leading-relaxed text-ink-3">
            输入作品名或作者名快速联想，也可以按
            <kbd class="rounded-md bg-elevated px-1.5 py-0.5 text-[11px] text-ink-2">⌘K</kbd>
            或
            <kbd class="rounded-md bg-elevated px-1.5 py-0.5 text-[11px] text-ink-2">/</kbd>
            随时唤起
          </p>
        </div>
      </template>
    </div>

    <div
      class="hidden items-center justify-between border-t border-line bg-elevated/40 px-5 py-2.5 text-[11px] text-ink-3 sm:flex"
    >
      <div class="flex items-center gap-4">
        <span class="flex items-center gap-1">
          <kbd class="rounded bg-surface px-1 py-0.5 ring-1 ring-line">↑↓</kbd> 选择
        </span>
        <span class="flex items-center gap-1">
          <kbd class="rounded bg-surface px-1 py-0.5 ring-1 ring-line">↵</kbd> 打开
        </span>
        <span class="flex items-center gap-1">
          <kbd class="rounded bg-surface px-1 py-0.5 ring-1 ring-line">esc</kbd> 关闭
        </span>
      </div>
      <span class="font-medium tracking-wider text-ink-3/80">COPYMANGA SPOTLIGHT</span>
    </div>
  </UiModal>
</template>
