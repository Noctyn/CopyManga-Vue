<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  BookOpen,
  Bookmark,
  BookmarkCheck,
  Flame,
  Clock,
  ArrowDownUp,
  Search,
  CheckCircle2,
  Share2,
  Check,
  MessageSquare,
  ChevronDown,
  ChevronUp,
  ArrowLeft,
  List,
  LayoutGrid
} from 'lucide-vue-next';
import {
  fetchComicDetail,
  fetchComicChapters,
  countCatalogChapters,
  toggleBookshelfCollect,
  fetchAllBookshelf,
  fetchComicCloudQuery,
  fetchAllCloudHistory,
  describeApiError
} from '@/services/api';
import type { ComicDetail, ChaptersCatalog, ChapterItem } from '@/services/types';
import { useHistoryStore } from '@/stores/history';
import { useAuthStore } from '@/stores/auth';
import { useUiStore } from '@/stores/ui';
import { useDebounce } from '@/composables/useDebounce';
import { usePageTitle } from '@/composables/usePageTitle';
import { toast } from '@/composables/useToast';
import SmartImage from '@/components/ui/SmartImage.vue';
import UiBadge from '@/components/ui/UiBadge.vue';
import UiButton from '@/components/ui/UiButton.vue';
import UiSkeleton from '@/components/ui/UiSkeleton.vue';
import ComicComments from '@/components/manga/ComicComments.vue';
import { cn, isCompletedStatus } from '@/lib/utils';

const route = useRoute();
const router = useRouter();
const historyStore = useHistoryStore();
const auth = useAuthStore();
const ui = useUiStore();

const pathWord = computed(() => String(route.params.path_word || ''));

const detail = ref<ComicDetail | null>(null);
const chapters = ref<ChaptersCatalog | null>(null);
const chaptersFailed = ref(false);
const chaptersRetrying = ref(false);
const activeGroup = ref('default');
const ascending = ref(true);
const chapterSearch = ref('');
const debouncedSearch = useDebounce(chapterSearch, 180);
const isCollected = ref(false);
const collectLoading = ref(false);
const copied = ref(false);
const loading = ref(true);
const error = ref<string | null>(null);
const descExpanded = ref(false);
const chaptersExpanded = ref(false);
const activeTab = ref<'chapters' | 'comments'>('chapters');
const cloudRecord = ref<{ chapterId: string; chapterName: string } | null>(null);

const historyEntry = computed(() =>
  pathWord.value ? historyStore.getProgress(pathWord.value) : undefined
);

usePageTitle(
  computed(() => (detail.value?.name ? `《${detail.value.name}》 · 漫画详情` : '漫画详情'))
);

const targetAttr = computed(() => (ui.openInNewTab ? '_blank' : undefined));
const relAttr = computed(() => (ui.openInNewTab ? 'noopener noreferrer' : undefined));

function applyCatalog(catalog: ChaptersCatalog) {
  chapters.value = catalog;
  chaptersFailed.value = false;
  if (catalog.groups.default?.chapters?.length) {
    activeGroup.value = 'default';
    return;
  }
  const firstNonEmpty = Object.keys(catalog.groups).find(
    (key) => (catalog.groups[key]?.chapters?.length || 0) > 0
  );
  activeGroup.value = firstNonEmpty || 'default';
}

let requestSeq = 0;

