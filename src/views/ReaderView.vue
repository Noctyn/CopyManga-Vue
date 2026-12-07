<script setup lang="ts">
import {
  computed,
  nextTick,
  onMounted,
  onUnmounted,
  ref,
  shallowRef,
  watch
} from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  ChevronLeft,
  ChevronRight,
  Maximize,
  Minimize,
  List,
  BookOpen,
  ArrowLeft,
  X,
  Sparkles,
  MessageSquareQuote,
  Settings2,
  Rows3,
  Square,
  Columns2,
  Contrast,
  ZoomOut
} from 'lucide-vue-next';
import {
  fetchChapterImages,
  fetchComicChapters,
  fetchComicDetail,
  fetchChapterRoasts,
  describeApiError
} from '@/services/api';
import type { ChapterImage, ChapterItem, ComicDetail, RoastItem } from '@/services/types';
import { useReaderStore, type ReaderMode, type ImageQuality } from '@/stores/reader';
import { useHistoryStore } from '@/stores/history';
import { usePageTitle } from '@/composables/usePageTitle';
import { useRetry } from '@/composables/useRetry';
import ReaderImage from '@/components/reader/ReaderImage.vue';
import ReaderSettingsDrawer from '@/components/reader/ReaderSettingsDrawer.vue';
import ReaderChaptersDrawer from '@/components/reader/ReaderChaptersDrawer.vue';
import ReaderRoastsDrawer from '@/components/reader/ReaderRoastsDrawer.vue';
import SmartImage from '@/components/ui/SmartImage.vue';
import UiAvatar from '@/components/ui/UiAvatar.vue';
import { cn } from '@/lib/utils';

const DEFAULT_PAGE_RATIO = 0.69;
const RECYCLE_BEHIND = 6;
const RECYCLE_AHEAD = 8;

const MODES: Array<{ id: ReaderMode; label: string; icon: typeof Rows3 }> = [
  { id: 'vertical', label: '条漫', icon: Rows3 },
  { id: 'single', label: '单页', icon: Square },
  { id: 'double', label: '双页', icon: Columns2 }
];

const SHORTCUTS = [
  { key: '← / →', desc: '上一页 / 下一页（自动适配阅读方向）' },
  { key: 'Space', desc: '单页 / 双页模式向下翻页' },
  { key: '[ / ]', desc: '上一话 / 下一话' },
  { key: 'M', desc: '循环切换 条漫 / 单页 / 双页' },
  { key: 'P', desc: '双页模式下切换跨页偏移' },
  { key: 'C / T', desc: '打开或关闭 章节目录 / 吐槽侧栏' },
  { key: 'H / F', desc: '显隐工具栏 / 切换全屏' },
  { key: 'Esc', desc: '关闭抽屉或返回漫画详情' }
];

interface NetworkInformationLike {
  saveData?: boolean;
  effectiveType?: string;
}

function networkPrefetchBudget(): number {
  if (typeof navigator === 'undefined') return 3;
  const conn = (navigator as Navigator & { connection?: NetworkInformationLike }).connection;
  if (conn?.saveData) return 0;
  if (conn?.effectiveType === 'slow-2g' || conn?.effectiveType === '2g') return 1;
  if (conn?.effectiveType === '3g') return 2;
  return 3;
}

const route = useRoute();
const router = useRouter();
const reader = useReaderStore();
const historyStore = useHistoryStore();
const { retryKey, retry } = useRetry();

const pathWord = computed(() => String(route.params.path_word || ''));
const uuid = computed(() => String(route.params.uuid || ''));
const chapterKey = computed(() => `${pathWord.value}/${uuid.value}`);

const images = shallowRef<ChapterImage[]>([]);
const allChapters = shallowRef<ChapterItem[]>([]);
const chapterRoasts = shallowRef<RoastItem[]>([]);
const comicDetail = ref<ComicDetail | null>(null);
const currentChapter = ref<ChapterItem | null>(null);

const loading = ref(true);
const error = ref<string | null>(null);
const currentPage = ref(0);
const roastsTotal = ref(0);

const showHUD = ref(true);
const isFullscreen = ref(false);
const isDrawerOpen = ref(false);
const isRoastsOpen = ref(false);
const isSettingsOpen = ref(false);
const showHelp = ref(false);

const widePages = ref<Record<number, boolean>>({});
const sliderPreview = ref<number | null>(null);
const pageRatios = ref<Record<string, number>>({});
const zoom = ref(1);

const verticalContainerRef = ref<HTMLDivElement | null>(null);
const stageRef = ref<HTMLDivElement | null>(null);
const pageEls = ref<Array<HTMLDivElement | null>>([]);

let ratiosSnapshot: Record<string, number> = {};
const prefetchedChapters = new Set<string>();
let lastPrefetchPage = 0;
let currentLoadedUuid: string | null = null;
let touchStart: { x: number; y: number } | null = null;
let pinchState: { distance: number; zoom: number } | null = null;
let previousPage = 0;
let firstPageRender = true;
let progressTimer: ReturnType<typeof setTimeout> | null = null;
let ioObserver: IntersectionObserver | null = null;
let wheelCooldown = false;
let wheelTimer: ReturnType<typeof setTimeout> | null = null;

let leftOpenTimer: ReturnType<typeof setTimeout> | null = null;
let leftCloseTimer: ReturnType<typeof setTimeout> | null = null;
let rightOpenTimer: ReturnType<typeof setTimeout> | null = null;
let rightCloseTimer: ReturnType<typeof setTimeout> | null = null;

const totalMangaPages = computed(() => images.value.length);
const totalPages = computed(() => (totalMangaPages.value > 0 ? totalMangaPages.value + 1 : 0));
const isLastRoastPage = computed(
  () => currentPage.value >= totalMangaPages.value && totalMangaPages.value > 0
);
const comicTitle = computed(() => comicDetail.value?.name || '漫画阅读');
const chapterTitle = computed(() => currentChapter.value?.name || '');

const pageLabel = computed(() => {
  if (isLastRoastPage.value) return '吐槽页';
  if (totalMangaPages.value > 0) return `P.${currentPage.value + 1}/${totalMangaPages.value}`;
  return '';
});

usePageTitle(
  computed(() =>
    chapterTitle.value
      ? `《${comicTitle.value}》 ${chapterTitle.value}${pageLabel.value ? ` · ${pageLabel.value}` : ''}`
      : `《${comicTitle.value}》`
  )
);

function getProcessedUrl(url: string, q: ImageQuality): string {
  return q === 'c800x' ? url.replace('.c1500x.webp', '.c800x.webp') : url;
}

const currentIndex = computed(() => allChapters.value.findIndex((c) => c.id === uuid.value));
const prevChapter = computed(() =>
  currentIndex.value > 0 ? allChapters.value[currentIndex.value - 1] : null
);
const nextChapter = computed(() =>
  currentIndex.value !== -1 && currentIndex.value < allChapters.value.length - 1
    ? allChapters.value[currentIndex.value + 1]
    : null
);

const recycledPages = computed(() => {
  const out = new Set<number>();
  for (let i = 0; i < images.value.length; i += 1) {
    if (i < currentPage.value - RECYCLE_BEHIND || i > currentPage.value + RECYCLE_AHEAD) {
      out.add(i);
    }
  }
  return out;
});

