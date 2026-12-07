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
  PlayCircle,
  List,
  LayoutGrid,
  ChevronDown,
  ChevronUp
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
  <div v-if="loading" class="space-y-6 pt-4">
    <UiSkeleton class-name="h-64 w-full rounded-2xl" />
    <div class="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <UiSkeleton class-name="h-64 rounded-xl lg:col-span-4" />
      <UiSkeleton class-name="h-96 rounded-xl lg:col-span-8" />
    </div>
  </div>

  <!-- Error -->
  <div v-else-if="error || !detail" class="flex flex-col items-center justify-center py-24 text-center">
    <p class="text-body text-danger">{{ error || '未找到该漫画信息' }}</p>
    <button
      type="button"
      class="mt-4 rounded-xl bg-accent px-4 py-2 text-caption font-semibold text-on-accent"
      @click="router.back()"
    >
      返回上一页
    </button>
  </div>

  <!-- Detail Page (MangaDex Overlap Banner + Two-Column Workspace) -->
  <div v-else class="space-y-6">
    <!-- Full-Bleed Blurred Banner -->
    <section
      class="relative -mx-4 -mt-14 overflow-hidden border-b border-line bg-media pt-14 sm:-mx-6 lg:-mx-8"
    >
      <img
        v-if="detail.cover"
        :src="detail.cover"
        alt=""
        referrerpolicy="no-referrer"
        aria-hidden="true"
        class="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-30 blur-2xl"
      />
      <div
        class="pointer-events-none absolute inset-0 bg-gradient-to-t from-canvas via-black/60 to-black/45"
      />

      <div
        class="relative mx-auto flex max-w-[1440px] flex-col gap-6 px-4 pb-7 pt-6 sm:px-6 md:flex-row md:items-end lg:px-8"
      >
        <!-- Overlapping Cover -->
        <div class="mx-auto w-40 shrink-0 sm:w-48 md:mx-0 md:w-52">
          <div class="overflow-hidden rounded-xl border border-white/20 bg-elevated shadow-panel">
            <SmartImage
              :src="detail.cover"
              :alt="detail.name"
              eager
              wrapper-class="aspect-[3/4]"
            />
          </div>
        </div>

        <!-- Primary Title & Actions -->
        <div class="min-w-0 flex-1 space-y-3 text-center md:text-left">
          <div>
            <h1 class="text-2xl font-bold tracking-tight text-white sm:text-display">
              {{ detail.name }}
            </h1>
            <p v-if="detail.alias" class="mt-1 line-clamp-1 text-caption text-white/70">
              别名：{{ detail.alias }}
            </p>
          </div>

          <div class="flex flex-wrap items-center justify-center gap-2 md:justify-start">
            <UiBadge :tone="completed ? 'complete' : 'ongoing'">
              {{ detail.status || '连载中' }}
            </UiBadge>
            <UiBadge v-if="detail.popular" tone="hot" class="tabular-nums">
              <Flame class="h-3 w-3 fill-current" />
              {{ detail.popular }}
            </UiBadge>
            <span
              v-if="detail.datetime_updated"
              class="flex items-center gap-1 text-caption tabular-nums text-white/75"
            >
              <Clock class="h-3 w-3" />
              {{ detail.datetime_updated }}
            </span>
          </div>

          <div class="flex flex-wrap items-center justify-center gap-2.5 pt-2 md:justify-start">
            <template v-if="targetChapterId">
              <RouterLink
                :to="`/comic/${pathWord}/chapter/${targetChapterId}`"
                :target="targetAttr"
                :rel="relAttr"
                class="flex h-10 items-center gap-2 rounded-xl bg-accent px-5 text-small font-semibold text-on-accent transition hover:bg-accent-hi active:scale-[0.99]"
              >
                <BookOpen class="h-4 w-4" />
                {{ effectiveProgress ? `继续阅读 · ${effectiveProgress.chapterName}` : '开始阅读' }}
              </RouterLink>

              <RouterLink
                v-if="effectiveProgress && firstChapterId && firstChapterId !== targetChapterId"
                :to="`/comic/${pathWord}/chapter/${firstChapterId}`"
                :target="targetAttr"
                :rel="relAttr"
                class="flex h-10 items-center gap-1.5 rounded-xl border border-white/20 bg-black/45 px-4 text-caption font-medium text-white backdrop-blur-md transition hover:bg-black/65"
              >
                <PlayCircle class="h-4 w-4" />
                从头开始
              </RouterLink>
            </template>
            <span
              v-else
              class="rounded-xl bg-black/40 px-4 py-2 text-caption text-white/70"
            >
              {{ chaptersFailed ? '章节暂不可用' : '暂无章节' }}
            </span>

            <button
              v-if="detail.comic_id"
              type="button"
              :disabled="collectLoading"
              :class="
                cn(
                  'flex h-10 items-center gap-1.5 rounded-xl border px-4 text-caption font-medium backdrop-blur-md transition disabled:opacity-50',
                  isCollected
                    ? 'border-accent/50 bg-accent-soft text-accent'
                    : 'border-white/20 bg-black/45 text-white hover:border-white/35'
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
              class="flex h-10 items-center gap-1.5 rounded-xl border border-white/20 bg-black/45 px-4 text-caption font-medium text-white backdrop-blur-md transition hover:border-white/35"
              @click="share"
            >
              <Check v-if="copied" class="h-4 w-4 text-complete" />
              <Share2 v-else class="h-4 w-4" />
              {{ copied ? '已复制' : '分享' }}
            </button>
          </div>
        </div>
      </div>
    </section>

    <!-- Two-Column Workspace -->
    <div class="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
      <!-- Left Sticky Metadata Rail -->
      <aside class="space-y-4 lg:sticky lg:top-20 lg:col-span-4">
        <div class="panel space-y-4 p-5">
          <div v-if="detail.author.length > 0" class="space-y-1.5">
            <h2 class="text-caption font-semibold text-ink-3">作者</h2>
            <div class="flex flex-wrap gap-1.5">
              <RouterLink
                v-for="author in detail.author"
                :key="author.path_word"
                :to="`/author/${encodeURIComponent(author.path_word)}/comics`"
                class="rounded-lg border border-line bg-elevated px-2.5 py-1 text-caption font-medium text-accent transition hover:border-accent/50"
              >
                {{ author.name }}
              </RouterLink>
            </div>
          </div>

          <div v-if="detail.theme.length > 0" class="space-y-1.5">
            <h2 class="text-caption font-semibold text-ink-3">题材标签</h2>
            <div class="flex flex-wrap gap-1.5">
              <RouterLink
                v-for="theme in detail.theme"
                :key="theme.path_word"
                :to="`/comics?theme=${encodeURIComponent(theme.path_word)}`"
                class="rounded-md border border-line bg-elevated px-2 py-0.5 text-caption text-ink-2 transition hover:border-accent/50 hover:text-accent"
              >
                {{ theme.name }}
              </RouterLink>
            </div>
          </div>

          <div v-if="detail.description" class="space-y-1.5 border-t border-line pt-3.5">
            <h2 class="text-caption font-semibold text-ink-3">作品简介</h2>
            <p
              :class="
                cn(
                  'whitespace-pre-wrap text-caption leading-relaxed text-ink-2',
                  !descExpanded && 'line-clamp-5'
                )
              "
            >
              {{ detail.description }}
            </p>
            <button
              v-if="detail.description.length > 140"
              type="button"
              class="flex items-center gap-1 text-micro font-medium text-accent hover:text-accent-hi"
              @click="descExpanded = !descExpanded"
            >
              <span>{{ descExpanded ? '收起简介' : '展开全部' }}</span>
              <ChevronUp v-if="descExpanded" class="h-3 w-3" />
              <ChevronDown v-else class="h-3 w-3" />
            </button>
          </div>

          <div
            v-if="effectiveProgress"
            class="flex items-center justify-between gap-2 rounded-xl border border-accent/30 bg-accent-soft p-3 text-caption"
          >
            <span class="flex min-w-0 items-center gap-1.5 font-medium text-accent">
              <BookmarkCheck class="h-4 w-4 shrink-0" />
              <span class="truncate">看到 {{ effectiveProgress.chapterName }}</span>
            </span>
            <span v-if="cloudRecord" class="shrink-0 rounded bg-surface px-1.5 py-0.5 text-micro text-ink-3">
              云端同步
            </span>
          </div>
        </div>
      </aside>

      <!-- Right Chapters & Comments -->
      <div class="space-y-5 lg:col-span-8">
        <!-- Workspace Tabs -->
        <div class="flex items-center gap-2 border-b border-line pb-2">
          <button
            type="button"
            :class="
              cn(
                'flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-small font-semibold transition',
                activeTab === 'chapters'
                  ? 'bg-accent text-on-accent'
                  : 'text-ink-2 hover:bg-elevated hover:text-ink'
              )
            "
            @click="activeTab = 'chapters'"
          >
            <BookOpen class="h-4 w-4" />
            <span>章节目录</span>
          </button>
          <button
            v-if="detail.comic_id"
            type="button"
            :class="
              cn(
                'flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-small font-semibold transition',
                activeTab === 'comments'
                  ? 'bg-accent text-on-accent'
                  : 'text-ink-2 hover:bg-elevated hover:text-ink'
              )
            "
            @click="activeTab = 'comments'"
          >
            <MessageSquare class="h-4 w-4" />
            <span>漫友讨论</span>
          </button>
        </div>

        <!-- Chapters Panel -->
        <div v-if="activeTab === 'chapters'" class="panel overflow-hidden">
          <div
            class="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div class="flex flex-wrap items-center gap-1.5">
              <button
                v-for="tab in resolvedGroupTabs"
                :key="tab.key"
                type="button"
                :class="
                  cn(
                    'rounded-lg px-3 py-1.5 text-caption font-medium transition',
                    activeGroup === tab.key
                      ? 'bg-accent text-on-accent'
                      : 'bg-elevated text-ink-2 hover:text-ink'
                  )
                "
                @click="activeGroup = tab.key"
              >
                {{ tab.label }}
                <span class="ml-1 text-micro tabular-nums">{{ tab.count }}</span>
              </button>
            </div>

            <div class="flex items-center gap-2">
              <div class="relative flex-1 sm:flex-none">
                <Search
                  class="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-3"
                />
                <input
                  v-model="chapterSearch"
                  placeholder="搜索章节"
                  class="h-8.5 w-full rounded-lg border border-line bg-elevated pl-8 pr-3 text-caption text-ink transition placeholder:text-ink-3 focus:border-accent/60 sm:w-40"
                />
              </div>
              <button
                type="button"
                class="flex h-8.5 shrink-0 items-center gap-1 rounded-lg border border-line bg-surface px-2.5 text-caption text-ink-2 transition hover:border-line-strong hover:text-ink"
                @click="ascending = !ascending"
              >
                <ArrowDownUp class="h-3.5 w-3.5" />
                {{ ascending ? '正序' : '倒序' }}
              </button>
              <div class="flex rounded-lg border border-line bg-elevated p-0.5">
                <button
                  type="button"
                  title="列表视图"
                  :class="
                    cn(
                      'rounded-md p-1.5 transition',
                      ui.chapterViewMode === 'list' ? 'bg-surface text-accent' : 'text-ink-3'
                    )
                  "
                  @click="ui.setChapterViewMode('list')"
                >
                  <List class="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  title="紧凑网格"
                  :class="
                    cn(
                      'rounded-md p-1.5 transition',
                      ui.chapterViewMode === 'grid' ? 'bg-surface text-accent' : 'text-ink-3'
                    )
                  "
                  @click="ui.setChapterViewMode('grid')"
                >
                  <LayoutGrid class="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          <div v-if="chapterList.length === 0" class="py-16 text-center">
            <p class="text-caption text-ink-3">
              {{ chaptersFailed || !hasAnyChapters ? '章节目录加载失败，请重试' : '未找到匹配的章节' }}
            </p>
            <button
              v-if="chaptersFailed || !hasAnyChapters"
              type="button"
              :disabled="chaptersRetrying"
              class="mt-3 rounded-lg bg-accent px-3.5 py-1.5 text-caption font-semibold text-on-accent transition hover:bg-accent-hi disabled:opacity-50"
              @click="reloadChapters"
            >
              {{ chaptersRetrying ? '重新加载中…' : '重试' }}
            </button>
            <button
              v-else-if="chapterSearch.trim()"
              type="button"
              class="mt-3 rounded-lg border border-line bg-elevated px-3.5 py-1.5 text-caption font-medium text-ink-2 transition hover:text-ink"
              @click="chapterSearch = ''"
            >
              清空搜索
            </button>
          </div>

          <!-- List view (MangaDex Chapter Stream) -->
          <div
            v-else-if="ui.chapterViewMode === 'list'"
            class="max-h-[38rem] divide-y divide-line overflow-y-auto custom-scroll"
          >
            <RouterLink
              v-for="chapter in chapterList"
              :key="chapter.id"
              :to="`/comic/${pathWord}/chapter/${chapter.id}`"
              :target="targetAttr"
              :rel="relAttr"
              :class="
                cn(
                  'cv-row flex items-center justify-between gap-3 px-4 py-2.5 text-small transition',
                  effectiveProgress?.chapterId === chapter.id
                    ? 'bg-accent-soft font-semibold text-accent'
                    : 'text-ink-2 hover:bg-elevated hover:text-ink'
                )
              "
            >
              <span class="truncate">{{ chapter.name }}</span>
              <span class="flex shrink-0 items-center gap-1.5 text-micro">
                <template v-if="effectiveProgress?.chapterId === chapter.id">
                  <CheckCircle2 class="h-3.5 w-3.5" />
                  上次看到
                </template>
                <span v-else class="text-ink-3">阅读</span>
              </span>
            </RouterLink>
          </div>

          <!-- Compact Grid View -->
          <div
            v-else
            class="grid max-h-[38rem] grid-cols-2 gap-2 overflow-y-auto p-4 sm:grid-cols-3 md:grid-cols-4 custom-scroll"
          >
            <RouterLink
              v-for="chapter in chapterList"
              :key="chapter.id"
              :to="`/comic/${pathWord}/chapter/${chapter.id}`"
              :target="targetAttr"
              :rel="relAttr"
              :class="
                cn(
                  'cv-row flex items-center justify-between gap-1 rounded-lg border px-2.5 py-2 text-caption transition',
                  effectiveProgress?.chapterId === chapter.id
                    ? 'border-accent/45 bg-accent-soft font-medium text-accent'
                    : 'border-line bg-elevated/60 text-ink-2 hover:border-line-strong hover:text-ink'
                )
              "
            >
              <span class="truncate">{{ chapter.name }}</span>
              <CheckCircle2
                v-if="effectiveProgress?.chapterId === chapter.id"
                class="h-3 w-3 shrink-0"
              />
            </RouterLink>
          </div>
        </div>

        <!-- Comments Tab -->
        <ComicComments
          v-if="detail.comic_id && activeTab === 'comments'"
          :comic-id="detail.comic_id"
          :comic-name="detail.name"
        />
      </div>
    </div>
  </div>
</template>