watch(
  [pathWord, () => auth.isAuthenticated],
  async ([pw, isAuthed]) => {
    if (!pw) return;
    const seq = ++requestSeq;
    loading.value = true;
    error.value = null;
    chapters.value = null;
    chaptersFailed.value = false;
    chaptersRetrying.value = false;
    activeGroup.value = 'default';
    chapterSearch.value = '';
    chaptersExpanded.value = false;

    try {
      const [det, chaps, cloudQuery] = await Promise.all([
        fetchComicDetail(pw),
        fetchComicChapters(pw).catch(() => null),
        isAuthed ? fetchComicCloudQuery(pw).catch(() => null) : Promise.resolve(null)
      ]);
      if (seq !== requestSeq) return;

      let collected = Boolean(cloudQuery?.collect);
      let record: { chapterId: string; chapterName: string } | null =
        cloudQuery?.browse?.chapter_uuid && cloudQuery?.browse?.chapter_name
          ? {
              chapterId: cloudQuery.browse.chapter_uuid,
              chapterName: cloudQuery.browse.chapter_name
            }
          : null;

      if (isAuthed && !cloudQuery) {
        const [shelf, cloudHistory] = await Promise.all([
          fetchAllBookshelf({ maxPages: 6 }).catch(() => null),
          fetchAllCloudHistory({ maxPages: 6 }).catch(() => null)
        ]);
        if (seq !== requestSeq) return;
        if (shelf?.list) {
          collected = shelf.list.some((item) => item.comic.path_word === pw);
        }
        const match = cloudHistory?.list?.find((i) => i.comic.path_word === pw);
        if (!record && match?.last_chapter_id && match?.last_chapter_name) {
          record = {
            chapterId: match.last_chapter_id,
            chapterName: match.last_chapter_name
          };
        }
      }

      detail.value = det;
      if (chaps) applyCatalog(chaps);
      else chaptersFailed.value = true;
      isCollected.value = collected;
      cloudRecord.value = record;
    } catch (err: unknown) {
      if (seq !== requestSeq) return;
      error.value = describeApiError(err, '加载漫画详情失败');
    } finally {
      if (seq === requestSeq) loading.value = false;
    }
  },
  { immediate: true }
);

async function reloadChapters() {
  if (!pathWord.value || chaptersRetrying.value) return;
  chaptersRetrying.value = true;
  chaptersFailed.value = false;
  try {
    const catalog = await fetchComicChapters(pathWord.value, {
      force: true,
      dnt: detail.value?.dnt
    });
    applyCatalog(catalog);
  } catch {
    chaptersFailed.value = true;
  } finally {
    chaptersRetrying.value = false;
  }
}

async function share() {
  try {
    await navigator.clipboard.writeText(window.location.href);
    copied.value = true;
    toast.success('链接已复制到剪贴板');
    window.setTimeout(() => {
      copied.value = false;
    }, 2000);
  } catch {
    toast.error('复制失败，请手动复制地址栏链接');
  }
}

async function toggleCollect() {
  if (!detail.value?.comic_id || collectLoading.value) return;
  if (!auth.isAuthenticated) {
    ui.loginModalOpen = true;
    return;
  }
  const previous = isCollected.value;
  const next = !previous;
  isCollected.value = next;
  collectLoading.value = true;
  try {
    await toggleBookshelfCollect(detail.value.comic_id, next);
    toast.success(next ? '已加入书架' : '已从书架移除');
  } catch (err: unknown) {
    isCollected.value = previous;
    toast.error(describeApiError(err, '操作失败，请重试'));
  } finally {
    collectLoading.value = false;
  }
}

const chapterList = computed(() => {
  const group = chapters.value?.groups[activeGroup.value];
  let list: ChapterItem[] = group?.chapters || [];
  if (!ascending.value) list = [...list].reverse();
  const keyword = debouncedSearch.value.trim().toLowerCase();
  if (keyword) list = list.filter((c) => c.name.toLowerCase().includes(keyword));
  return list;
});

const visibleChapterList = computed(() => {
  if (chaptersExpanded.value || debouncedSearch.value.trim()) return chapterList.value;
  return chapterList.value.slice(0, 30);
});

const effectiveProgress = computed(
  () =>
    cloudRecord.value ||
    (historyEntry.value
      ? { chapterId: historyEntry.value.chapterId, chapterName: historyEntry.value.chapterName }
      : null)
);

const hasAnyChapters = computed(() => countCatalogChapters(chapters.value) > 0);
const groupKeyMap: Record<number, string> = { 1: 'default', 2: 'tankobon', 3: 'karapeji' };
const defaultGroupLabels: Record<string, string> = {
  default: '话',
  tankobon: '卷',
  karapeji: '番外'
};