function handleImageDimensions(pageIdx: number, width: number, height: number, isWide: boolean) {
  if (width > 0 && height > 0) {
    const ratio = width / height;
    const key = `${chapterKey.value}#${pageIdx}`;
    const known = ratiosSnapshot[key];
    if (known === undefined || Math.abs(known - ratio) / ratio >= 0.02) {
      const el = pageEls.value[pageIdx];
      const topBefore = el ? el.offsetTop : 0;
      const needsAnchor = Boolean(el && topBefore < window.scrollY);
      const next = { ...ratiosSnapshot, [key]: ratio };
      ratiosSnapshot = next;
      pageRatios.value = next;
      if (needsAnchor) {
        requestAnimationFrame(() => {
          const topAfter = pageEls.value[pageIdx]?.offsetTop ?? topBefore;
          if (topAfter !== topBefore) window.scrollBy(0, topAfter - topBefore);
        });
      }
    }
  }
  if (isWide && !widePages.value[pageIdx]) {
    widePages.value = { ...widePages.value, [pageIdx]: true };
  }
}

/* --------------------------- Load chapter data --------------------------- */
let loadToken = 0;

watch(
  [pathWord, uuid, retryKey],
  ([pw, chUuid]) => {
    if (!pw || !chUuid) return;

    const myToken = ++loadToken;
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    verticalContainerRef.value?.scrollTo({ top: 0, left: 0 });

    loading.value = true;
    error.value = null;
    images.value = [];
    pageEls.value = [];
    currentPage.value = 0;
    widePages.value = {};
    firstPageRender = true;
    previousPage = 0;

    fetchChapterImages(pw, chUuid)
      .then((imgs) => {
        if (myToken !== loadToken) return;
        images.value = imgs;
        currentLoadedUuid = chUuid;
        const saved = historyStore.getProgress(pw);
        if (saved && saved.chapterId === chUuid && saved.pageIndex < imgs.length) {
          currentPage.value = saved.pageIndex;
        }
        loading.value = false;
      })
      .catch((err: unknown) => {
        if (myToken !== loadToken) return;
        error.value = describeApiError(err, '加载章节图片失败');
        loading.value = false;
      });

    fetchComicChapters(pw)
      .then((cat) => {
        if (myToken !== loadToken || !cat) return;
        const orderedKeys = ['default', 'tankobon', 'kerapeji', 'karapeji'];
        const seen = new Set<string>();
        const chapters: ChapterItem[] = [];
        for (const key of [...orderedKeys, ...Object.keys(cat.groups)]) {
          if (seen.has(key)) continue;
          seen.add(key);
          const list = cat.groups[key]?.chapters;
          if (list?.length) chapters.push(...list);
        }
        allChapters.value = chapters;
        const active = chapters.find((c) => c.id === chUuid);
        if (active) currentChapter.value = active;
      })
      .catch(() => undefined);

    fetchComicDetail(pw)
      .then((det) => {
        if (myToken !== loadToken || !det) return;
        comicDetail.value = det;
      })
      .catch(() => undefined);

    fetchChapterRoasts(chUuid, 0, 50)
      .then((res) => {
        if (myToken !== loadToken) return;
        roastsTotal.value = res.total;
        chapterRoasts.value = res.list;
      })
      .catch(() => undefined);
  },
  { immediate: true }
);

watch(
  () => reader.mode,
  () => {
    zoom.value = 1;
  }
);

/* ------------------------- Vertical page tracking ------------------------ */
function setupVerticalObserver() {
  if (ioObserver) {
    ioObserver.disconnect();
    ioObserver = null;
  }
  if (reader.mode !== 'vertical' || images.value.length === 0) return;
  if (typeof IntersectionObserver === 'undefined') return;

  ioObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          const idx = Number.parseInt(entry.target.getAttribute('data-page-index') || '0', 10);
          currentPage.value = idx;
        }
      }
    },
    { rootMargin: '-40% 0px -40% 0px' }
  );

  pageEls.value.forEach((el) => {
    if (el) ioObserver?.observe(el);
  });
}

watch(
  [() => reader.mode, images],
  async () => {
    await nextTick();
    setupVerticalObserver();
  },
  { flush: 'post' }
);

/* --------------------------- Image prefetching --------------------------- */
watch(
  [currentPage, images, () => reader.quality, nextChapter],
  ([page, imgs, q, nextCh]) => {
    if (imgs.length === 0 || !pathWord.value) return;
    const budget = networkPrefetchBudget();
    if (budget === 0) return;

    const prev = lastPrefetchPage;
    lastPrefetchPage = page;
    const forward = page >= prev;
    const count = forward ? budget : Math.min(budget, 2);

    for (let step = 1; step <= count; step += 1) {
      const idx = forward ? page + step : page - step;
      if (idx < 0 || idx >= imgs.length) continue;
      const img = new Image();
      img.src = getProcessedUrl(imgs[idx].url, q);
    }

    if (forward && page >= totalPages.value - 3 && nextCh) {
      if (!prefetchedChapters.has(nextCh.id)) {
        prefetchedChapters.add(nextCh.id);
        fetchChapterImages(pathWord.value, nextCh.id)
          .then((nextImages) => {
            nextImages.slice(0, budget).forEach((item) => {
              const img = new Image();
              img.src = getProcessedUrl(item.url, q);
            });
          })
          .catch(() => undefined);
      }
    }
  }
);

/* --------------------------- Save progress (400ms) ----------------------- */
watch([currentPage, totalMangaPages, pathWord, uuid], ([page, total]) => {
  if (progressTimer) clearTimeout(progressTimer);
  if (!pathWord.value || !uuid.value || total === 0) return;
  if (currentLoadedUuid !== uuid.value) return;

  progressTimer = setTimeout(() => {
    historyStore.saveProgress({
      path_word: pathWord.value,
      comicName: comicDetail.value?.name || pathWord.value,
      cover: comicDetail.value?.cover || images.value[0]?.url || '',
      chapterId: uuid.value,
      chapterName: currentChapter.value?.name || '当前章节',
      pageIndex: Math.min(page, Math.max(0, total - 1)),
      totalPages: total
    });
  }, 400);
});

