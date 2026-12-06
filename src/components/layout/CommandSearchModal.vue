<script setup lang="ts">
import { nextTick, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { Search, X, ArrowRight, Clock, Loader2, Trash2 } from 'lucide-vue-next';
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
    panel-class="max-w-xl"
    aria-label="快速搜索漫画"
    @close="emit('close')"
  >
    <div class="flex items-center gap-2.5 border-b border-line px-4 py-3">
      <Search class="h-4.5 w-4.5 shrink-0 text-accent" />
      <input
        ref="inputRef"
        v-model="query"
        type="text"
        placeholder="搜索漫画名称、作者… (回车查看选中或全部结果)"
        aria-label="全局快速搜索"
        class="h-8 flex-1 bg-transparent text-body text-ink placeholder:text-ink-3 focus:outline-none"
        @keydown="onKeydown"
      />
      <Loader2 v-if="loading" class="h-4 w-4 animate-spin text-ink-3" />
      <button
        v-if="query"
        type="button"
        aria-label="清空输入"
        class="rounded-md p-1 text-ink-3 transition hover:bg-elevated hover:text-ink"
        @click="query = ''"
      >
        <X class="h-3.5 w-3.5" />
      </button>
      <kbd
        class="hidden rounded border border-line bg-elevated px-1.5 py-0.5 text-micro text-ink-3 sm:inline-block"
      >
        ESC
      </kbd>
    </div>

    <div class="max-h-[24rem] overflow-y-auto p-3 custom-scroll">
      <!-- Live results -->
      <template v-if="query.trim()">
        <div v-if="results.length > 0" class="space-y-1">
          <button
            v-for="(item, idx) in results"
            :key="item.path_word"
            type="button"
            :class="
              cn(
                'flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition',
                idx === activeIdx ? 'bg-accent-soft text-ink' : 'hover:bg-elevated'
              )
            "
            @mouseenter="activeIdx = idx"
            @click="goToComic(item.path_word)"
          >
            <SmartImage
              :src="item.cover"
              :alt="item.name"
              wrapper-class="aspect-[3/4] w-10 shrink-0 rounded-md"
            />
            <div class="min-w-0 flex-1">
              <p class="truncate text-small font-semibold text-ink">{{ item.name }}</p>
              <p class="mt-0.5 truncate text-caption text-ink-3">
                {{ item.author?.map((a) => a.name).join(' / ') || 'CopyManga 收录作品' }}
              </p>
            </div>
            <ArrowRight class="h-4 w-4 shrink-0 text-ink-3" />
          </button>

          <button
            type="button"
            class="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl border border-line bg-elevated py-2.5 text-caption font-medium text-accent transition hover:border-accent/50"
            @click="submitFullSearch()"
          >
            在完整搜索页查看「{{ query.trim() }}」全部结果
            <ArrowRight class="h-3.5 w-3.5" />
          </button>
        </div>

        <p v-else-if="!loading" class="py-10 text-center text-caption text-ink-3">
          未找到与「{{ query.trim() }}」直接匹配的结果，按回车可进入高级搜索
        </p>
      </template>

      <!-- Recent searches -->
      <template v-else>
        <div v-if="ui.recentSearches.length > 0" class="space-y-2 p-1">
          <div class="flex items-center justify-between text-caption text-ink-3">
            <span class="flex items-center gap-1.5">
              <Clock class="h-3.5 w-3.5" />
              最近搜索
            </span>
            <button
              type="button"
              class="flex items-center gap-1 text-micro transition hover:text-danger"
              @click="ui.clearRecentSearches()"
            >
              <Trash2 class="h-3 w-3" />
              清空
            </button>
          </div>
          <div class="flex flex-wrap gap-1.5">
            <button
              v-for="term in ui.recentSearches"
              :key="term"
              type="button"
              class="rounded-lg border border-line bg-elevated px-2.5 py-1 text-caption text-ink-2 transition hover:border-accent/50 hover:text-accent"
              @click="submitFullSearch(term)"
            >
              {{ term }}
            </button>
          </div>
        </div>

        <p v-else class="py-10 text-center text-caption text-ink-3">
          输入作品名或作者名，随时按 <kbd class="rounded border border-line px-1">⌘K</kbd> 或
          <kbd class="rounded border border-line px-1">/</kbd> 唤起
        </p>
      </template>
    </div>
  </UiModal>
</template>