const resolvedGroupTabs = computed(() => {
  const groups = chapters.value?.groups;
  if (!groups) return [];

  const labelByKey: Record<string, string> = { ...defaultGroupLabels };
  for (const typeItem of chapters.value?.build?.type || []) {
    const mappedKey = groupKeyMap[typeItem.id];
    if (mappedKey && typeItem.name) {
      labelByKey[mappedKey] = typeItem.name;
    }
  }

  const orderedKeys = ['default', 'tankobon', 'karapeji'];
  const seen = new Set<string>();
  const tabs: Array<{ key: string; label: string; count: number }> = [];

  for (const key of [...orderedKeys, ...Object.keys(groups)]) {
    if (seen.has(key)) continue;
    seen.add(key);
    const group = groups[key];
    const len = group?.chapters?.length || 0;
    if (!group || len === 0) continue;
    tabs.push({
      key,
      label: labelByKey[key] || group.name || key,
      count: group.count || len
    });
  }
  return tabs;
});

const firstChapterId = computed(
  () =>
    chapters.value?.groups.default?.chapters[0]?.id ||
    (resolvedGroupTabs.value[0]
      ? chapters.value?.groups[resolvedGroupTabs.value[0].key]?.chapters[0]?.id
      : undefined)
);
const targetChapterId = computed(
  () => effectiveProgress.value?.chapterId || firstChapterId.value
);
const completed = computed(() => isCompletedStatus(detail.value?.status));
</script>