/* --------------------------- Page-turn WAAPI ----------------------------- */
watch(currentPage, async (page) => {
  const prev = previousPage;
  previousPage = page;

  if (firstPageRender) {
    firstPageRender = false;
    return;
  }
  if (reader.mode === 'vertical' || !reader.pageTurnAnimation) return;
  if (prev === page) return;

  await nextTick();
  const stage = stageRef.value;
  if (!stage || typeof stage.animate !== 'function') return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

  stage.getAnimations?.().forEach((anim) => anim.cancel());
  const forward = page > prev;
  const rtl = reader.readingDirection === 'rtl';
  const shift = (forward ? 1 : -1) * (rtl ? -1 : 1) * 42;
  stage.animate(
    [
      {
        opacity: 0,
        transform:
          reader.mode === 'double' ? 'scale(0.985)' : `translate3d(${shift}px, 0, 0) scale(0.99)`
      },
      { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' }
    ],
    {
      duration: reader.mode === 'double' ? 220 : 260,
      easing: 'cubic-bezier(0.16, 1, 0.3, 1)'
    }
  );
});

/* ----------------------------- Navigation -------------------------------- */
function goToChapter(chapterId: string) {
  if (!pathWord.value) return;
  isDrawerOpen.value = false;
  isRoastsOpen.value = false;
  loading.value = true;
  images.value = [];
  currentPage.value = 0;
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  verticalContainerRef.value?.scrollTo({ top: 0, left: 0 });
  router.push(`/comic/${pathWord.value}/chapter/${chapterId}`);
}

const doubleIndices = computed(() => {
  const total = totalMangaPages.value;
  const cur = currentPage.value;
  if (total === 0) {
    return { isWideSpread: false, singleIdx: null as number | null, leftIdx: null as number | null, rightIdx: null as number | null };
  }
  if (widePages.value[cur]) {
    return { isWideSpread: true, singleIdx: cur, leftIdx: null, rightIdx: null };
  }

  const build = (first: number | null, second: number | null) => {
    if (first !== null && widePages.value[first]) {
      return { isWideSpread: true, singleIdx: first, leftIdx: null, rightIdx: null };
    }
    if (second !== null && widePages.value[second]) {
      return { isWideSpread: false, singleIdx: first, leftIdx: null, rightIdx: null };
    }
    return reader.readingDirection === 'rtl'
      ? { isWideSpread: false, singleIdx: null, leftIdx: second, rightIdx: first }
      : { isWideSpread: false, singleIdx: null, leftIdx: first, rightIdx: second };
  };

  if (!reader.spreadOffset) {
    const base = Math.floor(cur / 2) * 2;
    return build(base < total ? base : null, base + 1 < total ? base + 1 : null);
  }
  if (cur === 0) {
    return { isWideSpread: false, singleIdx: 0, leftIdx: null, rightIdx: null };
  }
  const base = Math.floor((cur - 1) / 2) * 2 + 1;
  return build(base < total ? base : null, base + 1 < total ? base + 1 : null);
});

function handleNextPage() {
  if (loading.value || totalMangaPages.value === 0) return;
  const total = totalMangaPages.value;

  if (reader.mode === 'single') {
    if (currentPage.value < total) currentPage.value += 1;
    else if (nextChapter.value) goToChapter(nextChapter.value.id);
    return;
  }
  if (reader.mode !== 'double') return;

  if (currentPage.value < total) {
    let next: number;
    if (widePages.value[currentPage.value]) {
      next = currentPage.value + 1;
    } else if (!reader.spreadOffset) {
      next = Math.min(total, (Math.floor(currentPage.value / 2) + 1) * 2);
    } else if (currentPage.value === 0) {
      next = 1;
    } else {
      next = Math.min(total, (Math.floor((currentPage.value - 1) / 2) + 1) * 2 + 1);
    }
    currentPage.value = next;
  } else if (nextChapter.value) {
    goToChapter(nextChapter.value.id);
  }
}

function handlePrevPage() {
  if (loading.value || totalMangaPages.value === 0) return;
  const total = totalMangaPages.value;

  if (reader.mode === 'single') {
    if (currentPage.value === total) currentPage.value = Math.max(0, total - 1);
    else if (currentPage.value > 0) currentPage.value -= 1;
    else if (prevChapter.value) goToChapter(prevChapter.value.id);
    return;
  }
  if (reader.mode !== 'double') return;

  if (currentPage.value >= total) {
    currentPage.value = !reader.spreadOffset
      ? Math.max(0, Math.floor((total - 1) / 2) * 2)
      : Math.max(0, Math.floor((total - 2) / 2) * 2 + 1);
  } else if (currentPage.value > 0) {
    let prev: number;
    if (widePages.value[currentPage.value - 1]) {
      prev = currentPage.value - 1;
    } else if (!reader.spreadOffset) {
      prev = Math.max(0, (Math.floor(currentPage.value / 2) - 1) * 2);
    } else if (currentPage.value <= 2) {
      prev = 0;
    } else {
      prev = Math.max(1, (Math.floor((currentPage.value - 1) / 2) - 1) * 2 + 1);
    }
    currentPage.value = prev;
  } else if (prevChapter.value) {
    goToChapter(prevChapter.value.id);
  }
}

function cycleMode() {
  const order: ReaderMode[] = ['vertical', 'single', 'double'];
  reader.setMode(order[(order.indexOf(reader.mode) + 1) % order.length]);
}

function toggleFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement
      .requestFullscreen()
      .then(() => {
        isFullscreen.value = true;
      })
      .catch(() => undefined);
  } else {
    document
      .exitFullscreen()
      .then(() => {
        isFullscreen.value = false;
      })
      .catch(() => undefined);
  }
}

/* ----------------------------- Interactions ------------------------------ */
function pinchDistance(touches: TouchList): number {
  return Math.hypot(
    touches[0].clientX - touches[1].clientX,
    touches[0].clientY - touches[1].clientY
  );
}

function onPinchStart(e: TouchEvent) {
  if (e.touches.length !== 2 || reader.mode === 'double') return;
  pinchState = {
    distance: Math.max(1, pinchDistance(e.touches)),
    zoom: zoom.value
  };
  touchStart = null;
}

function onPinchMove(e: TouchEvent) {
  if (e.touches.length !== 2 || !pinchState) return;
  const ratio = Math.max(1, pinchDistance(e.touches)) / pinchState.distance;
  const next = Math.min(2.5, Math.max(1, pinchState.zoom * ratio));
  zoom.value = Math.round(next * 20) / 20;
}

function onPinchEnd(e: TouchEvent) {
  if (e.touches.length < 2) pinchState = null;
}

function onStageTouchStart(e: TouchEvent) {
  if (e.touches.length > 1) return;
  touchStart = { x: e.touches[0].clientX, y: e.touches[0].clientY };
}

function onStageTouchEnd(e: TouchEvent) {
  if (pinchState || e.changedTouches.length > 1) {
    pinchState = null;
    touchStart = null;
    return;
  }
  const start = touchStart;
  if (!start) return;
  const dx = e.changedTouches[0].clientX - start.x;
  const dy = e.changedTouches[0].clientY - start.y;
  touchStart = null;
  if (Math.abs(dx) < 45 || Math.abs(dx) < Math.abs(dy)) return;
  const forward = reader.readingDirection === 'rtl' ? dx > 0 : dx < 0;
  if (forward) handleNextPage();
  else handlePrevPage();
}

function handlePageClick(e: MouseEvent) {
  if (loading.value || images.value.length === 0) return;
  const target = e.currentTarget as HTMLDivElement;
  const { left, width } = target.getBoundingClientRect();
  const x = e.clientX - left;

  if (x > width * 0.35 && x < width * 0.65) {
    showHUD.value = !showHUD.value;
    return;
  }
  if (x <= width * 0.35) {
    if (reader.readingDirection === 'rtl') handleNextPage();
    else handlePrevPage();
  } else if (reader.readingDirection === 'rtl') {
    handlePrevPage();
  } else {
    handleNextPage();
  }
}

function handleSliderInput(e: Event) {
  const next = Number.parseInt((e.target as HTMLInputElement).value, 10);
  sliderPreview.value = next;
  currentPage.value = next;
  if (reader.mode === 'vertical') {
    pageEls.value[next]?.scrollIntoView({
      behavior: reader.pageTurnAnimation ? 'smooth' : 'auto',
      block: 'start'
    });
  }
}

function onKeydown(e: KeyboardEvent) {
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
  if (e.metaKey || e.ctrlKey || e.altKey) return;

  switch (e.key) {
    case 'Escape':
      if (isDrawerOpen.value) isDrawerOpen.value = false;
      else if (isRoastsOpen.value) isRoastsOpen.value = false;
      else if (isSettingsOpen.value) isSettingsOpen.value = false;
      else if (showHelp.value) showHelp.value = false;
      else router.push(`/comic/${pathWord.value}`);
      break;
    case 'ArrowLeft':
      if (reader.mode !== 'vertical') {
        if (reader.readingDirection === 'rtl') handleNextPage();
        else handlePrevPage();
      }
      break;
    case 'ArrowRight':
      if (reader.mode !== 'vertical') {
        if (reader.readingDirection === 'rtl') handlePrevPage();
        else handleNextPage();
      }
      break;
    case ' ':
      if (reader.mode !== 'vertical') {
        e.preventDefault();
        handleNextPage();
      }
      break;
    case '[':
      if (prevChapter.value) goToChapter(prevChapter.value.id);
      break;
    case ']':
      if (nextChapter.value) goToChapter(nextChapter.value.id);
      break;
    case 'f':
    case 'F':
      toggleFullscreen();
      break;
    case 'm':
    case 'M':
      cycleMode();
      break;
    case 'h':
    case 'H':
      showHUD.value = !showHUD.value;
      break;
    case 't':
    case 'T':
      isRoastsOpen.value = !isRoastsOpen.value;
      break;
    case 'c':
    case 'C':
      isDrawerOpen.value = !isDrawerOpen.value;
      break;
    case 'p':
    case 'P':
      if (reader.mode === 'double') reader.setSpreadOffset(!reader.spreadOffset);
      break;
    case '?':
      showHelp.value = !showHelp.value;
      break;
    default:
      break;
  }
}

function onWheel(e: WheelEvent) {
  if (!reader.wheelTurnPage || loading.value || images.value.length === 0) return;
  if (
    e.target instanceof Element &&
    e.target.closest('.roasts-drawer, .chapter-drawer, .custom-scroll')
  ) {
    return;
  }
  if (isDrawerOpen.value || isRoastsOpen.value || isSettingsOpen.value) return;
  if (reader.mode === 'vertical') return;

  e.preventDefault();
  if (wheelCooldown) return;
  const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
  if (Math.abs(delta) < 20) return;

  wheelCooldown = true;
  if (wheelTimer) clearTimeout(wheelTimer);
  wheelTimer = setTimeout(() => {
    wheelCooldown = false;
  }, 250);

  if (delta > 0) handleNextPage();
  else handlePrevPage();
}

function onMouseMove(e: MouseEvent) {
  const { clientX } = e;
  const winWidth = window.innerWidth;
  const edge = 14;

  if (clientX <= edge) {
    if (leftCloseTimer) clearTimeout(leftCloseTimer);
    if (!leftOpenTimer && !isDrawerOpen.value) {
      leftOpenTimer = setTimeout(() => {
        isDrawerOpen.value = true;
        isRoastsOpen.value = false;
        leftOpenTimer = null;
      }, 90);
    }
  } else if (clientX > 350 && isDrawerOpen.value) {
    if (leftOpenTimer) clearTimeout(leftOpenTimer);
    leftOpenTimer = null;
    if (!leftCloseTimer) {
      leftCloseTimer = setTimeout(() => {
        isDrawerOpen.value = false;
        leftCloseTimer = null;
      }, 200);
    }
  } else if (clientX > 40 && !isDrawerOpen.value && leftOpenTimer) {
    clearTimeout(leftOpenTimer);
    leftOpenTimer = null;
  }

  if (clientX >= winWidth - edge) {
    if (rightCloseTimer) clearTimeout(rightCloseTimer);
    if (!rightOpenTimer && !isRoastsOpen.value) {
      rightOpenTimer = setTimeout(() => {
        isRoastsOpen.value = true;
        isDrawerOpen.value = false;
        rightOpenTimer = null;
      }, 90);
    }
  } else if (clientX < winWidth - 350 && isRoastsOpen.value) {
    if (rightOpenTimer) clearTimeout(rightOpenTimer);
    rightOpenTimer = null;
    if (!rightCloseTimer) {
      rightCloseTimer = setTimeout(() => {
        isRoastsOpen.value = false;
        rightCloseTimer = null;
      }, 200);
    }
  } else if (clientX < winWidth - 40 && !isRoastsOpen.value && rightOpenTimer) {
    clearTimeout(rightOpenTimer);
    rightOpenTimer = null;
  }
}

onMounted(() => {
  window.addEventListener('keydown', onKeydown);
  window.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('mousemove', onMouseMove);
});

onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown);
  window.removeEventListener('wheel', onWheel);
  window.removeEventListener('mousemove', onMouseMove);
  if (ioObserver) ioObserver.disconnect();
  if (progressTimer) clearTimeout(progressTimer);
  if (wheelTimer) clearTimeout(wheelTimer);
  [leftOpenTimer, leftCloseTimer, rightOpenTimer, rightCloseTimer].forEach((t) => {
    if (t) clearTimeout(t);
  });
});

function rereadChapter() {
  currentPage.value = 0;
  window.scrollTo({ top: 0, behavior: 'smooth' });
  verticalContainerRef.value?.scrollTo({ top: 0, behavior: 'smooth' });
}
</script>