<template>
  <!-- Loading -->
  <div class="w-full">
    <div v-if="loading" class="space-y-6 pt-24 pb-10 sm:pt-28">
      <div class="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        <UiSkeleton class-name="h-64 w-full rounded-[28px]" />
        <div class="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <UiSkeleton class-name="h-96 rounded-3xl lg:col-span-8" />
          <UiSkeleton class-name="h-64 rounded-3xl lg:col-span-4" />
        </div>
      </div>
    </div>

    <!-- Error -->
    <div
      v-else-if="error || !detail"
      class="mx-auto flex max-w-md flex-col items-center justify-center px-4 py-32 text-center"
    >
      <p class="text-sm font-medium text-danger">{{ error || '未找到该漫画信息' }}</p>
      <UiButton variant="primary" class="mt-5" @click="router.back()">返回上一页</UiButton>
    </div>

    <!-- Detail content -->
    <div v-else>
      <!-- Immersive full-bleed hero -->
      <section
        class="relative overflow-hidden bg-[#0f111c] pb-8 pt-24 sm:pb-10 sm:pt-28"
        style="--c-complete: #34d399; --c-ongoing: #38bdf8; --c-hot: #fbbf24"
      >
        <img
          v-if="detail.cover"
          :src="detail.cover"
          alt=""
          referrerpolicy="no-referrer"
          aria-hidden="true"
          class="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-40 blur-3xl"
        />
        <div
          class="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/80 via-black/60 to-[#0f111c]"
        />

        <div class="relative mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            aria-label="返回上一页"
            class="mb-6 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs font-medium text-white backdrop-blur-xl transition hover:bg-white/20"
            @click="router.back()"
          >
            <ArrowLeft class="h-3.5 w-3.5" />
            返回
          </button>

          <div class="flex flex-col items-center gap-6 text-center sm:flex-row sm:items-end sm:gap-8 sm:text-left">
            <div class="w-32 shrink-0 overflow-hidden rounded-[20px] ring-1 ring-white/20 shadow-panel sm:w-40 lg:w-48">
              <SmartImage :src="detail.cover" :alt="detail.name" eager wrapper-class="aspect-[3/4]" />
            </div>

            <div class="min-w-0 flex-1 space-y-4">
              <div class="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                <UiBadge :tone="completed ? 'complete' : 'ongoing'">
                  {{ detail.status || '连载中' }}
                </UiBadge>
                <span
                  v-if="detail.popular"
                  class="inline-flex items-center gap-1 rounded-full bg-hot/20 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-hot ring-1 ring-inset ring-hot/25"
                >
                  <Flame class="h-3 w-3 fill-current" />
                  {{ detail.popular }}
                </span>
                <span
                  v-if="detail.datetime_updated"
                  class="flex items-center gap-1 text-xs tabular-nums text-white/70"
                >
                  <Clock class="h-3 w-3" />
                  {{ detail.datetime_updated }}
                </span>
              </div>

              <div>
                <h1 class="text-2xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl lg:text-5xl">
                  {{ detail.name }}
                </h1>
                <p v-if="detail.alias" class="mt-2 line-clamp-1 text-xs text-white/65 sm:text-sm">
                  {{ detail.alias }}
                </p>
              </div>

              <div v-if="detail.theme.length > 0" class="flex flex-wrap justify-center gap-1.5 sm:justify-start">
                <RouterLink
                  v-for="theme in detail.theme.slice(0, 8)"
                  :key="theme.path_word"
                  :to="`/comics?theme=${encodeURIComponent(theme.path_word)}`"
                  class="rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs text-white/85 backdrop-blur-xl transition hover:border-signal/40 hover:bg-white/20 hover:text-white"
                >
                  {{ theme.name }}
                </RouterLink>
              </div>

              <div class="flex flex-wrap items-center justify-center gap-2.5 pt-2 sm:justify-start">
                <template v-if="targetChapterId">
                  <RouterLink
                    :to="`/comic/${pathWord}/chapter/${targetChapterId}`"
                    :target="targetAttr"
                    :rel="relAttr"
                    class="inline-flex h-11 max-w-full items-center gap-2 rounded-full bg-signal px-6 text-sm font-bold text-on-signal shadow-glow-sm transition hover:brightness-105 active:scale-[0.98]"
                  >
                    <BookOpen class="h-4 w-4 shrink-0" />
                    <span class="truncate">
                      {{ effectiveProgress ? `继续阅读 · ${effectiveProgress.chapterName}` : '开始阅读' }}
                    </span>
                  </RouterLink>

                  <RouterLink
                    v-if="effectiveProgress && firstChapterId && firstChapterId !== targetChapterId"
                    :to="`/comic/${pathWord}/chapter/${firstChapterId}`"
                    :target="targetAttr"
                    :rel="relAttr"
                    class="inline-flex h-11 items-center rounded-full border border-white/20 bg-white/10 px-4 text-xs font-semibold text-white backdrop-blur-xl transition hover:bg-white/20"
                  >
                    从头开始
                  </RouterLink>
                </template>
                <span v-else class="rounded-full bg-white/10 px-4 py-2 text-xs text-white/70">
                  {{ chaptersFailed ? '章节暂不可用' : '暂无章节' }}
                </span>

                <button
                  v-if="detail.comic_id"
                  type="button"
                  :disabled="collectLoading"
                  :class="
                    cn(
                      'inline-flex h-11 items-center gap-1.5 rounded-full border px-4 text-xs font-semibold backdrop-blur-xl transition disabled:opacity-50',
                      isCollected
                        ? 'border-accent/40 bg-accent text-on-accent'
                        : 'border-white/20 bg-white/10 text-white hover:bg-white/20'
                    )
                  "
                  @click="toggleCollect"
                >
                  <BookmarkCheck v-if="isCollected" class="h-4 w-4" />
                  <Bookmark v-else class="h-4 w-4" />
                  {{ isCollected ? '已在书架' : '加入书架' }}
                </button>

                <button
                  type="button"
                  aria-label="分享作品"
                  class="inline-flex h-11 items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-4 text-xs font-semibold text-white backdrop-blur-xl transition hover:bg-white/20"
                  @click="share"
                >
                  <Check v-if="copied" class="h-4 w-4 text-signal" />
                  <Share2 v-else class="h-4 w-4" />
                  {{ copied ? '已复制' : '分享' }}
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
      <div
        class="pointer-events-none h-10 bg-gradient-to-b from-[#0f111c] to-canvas"
        aria-hidden="true"
      />

      <!-- Main workspace: 8 cols content + 4 cols sticky rail -->
      <div class="mx-auto max-w-[1200px] px-4 pt-6 pb-10 sm:px-6 lg:px-8 lg:pb-14">
        <div class="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
          <div class="min-w-0 space-y-7 lg:col-span-8">
            <section v-if="detail.description" class="space-y-2.5">
              <h2 class="flex items-center gap-2.5 text-base font-bold text-ink sm:text-lg">
                <span class="h-4 w-1 rounded-full bg-accent" />
                作品简介
              </h2>
              <p
                :class="
                  cn(
                    'whitespace-pre-wrap text-sm leading-relaxed text-ink-2',
                    !descExpanded && 'line-clamp-4'
                  )
                "
              >
                {{ detail.description }}
              </p>
              <button
                v-if="detail.description.length > 140"
                type="button"
                class="flex items-center gap-1 text-xs font-semibold text-accent transition hover:text-accent-hi"
                @click="descExpanded = !descExpanded"
              >
                <span>{{ descExpanded ? '收起简介' : '展开全部简介' }}</span>
                <ChevronUp v-if="descExpanded" class="h-3.5 w-3.5" />
                <ChevronDown v-else class="h-3.5 w-3.5" />
              </button>
            </section>

            <!-- Tabs -->
            <div
              class="flex w-fit items-center gap-1 rounded-full border border-line bg-elevated/80 p-1"
              role="tablist"
            >
              <button
                type="button"
                role="tab"
                :aria-selected="activeTab === 'chapters'"
                :class="
                  cn(
                    'flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-all',
                    activeTab === 'chapters'
                      ? 'bg-accent text-on-accent shadow-glow-sm'
                      : 'text-ink-2 hover:text-ink'
                  )
                "
                @click="activeTab = 'chapters'"
              >
                <BookOpen class="h-3.5 w-3.5" />
                章节目录
                <span v-if="hasAnyChapters" class="tabular-nums opacity-85">
                  {{ chapterList.length }}
                </span>
              </button>
              <button
                v-if="detail.comic_id"
                type="button"
                role="tab"
                :aria-selected="activeTab === 'comments'"
                :class="
                  cn(
                    'flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-all',
                    activeTab === 'comments'
                      ? 'bg-accent text-on-accent shadow-glow-sm'
                      : 'text-ink-2 hover:text-ink'
                  )
                "
                @click="activeTab = 'comments'"
              >
                <MessageSquare class="h-3.5 w-3.5" />
                漫友讨论
              </button>
            </div>

            <!-- Chapters panel -->
            <section
              v-if="activeTab === 'chapters'"
              class="glass-panel space-y-4 p-4 sm:p-5"
              aria-label="章节目录"
            >
              <div v-if="resolvedGroupTabs.length > 0" class="flex flex-wrap items-center gap-2">
                <button
                  v-for="tab in resolvedGroupTabs"
                  :key="tab.key"
                  type="button"
                  :class="
                    cn(
                      'rounded-full px-3.5 py-1.5 text-xs font-medium transition-all',
                      activeGroup === tab.key
                        ? 'bg-accent-soft font-semibold text-accent ring-1 ring-accent/25'
                        : 'bg-elevated text-ink-2 hover:text-ink'
                    )
                  "
                  @click="activeGroup = tab.key"
                >
                  {{ tab.label }}
                  <span class="ml-1 tabular-nums text-[11px] opacity-80">{{ tab.count }}</span>
                </button>
              </div>

              <div class="flex flex-wrap items-center gap-2 border-t border-line/70 pt-4">
                <div class="relative min-w-0 flex-1 sm:max-w-xs">
                  <Search
                    class="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-3"
                  />
                  <input
                    v-model="chapterSearch"
                    placeholder="搜索章节名称或序号"
                    aria-label="搜索章节"
                    class="input-base h-9 rounded-full pl-9 text-xs"
                  />
                </div>

                <div class="ml-auto flex items-center gap-2">
                  <button
                    type="button"
                    class="flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-elevated px-3.5 text-xs font-medium text-ink-2 transition hover:text-accent"
                    @click="ascending = !ascending"
                  >
                    <ArrowDownUp class="h-3.5 w-3.5" />
                    {{ ascending ? '正序' : '倒序' }}
                  </button>
                  <div class="flex rounded-full bg-elevated p-1">
                    <button
                      type="button"
                      aria-label="列表视图"
                      :class="
                        cn(
                          'flex h-7 w-8 items-center justify-center rounded-full transition',
                          ui.chapterViewMode === 'list' ? 'bg-surface text-accent shadow-xs' : 'text-ink-3'
                        )
                      "
                      @click="ui.setChapterViewMode('list')"
                    >
                      <List class="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="网格视图"
                      :class="
                        cn(
                          'flex h-7 w-8 items-center justify-center rounded-full transition',
                          ui.chapterViewMode === 'grid' ? 'bg-surface text-accent shadow-xs' : 'text-ink-3'
                        )
                      "
                      @click="ui.setChapterViewMode('grid')"
                    >
                      <LayoutGrid class="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              <div v-if="chapterList.length === 0" class="py-12 text-center">
                <p class="text-sm text-ink-3">
                  {{ chaptersFailed || !hasAnyChapters ? '章节目录加载失败，请重试' : '未找到匹配的章节' }}
                </p>
                <UiButton
                  v-if="chaptersFailed || !hasAnyChapters"
                  variant="primary"
                  size="sm"
                  class="mt-4"
                  :loading="chaptersRetrying"
                  @click="reloadChapters"
                >
                  重新加载
                </UiButton>
                <UiButton
                  v-else-if="chapterSearch.trim()"
                  variant="secondary"
                  size="sm"
                  class="mt-4"
                  @click="chapterSearch = ''"
                >
                  清空搜索
                </UiButton>
              </div>

              <!-- List view -->
              <div v-else-if="ui.chapterViewMode === 'list'" class="space-y-0.5 pt-1">
                <RouterLink
                  v-for="chapter in visibleChapterList"
                  :key="chapter.id"
                  :to="`/comic/${pathWord}/chapter/${chapter.id}`"
                  :target="targetAttr"
                  :rel="relAttr"
                  :class="
                    cn(
                      'cv-row group flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-[13px] transition',
                      effectiveProgress?.chapterId === chapter.id
                        ? 'bg-accent-soft font-semibold text-accent'
                        : 'text-ink-2 hover:bg-elevated hover:text-ink'
                    )
                  "
                >
                  <span class="truncate">{{ chapter.name }}</span>
                  <span class="flex shrink-0 items-center gap-1 text-[11px]">
                    <template v-if="effectiveProgress?.chapterId === chapter.id">
                      <CheckCircle2 class="h-3.5 w-3.5" />
                      上次看到
                    </template>
                    <span v-else class="text-ink-3 opacity-0 transition group-hover:opacity-100">
                      阅读 →
                    </span>
                  </span>
                </RouterLink>
              </div>

              <!-- Grid view -->
              <div
                v-else
                class="grid grid-cols-2 gap-2 pt-1 sm:grid-cols-3 xl:grid-cols-4"
              >
                <RouterLink
                  v-for="chapter in visibleChapterList"
                  :key="chapter.id"
                  :to="`/comic/${pathWord}/chapter/${chapter.id}`"
                  :target="targetAttr"
                  :rel="relAttr"
                  :class="
                    cn(
                      'cv-row flex items-center justify-between gap-1.5 rounded-xl border px-3 py-2.5 text-xs transition',
                      effectiveProgress?.chapterId === chapter.id
                        ? 'border-accent/40 bg-accent-soft font-semibold text-accent'
                        : 'border-line bg-elevated/50 text-ink-2 hover:border-accent/30 hover:text-accent'
                    )
                  "
                >
                  <span class="truncate">{{ chapter.name }}</span>
                  <CheckCircle2
                    v-if="effectiveProgress?.chapterId === chapter.id"
                    class="h-3.5 w-3.5 shrink-0"
                  />
                </RouterLink>
              </div>

              <button
                v-if="chapterList.length > 30 && !debouncedSearch.trim()"
                type="button"
                class="flex w-full items-center justify-center gap-1.5 rounded-full bg-elevated py-2.5 text-xs font-semibold text-accent transition hover:bg-accent-soft"
                @click="chaptersExpanded = !chaptersExpanded"
              >
                <template v-if="chaptersExpanded">
                  收起目录
                  <ChevronUp class="h-3.5 w-3.5" />
                </template>
                <template v-else>
                  展开全部 {{ chapterList.length }} 话
                  <ChevronDown class="h-3.5 w-3.5" />
                </template>
              </button>
            </section>

            <!-- Comments tab -->
            <ComicComments
              v-if="detail.comic_id && activeTab === 'comments'"
              :comic-id="detail.comic_id"
              :comic-name="detail.name"
            />
          </div>

          <!-- Sticky right rail -->
          <aside class="space-y-4 lg:sticky lg:top-24 lg:col-span-4">
            <div class="glass-panel space-y-4 p-5">
              <div class="flex items-center justify-between">
                <h2 class="text-sm font-bold text-ink">阅读进度</h2>
                <span
                  v-if="effectiveProgress"
                  class="rounded-full bg-accent-soft px-2.5 py-0.5 text-[10px] font-semibold text-accent"
                >
                  {{ cloudRecord ? '云端同步' : '本地记录' }}
                </span>
              </div>

              <template v-if="effectiveProgress">
                <div class="rounded-2xl bg-elevated/80 p-3.5">
                  <p class="text-[11px] text-ink-3">上次阅读至</p>
                  <p class="mt-1 line-clamp-2 text-sm font-semibold leading-snug text-ink">
                    {{ effectiveProgress.chapterName }}
                  </p>
                </div>
                <RouterLink
                  v-if="targetChapterId"
                  :to="`/comic/${pathWord}/chapter/${targetChapterId}`"
                  :target="targetAttr"
                  :rel="relAttr"
                  class="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-accent text-xs font-semibold text-on-accent shadow-glow-sm transition hover:bg-accent-hi"
                >
                  <BookOpen class="h-4 w-4" />
                  继续阅读
                </RouterLink>
              </template>

              <template v-else>
                <p class="text-xs leading-relaxed text-ink-3">
                  阅读时会自动记录精确页码断点，登录后可同步到云端。
                </p>
                <RouterLink
                  v-if="targetChapterId"
                  :to="`/comic/${pathWord}/chapter/${targetChapterId}`"
                  :target="targetAttr"
                  :rel="relAttr"
                  class="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-accent text-xs font-semibold text-on-accent shadow-glow-sm transition hover:bg-accent-hi"
                >
                  <BookOpen class="h-4 w-4" />
                  开始阅读
                </RouterLink>
              </template>
            </div>

            <div class="glass-panel space-y-5 p-5">
              <h2 class="text-sm font-bold text-ink">作品档案</h2>

              <div class="space-y-2">
                <p class="text-xs font-medium text-ink-3">作者</p>
                <div v-if="detail.author.length > 0" class="flex flex-wrap gap-1.5">
                  <RouterLink
                    v-for="author in detail.author"
                    :key="author.path_word"
                    :to="`/author/${encodeURIComponent(author.path_word)}/comics`"
                    class="rounded-full bg-elevated px-3 py-1.5 text-xs font-medium text-ink-2 transition hover:bg-accent-soft hover:text-accent"
                  >
                    {{ author.name }}
                  </RouterLink>
                </div>
                <p v-else class="text-xs text-ink-3">暂无作者信息</p>
              </div>

              <div v-if="detail.theme.length > 0" class="space-y-2">
                <p class="text-xs font-medium text-ink-3">题材标签</p>
                <div class="flex flex-wrap gap-1.5">
                  <RouterLink
                    v-for="theme in detail.theme"
                    :key="theme.path_word"
                    :to="`/comics?theme=${encodeURIComponent(theme.path_word)}`"
                    class="rounded-full bg-elevated px-3 py-1.5 text-xs text-ink-2 transition hover:bg-accent-soft hover:text-accent"
                  >
                    {{ theme.name }}
                  </RouterLink>
                </div>
              </div>

              <div class="space-y-2.5 border-t border-line pt-4 text-xs">
                <div class="flex items-center justify-between">
                  <span class="text-ink-3">连载状态</span>
                  <span :class="completed ? 'font-medium text-complete' : 'font-medium text-accent'">
                    {{ detail.status || '连载中' }}
                  </span>
                </div>
                <div v-if="detail.datetime_updated" class="flex items-center justify-between gap-3">
                  <span class="shrink-0 text-ink-3">最近更新</span>
                  <span class="truncate tabular-nums text-ink-2">{{ detail.datetime_updated }}</span>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  </div>
</template>