<template>
  <!-- Loading -->
  <div
    v-if="loading"
    class="reader-scope fixed inset-0 z-50 flex select-none flex-col items-center justify-center gap-4 bg-reader-bg text-media-ink/75"
    :data-reader-tone="reader.canvasTone"
  >
    <div class="relative flex h-12 w-12 items-center justify-center">
      <span class="absolute inset-0 rounded-full border border-media-ink/10" />
      <span
        class="h-8 w-8 animate-spin rounded-full border-2 border-media-ink/15 border-t-accent"
      />
    </div>
    <p class="text-caption tracking-wide">正在解密并加载章节…</p>
  </div>

  <!-- Error -->
  <div
    v-else-if="error || images.length === 0"
    class="reader-scope fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-reader-bg px-6 text-center"
    :data-reader-tone="reader.canvasTone"
  >
    <p class="text-body text-danger">{{ error || '该章节暂无图片数据' }}</p>
    <div class="flex gap-2.5">
      <button
        type="button"
        class="rounded-xl border border-media-ink/15 bg-media-ink/5 px-4 py-2 text-caption text-media-ink/85 transition hover:bg-media-ink/10"
        @click="router.push(`/comic/${pathWord}`)"
      >
        返回详情
      </button>
      <button
        type="button"
        class="rounded-xl bg-accent px-4 py-2 text-caption font-semibold text-on-accent transition hover:bg-accent-hi"
        @click="retry"
      >
        重试
      </button>
    </div>
  </div>

  <!-- Reader Stage -->
  <main
    v-else
    :data-reader-tone="reader.canvasTone"
    class="reader-scope relative min-h-screen w-full select-none overflow-x-hidden bg-reader-bg text-media-ink"
    aria-label="漫画阅读器"
    @touchstart="onPinchStart"
    @touchmove="onPinchMove"
    @touchend="onPinchEnd"
  >
    <!-- TOP HUD -->
    <div
      :class="
        cn(
          'fixed inset-x-0 top-0 z-40 transition-transform duration-300 ease-out',
          showHUD ? 'translate-y-0' : '-translate-y-full'
        )
      "
    >
      <div
        class="flex h-13 items-center justify-between gap-3 border-b border-media-ink/10 bg-reader-surface/90 px-3 backdrop-blur-xl sm:px-5"
      >
        <div class="flex min-w-0 items-center gap-2">
          <RouterLink
            :to="`/comic/${pathWord}`"
            aria-label="返回详情"
            class="flex h-8 w-8 items-center justify-center rounded-lg text-media-ink/80 transition hover:bg-media-ink/10 hover:text-media-ink touch-44"
          >
            <ArrowLeft class="h-4 w-4" />
          </RouterLink>
          <div class="min-w-0">
            <p class="truncate text-micro leading-tight text-media-ink/55">
              {{ comicDetail?.name || pathWord }}
            </p>
            <p class="truncate text-caption font-medium leading-tight text-media-ink/90">
              {{ currentChapter?.name || '当前章节' }}
            </p>
          </div>
          <span
            v-if="reader.showPageNumbers"
            class="ml-1 shrink-0 rounded-md border border-media-ink/10 bg-media-ink/[0.06] px-1.5 py-0.5 font-mono text-micro tabular-nums text-media-ink/75"
          >
            {{ currentPage + 1 }} / {{ totalPages }}
          </span>
        </div>

        <div class="hidden items-center gap-2 md:flex">
          <div class="flex rounded-xl border border-media-ink/10 bg-media-ink/[0.06] p-0.5">
            <button
              v-for="item in MODES"
              :key="item.id"
              type="button"
              :class="
                cn(
                  'flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-caption transition',
                  reader.mode === item.id
                    ? 'bg-accent font-medium text-on-accent'
                    : 'text-media-ink/70 hover:text-media-ink'
                )
              "
              @click="reader.setMode(item.id)"
            >
              <component :is="item.icon" class="h-3.5 w-3.5" />
              {{ item.label }}
            </button>
          </div>

          <button
            type="button"
            title="切换图片分辨率"
            class="flex items-center gap-1.5 rounded-lg border border-media-ink/12 bg-media-ink/[0.07] px-2.5 py-1.5 text-caption text-media-ink/90 transition hover:border-media-ink/25 hover:bg-media-ink/[0.14]"
            @click="reader.setQuality(reader.quality === 'c1500x' ? 'c800x' : 'c1500x')"
          >
            <Contrast class="h-3.5 w-3.5" />
            {{ reader.quality === 'c1500x' ? '原画' : '标清' }}
          </button>
        </div>

        <div class="flex items-center gap-1">
          <button
            type="button"
            title="查看本话吐槽 (T)"
            class="hidden items-center gap-1.5 rounded-lg border border-media-ink/12 bg-media-ink/[0.07] px-2.5 py-1.5 text-caption text-media-ink/90 transition hover:border-media-ink/25 hover:bg-media-ink/[0.14] sm:flex"
            @click="isRoastsOpen = true"
          >
            <MessageSquareQuote class="h-3.5 w-3.5 text-accent" />
            <span>吐槽</span>
            <span v-if="roastsTotal > 0" class="tabular-nums opacity-65">{{ roastsTotal }}</span>
          </button>
          <button
            type="button"
            title="全屏 (F)"
            class="flex h-8 w-8 items-center justify-center rounded-lg text-media-ink/80 transition hover:bg-media-ink/10 hover:text-media-ink touch-44"
            @click="toggleFullscreen"
          >
            <Minimize v-if="isFullscreen" class="h-4 w-4" />
            <Maximize v-else class="h-4 w-4" />
          </button>
          <button
            type="button"
            title="阅读设置"
            :class="
              cn(
                'flex h-8 w-8 items-center justify-center rounded-lg text-media-ink/80 transition hover:bg-media-ink/10 hover:text-media-ink touch-44',
                isSettingsOpen && 'bg-media-ink/15 text-media-ink'
              )
            "
            @click="isSettingsOpen = !isSettingsOpen"
          >
            <Settings2 class="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>

    <!-- Zoom reset pill -->
    <button
      v-if="zoom > 1 && reader.mode !== 'double'"
      type="button"
      class="fixed bottom-24 left-1/2 z-40 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-media-ink/15 bg-reader-surface/90 px-3 py-1.5 text-micro text-media-ink/85 shadow-panel backdrop-blur-xl"
      @click="zoom = 1"
    >
      <ZoomOut class="h-3 w-3" />
      缩放 {{ Math.round(zoom * 100) }}% · 点击复位
    </button>

    <!-- VERTICAL MODE -->
    <div
      v-if="reader.mode === 'vertical'"
      ref="verticalContainerRef"
      :style="{ zoom, gap: `${reader.verticalGap}px` }"
      class="mx-auto flex w-full max-w-3xl flex-col items-center pb-16 pt-13"
      @click="showHUD = !showHUD"
    >
      <div
        v-for="(img, index) in images"
        :key="`${uuid}-${index}`"
        :ref="(el) => (pageEls[index] = el as HTMLDivElement | null)"
        :data-page-index="index"
        :style="{
          aspectRatio: `${pageRatios[`${chapterKey}#${index}`] ?? DEFAULT_PAGE_RATIO} / 1`,
          maxHeight: reader.imageFit === 'contain' ? '92vh' : undefined
        }"
        class="relative flex w-full items-center justify-center overflow-hidden bg-reader-bg"
      >
        <ReaderImage
          :src="getProcessedUrl(img.url, reader.quality)"
          :alt="`第 ${index + 1} 页`"
          :page-index="index"
          :eager="index < 2"
          :recycled="recycledPages.has(index)"
          container-class-name="h-full w-full"
          class-name="block h-full w-full object-contain"
          @dimensions="(w, h, wide) => handleImageDimensions(index, w, h, wide)"
        />
        <span
          v-if="index > 0 && reader.verticalGap === 0"
          aria-hidden="true"
          class="pointer-events-none absolute inset-x-0 top-0 h-px bg-media-ink/10"
        />
        <span
          v-if="reader.showPageNumbers"
          class="pointer-events-none absolute bottom-2 right-2 z-20 rounded-md border border-media-ink/10 bg-black/60 px-1.5 py-0.5 font-mono text-micro tabular-nums text-media-ink/80 backdrop-blur-sm"
        >
          {{ index + 1 }} / {{ totalMangaPages }}
        </span>
      </div>

      <!-- End Board (Vertical) -->
      <div
        class="my-12 w-full max-w-2xl select-text rounded-xl border border-media-ink/10 bg-reader-surface p-6 text-left shadow-panel sm:p-8"
        @click.stop
        @wheel.stop
      >
        <div class="space-y-2 border-b border-media-ink/10 pb-5 text-center">
          <Sparkles class="mx-auto mb-1 h-7 w-7 text-accent" />
          <h3 class="text-title font-bold tracking-tight text-media-ink">
            本话《{{ currentChapter?.name || '当前话' }}》已读完
          </h3>
          <p class="text-caption text-media-ink/55">《{{ comicDetail?.name || pathWord }}》</p>
        </div>

        <div class="mt-5 space-y-3">
          <button
            v-if="nextChapter"
            type="button"
            class="group flex w-full items-center gap-3 rounded-xl border border-media-ink/10 bg-media-ink/[0.03] p-2.5 text-left transition hover:border-accent/50 hover:bg-media-ink/[0.07]"
            @click="goToChapter(nextChapter.id)"
          >
            <SmartImage
              :src="comicDetail?.cover || ''"
              :alt="comicDetail?.name || '封面'"
              wrapper-class="h-20 w-14 shrink-0 rounded-lg"
            />
            <div class="min-w-0 flex-1">
              <p class="text-micro font-semibold text-accent">下一话</p>
              <p class="mt-0.5 truncate text-body font-semibold text-media-ink">
                {{ nextChapter.name }}
              </p>
              <p class="truncate text-caption text-media-ink/55">
                {{ comicDetail?.name || pathWord }}
              </p>
            </div>
            <ChevronRight
              class="h-4 w-4 shrink-0 text-media-ink/45 transition-transform group-hover:translate-x-1"
            />
          </button>
          <p
            v-else
            class="rounded-xl bg-media-ink/5 px-3 py-3 text-center text-caption text-media-ink/55"
          >
            已经是最新一话了，感谢阅读
          </p>

          <div class="flex items-center justify-center gap-4 text-caption">
            <button
              type="button"
              class="text-media-ink/60 underline underline-offset-4 transition hover:text-media-ink"
              @click="rereadChapter"
            >
              重新阅读本话
            </button>
            <span class="text-media-ink/20">|</span>
            <RouterLink
              :to="`/comic/${pathWord}`"
              class="text-media-ink/60 underline underline-offset-4 transition hover:text-media-ink"
            >
              返回目录
            </RouterLink>
          </div>
        </div>

        <div class="mt-6 space-y-3 border-t border-media-ink/10 pt-5">
          <div class="flex items-center justify-between">
            <span class="flex items-center gap-2 text-caption font-semibold text-media-ink">
              <MessageSquareQuote class="h-4 w-4 text-accent" />
              本话吐槽 · {{ roastsTotal }}
            </span>
            <button
              type="button"
              class="text-caption text-accent transition hover:text-accent-hi"
              @click="isRoastsOpen = true"
            >
              打开侧栏
            </button>
          </div>

          <div class="max-h-56 space-y-2 overflow-y-auto pr-1 custom-scroll">
            <p v-if="chapterRoasts.length === 0" class="py-6 text-center text-caption text-media-ink/55">
              本话暂无吐槽
            </p>
            <div
              v-for="roast in chapterRoasts"
              v-else
              :key="roast.id"
              class="flex items-start gap-2.5 rounded-xl border border-media-ink/10 bg-media-ink/[0.03] p-2.5"
            >
              <UiAvatar
                :src="roast.user_avatar"
                :name="roast.user_name"
                class-name="h-6 w-6"
              />
              <div class="min-w-0 flex-1">
                <div class="flex items-center justify-between gap-2">
                  <span class="truncate text-caption font-medium text-media-ink/85">
                    {{ roast.user_name }}
                  </span>
                  <span class="shrink-0 font-mono text-micro text-media-ink/50">
                    {{ roast.create_at }}
                  </span>
                </div>
                <p class="mt-0.5 break-words text-caption leading-relaxed text-media-ink/65">
                  {{ roast.comment }}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- SINGLE PAGE MODE -->
    <div
      v-else-if="reader.mode === 'single'"
      class="fixed inset-0 flex cursor-pointer items-center justify-center overflow-y-auto bg-reader-bg p-3"
      @click="handlePageClick"
      @touchstart="onStageTouchStart"
      @touchend="onStageTouchEnd"
    >
      <span
        v-if="reader.showPageNumbers && showHUD"
        class="pointer-events-none absolute right-3 top-16 z-20 rounded-md border border-media-ink/10 bg-black/60 px-1.5 py-0.5 font-mono text-micro tabular-nums text-media-ink/80 backdrop-blur-sm"
      >
        第 {{ isLastRoastPage ? totalPages : currentPage + 1 }} / {{ totalPages }} 页
      </span>

      <div
        v-if="isLastRoastPage"
        class="my-auto max-h-[88vh] w-full max-w-2xl cursor-default select-text overflow-y-auto rounded-xl border border-media-ink/10 bg-reader-surface p-6 text-left shadow-panel custom-scroll sm:p-8"
        @click.stop
        @wheel.stop
      >
        <div class="space-y-2 border-b border-media-ink/10 pb-5 text-center">
          <Sparkles class="mx-auto mb-1 h-7 w-7 text-accent" />
          <h3 class="text-title font-bold text-media-ink">
            本话《{{ currentChapter?.name || '当前话' }}》已读完
          </h3>
          <p class="text-caption text-media-ink/55">《{{ comicDetail?.name || pathWord }}》</p>
        </div>
        <div class="mt-5 space-y-3">
          <button
            v-if="nextChapter"
            type="button"
            class="group flex w-full items-center gap-3 rounded-xl border border-media-ink/10 bg-media-ink/[0.04] p-2.5 text-left transition hover:border-accent/50"
            @click="goToChapter(nextChapter.id)"
          >
            <SmartImage
              :src="comicDetail?.cover || ''"
              :alt="comicDetail?.name || '封面'"
              wrapper-class="h-20 w-14 shrink-0 rounded-lg"
            />
            <div class="min-w-0 flex-1">
              <p class="text-micro font-semibold text-accent">下一话</p>
              <p class="mt-0.5 truncate text-body font-semibold text-media-ink">
                {{ nextChapter.name }}
              </p>
            </div>
            <ChevronRight class="h-4 w-4 text-media-ink/45" />
          </button>
          <div class="flex items-center justify-center gap-4 text-caption">
            <button
              type="button"
              class="text-media-ink/60 underline underline-offset-4 hover:text-media-ink"
              @click="rereadChapter"
            >
              重新阅读本话
            </button>
            <span class="text-media-ink/20">|</span>
            <RouterLink
              :to="`/comic/${pathWord}`"
              class="text-media-ink/60 underline underline-offset-4 hover:text-media-ink"
            >
              返回目录
            </RouterLink>
          </div>
        </div>
      </div>

      <div
        v-else
        ref="stageRef"
        :style="{ zoom }"
        class="flex min-h-full w-full items-center justify-center"
      >
        <ReaderImage
          :key="currentPage"
          :src="getProcessedUrl(images[currentPage]?.url || '', reader.quality)"
          :alt="`第 ${currentPage + 1} 页`"
          :page-index="currentPage"
          eager
          container-class-name="max-h-screen max-w-full rounded-lg"
          class-name="max-h-screen max-w-full object-contain"
        />
      </div>
    </div>

    <!-- DOUBLE PAGE MODE -->
    <div
      v-else
      ref="stageRef"
      class="fixed inset-0 flex cursor-pointer select-none items-center justify-center gap-0.5 overflow-hidden bg-reader-bg"
      @click="handlePageClick"
      @touchstart="onStageTouchStart"
      @touchend="onStageTouchEnd"
    >
      <span
        v-if="reader.showPageNumbers && showHUD"
        class="pointer-events-none absolute right-3 top-16 z-20 rounded-md border border-media-ink/10 bg-black/60 px-1.5 py-0.5 font-mono text-micro tabular-nums text-media-ink/80 backdrop-blur-sm"
      >
        第 {{ isLastRoastPage ? totalPages : currentPage + 1 }} / {{ totalPages }} 页
      </span>

      <div
        v-if="isLastRoastPage"
        class="my-auto max-h-[88vh] w-full max-w-2xl cursor-default select-text overflow-y-auto rounded-xl border border-media-ink/10 bg-reader-surface p-6 text-left shadow-panel custom-scroll sm:p-8"
        @click.stop
        @wheel.stop
      >
        <div class="space-y-2 border-b border-media-ink/10 pb-5 text-center">
          <Sparkles class="mx-auto mb-1 h-7 w-7 text-accent" />
          <h3 class="text-title font-bold text-media-ink">
            本话《{{ currentChapter?.name || '当前话' }}》已读完
          </h3>
        </div>
        <div class="mt-5 space-y-3">
          <button
            v-if="nextChapter"
            type="button"
            class="flex w-full items-center gap-3 rounded-xl border border-media-ink/10 bg-media-ink/[0.04] p-2.5 text-left transition hover:border-accent/50"
            @click="goToChapter(nextChapter.id)"
          >
            <SmartImage
              :src="comicDetail?.cover || ''"
              :alt="comicDetail?.name || '封面'"
              wrapper-class="h-20 w-14 shrink-0 rounded-lg"
            />
            <div class="min-w-0 flex-1">
              <p class="text-micro font-semibold text-accent">下一话</p>
              <p class="mt-0.5 truncate text-body font-semibold text-media-ink">
                {{ nextChapter.name }}
              </p>
            </div>
            <ChevronRight class="h-4 w-4 text-media-ink/45" />
          </button>
          <div class="flex items-center justify-center gap-4 text-caption">
            <button
              type="button"
              class="text-media-ink/60 underline underline-offset-4 hover:text-media-ink"
              @click="rereadChapter"
            >
              重新阅读本话
            </button>
            <RouterLink
              :to="`/comic/${pathWord}`"
              class="text-media-ink/60 underline underline-offset-4 hover:text-media-ink"
            >
              返回目录
            </RouterLink>
          </div>
        </div>
      </div>

      <template v-else-if="doubleIndices.singleIdx !== null || doubleIndices.isWideSpread">
        <div class="flex h-full max-h-screen w-full items-center justify-center overflow-hidden p-2 sm:p-4">
          <ReaderImage
            :key="`wide-${doubleIndices.singleIdx ?? doubleIndices.leftIdx ?? doubleIndices.rightIdx ?? 0}`"
            :src="
              getProcessedUrl(
                images[doubleIndices.singleIdx ?? doubleIndices.leftIdx ?? doubleIndices.rightIdx ?? 0]?.url || '',
                reader.quality
              )
            "
            :alt="`第 ${(doubleIndices.singleIdx ?? 0) + 1} 页`"
            :page-index="doubleIndices.singleIdx ?? 0"
            eager
            :container-class-name="
              cn(
                'flex h-full max-h-screen items-center justify-center',
                doubleIndices.isWideSpread ? 'w-full max-w-[98vw]' : 'w-auto max-w-full'
              )
            "
            class-name="mx-auto max-h-screen object-contain"
            @dimensions="
              (w, h, wide) =>
                handleImageDimensions(
                  doubleIndices.singleIdx ?? doubleIndices.leftIdx ?? doubleIndices.rightIdx ?? 0,
                  w,
                  h,
                  wide
                )
            "
          />
        </div>
      </template>

      <template v-else>
        <div class="flex h-full max-h-screen flex-1 items-center justify-end overflow-hidden">
          <ReaderImage
            v-if="doubleIndices.leftIdx !== null"
            :key="`left-${doubleIndices.leftIdx}`"
            :src="getProcessedUrl(images[doubleIndices.leftIdx].url, reader.quality)"
            :alt="`第 ${doubleIndices.leftIdx + 1} 页`"
            :page-index="doubleIndices.leftIdx"
            eager
            container-class-name="ml-auto max-h-screen w-auto max-w-full"
            class-name="ml-auto max-h-screen w-auto max-w-full object-contain"
            @dimensions="(w, h, wide) => handleImageDimensions(doubleIndices.leftIdx!, w, h, wide)"
          />
        </div>
        <div class="flex h-full max-h-screen flex-1 items-center justify-start overflow-hidden">
          <ReaderImage
            v-if="doubleIndices.rightIdx !== null"
            :key="`right-${doubleIndices.rightIdx}`"
            :src="getProcessedUrl(images[doubleIndices.rightIdx].url, reader.quality)"
            :alt="`第 ${doubleIndices.rightIdx + 1} 页`"
            :page-index="doubleIndices.rightIdx"
            eager
            container-class-name="mr-auto max-h-screen w-auto max-w-full"
            class-name="mr-auto max-h-screen w-auto max-w-full object-contain"
            @dimensions="(w, h, wide) => handleImageDimensions(doubleIndices.rightIdx!, w, h, wide)"
          />
        </div>
      </template>
    </div>

    <!-- BOTTOM HUD -->
    <div
      :class="
        cn(
          'fixed inset-x-0 bottom-0 z-40 transition-transform duration-300 ease-out',
          showHUD ? 'translate-y-0' : 'translate-y-full'
        )
      "
    >
      <div class="mx-auto mb-3 max-w-3xl px-3 sm:px-4">
        <div
          class="rounded-2xl border border-media-ink/12 bg-reader-surface/92 p-3 shadow-panel backdrop-blur-xl"
        >
          <div class="flex items-center gap-3">
            <span class="w-20 shrink-0 text-right font-mono text-caption font-semibold text-accent">
              第 {{ currentPage + 1 }} 页
            </span>
            <div class="relative flex-1">
              <div
                v-if="sliderPreview !== null"
                class="pointer-events-none absolute -top-7 z-10 -translate-x-1/2 rounded-md border border-media-ink/15 bg-reader-surface-2 px-1.5 py-0.5 font-mono text-micro tabular-nums text-media-ink shadow-lg"
                :style="{
                  left: `${totalPages > 1 ? (sliderPreview / (totalPages - 1)) * 100 : 0}%`
                }"
              >
                {{ sliderPreview + 1 }}
              </div>
              <input
                type="range"
                :min="0"
                :max="Math.max(0, totalPages - 1)"
                :value="Math.min(currentPage, Math.max(0, totalPages - 1))"
                aria-label="阅读进度"
                class="h-1.5 w-full cursor-pointer accent-accent"
                @input="handleSliderInput"
                @pointerdown="
                  sliderPreview = Number(($event.currentTarget as HTMLInputElement).value)
                "
                @pointerup="sliderPreview = null"
                @pointercancel="sliderPreview = null"
                @blur="sliderPreview = null"
              />
            </div>
            <span class="w-20 shrink-0 font-mono text-caption text-media-ink/60">
              共 {{ totalPages }} 页
            </span>
          </div>

          <p class="mt-1.5 text-center text-micro text-media-ink/55">
            {{
              isLastRoastPage
                ? `讨论页 · 漫画共 ${totalMangaPages} 页`
                : `第 ${currentPage + 1} 页 / 共 ${totalMangaPages} 页 · 末页为讨论区`
            }}
          </p>

          <div
            class="mt-2.5 flex items-center justify-between gap-2 border-t border-media-ink/10 pt-2.5"
          >
            <button
              type="button"
              :disabled="!prevChapter"
              title="上一话 ["
              aria-label="上一话"
              class="flex items-center gap-1.5 rounded-lg border border-media-ink/12 bg-media-ink/[0.07] px-2.5 py-1.5 text-caption text-media-ink/90 transition hover:border-media-ink/25 disabled:pointer-events-none disabled:opacity-35"
              @click="prevChapter && goToChapter(prevChapter.id)"
            >
              <ChevronLeft class="h-3.5 w-3.5" />
              <span class="hidden sm:inline">上一话</span>
            </button>

            <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              <button
                type="button"
                :aria-label="`章节目录，共 ${allChapters.length} 话`"
                class="flex items-center gap-1.5 rounded-lg border border-media-ink/12 bg-media-ink/[0.07] px-2.5 py-1.5 text-caption text-media-ink/90 transition hover:border-media-ink/25"
                @click="isDrawerOpen = true"
              >
                <List class="h-3.5 w-3.5 text-accent" />
                <span class="hidden sm:inline">目录</span>
                <span class="tabular-nums opacity-60 sm:hidden">{{ allChapters.length }}</span>
              </button>
              <button
                type="button"
                :aria-label="`本话吐槽${roastsTotal > 0 ? ` ${roastsTotal}` : ''}`"
                class="flex items-center gap-1.5 rounded-lg border border-media-ink/12 bg-media-ink/[0.07] px-2.5 py-1.5 text-caption text-media-ink/90 transition hover:border-media-ink/25"
                @click="isRoastsOpen = true"
              >
                <MessageSquareQuote class="h-3.5 w-3.5 text-accent" />
                <span class="hidden sm:inline">吐槽</span>
                <span v-if="roastsTotal > 0" class="tabular-nums opacity-60">{{ roastsTotal }}</span>
              </button>
              <button
                type="button"
                aria-label="阅读设置"
                class="flex items-center gap-1.5 rounded-lg border border-media-ink/12 bg-media-ink/[0.07] px-2.5 py-1.5 text-caption text-media-ink/90 transition hover:border-media-ink/25"
                @click="isSettingsOpen = !isSettingsOpen"
              >
                <Settings2 class="h-3.5 w-3.5" />
                <span class="hidden sm:inline">设置</span>
              </button>
            </div>

            <button
              type="button"
              :disabled="!nextChapter"
              title="下一话 ]"
              aria-label="下一话"
              class="flex items-center gap-1.5 rounded-lg border border-media-ink/12 bg-media-ink/[0.07] px-2.5 py-1.5 text-caption text-media-ink/90 transition hover:border-media-ink/25 disabled:pointer-events-none disabled:opacity-35"
              @click="nextChapter && goToChapter(nextChapter.id)"
            >
              <span class="hidden sm:inline">下一话</span>
              <ChevronRight class="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- EDGE HOVER STRIPS -->
    <div
      aria-hidden="true"
      :class="
        cn(
          'group fixed bottom-0 left-0 top-0 z-30 w-3 cursor-pointer transition-opacity',
          isDrawerOpen ? 'pointer-events-none opacity-0' : 'opacity-100'
        )
      "
      @mouseenter="
        leftCloseTimer && clearTimeout(leftCloseTimer);
        isDrawerOpen = true;
        isRoastsOpen = false;
      "
    >
      <div
        class="absolute left-0 top-1/2 -translate-y-1/2 rounded-r-lg border border-l-0 border-media-ink/10 bg-media-ink/10 px-1 py-6 text-media-ink/60 opacity-0 transition-opacity group-hover:opacity-100"
      >
        <BookOpen class="h-3 w-3" />
      </div>
    </div>

    <div
      aria-hidden="true"
      :class="
        cn(
          'group fixed bottom-0 right-0 top-0 z-30 w-3 cursor-pointer transition-opacity',
          isRoastsOpen ? 'pointer-events-none opacity-0' : 'opacity-100'
        )
      "
      @mouseenter="
        rightCloseTimer && clearTimeout(rightCloseTimer);
        isRoastsOpen = true;
        isDrawerOpen = false;
      "
    >
      <div
        class="absolute right-0 top-1/2 -translate-y-1/2 rounded-l-lg border border-r-0 border-media-ink/10 bg-media-ink/10 px-1 py-6 text-media-ink/60 opacity-0 transition-opacity group-hover:opacity-100"
      >
        <MessageSquareQuote class="h-3 w-3" />
      </div>
    </div>

    <!-- DRAWERS -->
    <ReaderChaptersDrawer
      :open="isDrawerOpen"
      :chapters="allChapters"
      :active-uuid="uuid"
      @close="isDrawerOpen = false"
      @select="goToChapter"
      @mouseenter="leftCloseTimer && clearTimeout(leftCloseTimer)"
      @mouseleave="
        leftCloseTimer = setTimeout(() => {
          isDrawerOpen = false;
        }, 200)
      "
    />

    <ReaderRoastsDrawer
      :open="isRoastsOpen"
      :chapter-uuid="uuid"
      :chapter-name="currentChapter?.name || ''"
      :comic-name="comicDetail?.name || ''"
      :path-word="pathWord"
      @close="isRoastsOpen = false"
      @mouseenter="rightCloseTimer && clearTimeout(rightCloseTimer)"
      @mouseleave="
        rightCloseTimer = setTimeout(() => {
          isRoastsOpen = false;
        }, 200)
      "
    />

    <ReaderSettingsDrawer
      :open="isSettingsOpen"
      :zoom="zoom"
      @close="isSettingsOpen = false"
      @set-zoom="(v) => (zoom = v)"
      @open-help="showHelp = true"
    />

    <!-- KEYBOARD HELP MODAL -->
    <div
      v-if="showHelp"
      class="fixed inset-0 z-[110] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="快捷键说明"
      @click.self="showHelp = false"
    >
      <div
        class="w-full max-w-md rounded-2xl border border-media-ink/15 bg-reader-surface p-5 text-media-ink shadow-panel"
      >
        <div class="mb-4 flex items-center justify-between border-b border-media-ink/10 pb-3">
          <h3 class="text-lead font-semibold">阅读器快捷键</h3>
          <button
            type="button"
            aria-label="关闭"
            class="rounded-lg p-1 text-media-ink/60 hover:bg-media-ink/10 hover:text-media-ink"
            @click="showHelp = false"
          >
            <X class="h-4 w-4" />
          </button>
        </div>
        <div class="space-y-2">
          <div
            v-for="item in SHORTCUTS"
            :key="item.key"
            class="flex items-center justify-between gap-4 rounded-lg bg-media-ink/[0.04] px-3 py-2 text-caption"
          >
            <span class="text-media-ink/80">{{ item.desc }}</span>
            <kbd
              class="shrink-0 rounded border border-media-ink/15 bg-reader-surface-2 px-2 py-0.5 font-mono text-micro text-accent"
            >
              {{ item.key }}
            </kbd>
          </div>
        </div>
      </div>
    </div>
  </main>
</template>
