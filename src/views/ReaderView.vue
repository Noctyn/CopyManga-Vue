<script setup lang="ts">
import {
  computed,
  nextTick,
  onMounted,
  onUnmounted,
  ref,
  shallowRef,
  watch,
  type CSSProperties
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
  MessageSquareQuote,
  Settings2,
  Rows3,
  Square,
  Columns2,
  Contrast,
  ZoomOut,
  Keyboard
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
import ReaderEndBoard from '@/components/reader/ReaderEndBoard.vue';
import ReaderSettingsDrawer from '@/components/reader/ReaderSettingsDrawer.vue';
import ReaderChaptersDrawer from '@/components/reader/ReaderChaptersDrawer.vue';
import ReaderRoastsDrawer from '@/components/reader/ReaderRoastsDrawer.vue';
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
  { key: 'Esc', desc: '关闭抽屉 / 退出全屏 / 返回漫画详情' }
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
const nativeFullscreen = ref(false);
const immersiveFullscreen = ref(false);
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

const displayPageNumber = computed(() =>
  isLastRoastPage.value ? totalPages.value : currentPage.value + 1
);

const sliderFill = computed(() => {
  const max = Math.max(1, totalPages.value - 1);
  const cur = Math.min(currentPage.value, max);
  return `${Math.max(0, Math.min(100, (cur / max) * 100))}%`;
});

const currentModeIcon = computed(() => MODES.find((m) => m.id === reader.mode)?.icon ?? Rows3);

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

const isFullscreen = computed(() => nativeFullscreen.value || immersiveFullscreen.value);

const stagePaddingStyle = computed(() =>
  showHUD.value
    ? { paddingTop: '72px', paddingBottom: '112px', paddingLeft: '12px', paddingRight: '12px' }
    : { padding: '0px' }
);

// Exact aspect-matched pixel boxes so object-contain has zero internal letterbox:
// two pages meet at the stage gap instead of each centering inside a half-width column.
const viewportWidth = ref(window.innerWidth);
const viewportHeight = ref(window.innerHeight);

function onViewportResize() {
  viewportWidth.value = window.innerWidth;
  viewportHeight.value = window.innerHeight;
}

const doubleSlotStyles = computed(() => {
  const ratioOf = (idx: number | null) => {
    if (idx === null) return 0;
    const raw = pageRatios.value[`${chapterKey.value}#${idx}`] ?? DEFAULT_PAGE_RATIO;
    return Math.min(1.14, Math.max(0.4, raw));
  };
  const rL = ratioOf(doubleIndices.value.leftIdx) || DEFAULT_PAGE_RATIO;
  const rR = ratioOf(doubleIndices.value.rightIdx);
  // HUD shown reserves 72px top + 112px bottom; stage reserves 12px padding each side + max 8px gap
  const availH = Math.max(120, viewportHeight.value - (showHUD.value ? 184 : 0));
  const availW = Math.max(120, viewportWidth.value - 32);
  const pairH = Math.floor(Math.min(availH, availW / (rL + rR)));
  const makeSlot = (ratio: number): CSSProperties => ({
    width: `${Math.floor(pairH * ratio)}px`,
    height: `${pairH}px`
  });
  return {
    left: makeSlot(rL),
    right: makeSlot(rR || DEFAULT_PAGE_RATIO)
  };
});

watch(immersiveFullscreen, (active) => {
  document.body.style.overflow = active ? 'hidden' : '';
});

function onFullscreenChange() {
  nativeFullscreen.value = Boolean(document.fullscreenElement);
  if (!nativeFullscreen.value && !immersiveFullscreen.value) showHUD.value = true;
}

async function toggleFullscreen() {
  if (nativeFullscreen.value || document.fullscreenElement) {
    try {
      await document.exitFullscreen();
    } catch {
      // Ignore native exit failure
    }
    nativeFullscreen.value = false;
    immersiveFullscreen.value = false;
    showHUD.value = true;
    return;
  }
  if (immersiveFullscreen.value) {
    immersiveFullscreen.value = false;
    showHUD.value = true;
    return;
  }
  try {
    if (document.fullscreenEnabled === false || !document.documentElement.requestFullscreen) {
      throw new Error('native-fullscreen-unavailable');
    }
    await document.documentElement.requestFullscreen();
    nativeFullscreen.value = true;
    showHUD.value = false;
  } catch {
    // Embedded WebView/iframe environments block Fullscreen API; use full-viewport stage instead
    immersiveFullscreen.value = true;
    showHUD.value = false;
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
      else if (immersiveFullscreen.value) {
        immersiveFullscreen.value = false;
        showHUD.value = true;
      } else router.push(`/comic/${pathWord.value}`);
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
  const { clientX, clientY } = e;
  const winWidth = window.innerWidth;
  const edge = 14;

  if (immersiveFullscreen.value && (clientY <= 24 || clientY >= window.innerHeight - 24)) {
    showHUD.value = true;
  }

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
  window.addEventListener('resize', onViewportResize, { passive: true });
  document.addEventListener('fullscreenchange', onFullscreenChange);
});

onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown);
  window.removeEventListener('wheel', onWheel);
  window.removeEventListener('mousemove', onMouseMove);
  window.removeEventListener('resize', onViewportResize);
  document.removeEventListener('fullscreenchange', onFullscreenChange);
  document.body.style.overflow = '';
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
    class="reader-scope fixed inset-0 z-50 flex select-none flex-col items-center justify-center gap-5 bg-reader-bg text-media-ink/80"
    :data-tone="reader.canvasTone"
  >
    <div class="relative flex h-16 w-16 items-center justify-center">
      <span class="absolute inset-0 animate-pulse rounded-full bg-accent/15 blur-xl" />
      <span class="h-12 w-12 animate-spin rounded-full border-2 border-media-ink/10 border-t-accent" />
      <span class="absolute h-4 w-4 rounded-full bg-accent/85 shadow-glow-sm" />
    </div>
    <div class="space-y-1 text-center">
      <p class="text-sm font-semibold tracking-wide text-media-ink">正在解密章节画面</p>
      <p class="text-xs text-media-ink/50">加载完成后即刻开启沉浸阅读</p>
    </div>
  </div>

  <!-- Error -->
  <div
    v-else-if="error || images.length === 0"
    class="reader-scope fixed inset-0 z-50 flex flex-col items-center justify-center gap-5 bg-reader-bg px-6 text-center text-media-ink"
    :data-tone="reader.canvasTone"
  >
    <span class="flex h-16 w-16 items-center justify-center rounded-3xl bg-danger/12 text-danger">
      <X class="h-7 w-7" />
    </span>
    <div class="max-w-sm space-y-2">
      <p class="text-lg font-bold text-media-ink">章节加载失败</p>
      <p class="text-xs leading-relaxed text-media-ink/60">{{ error || '该章节暂无图片数据' }}</p>
    </div>
    <div class="flex gap-2.5">
      <button
        type="button"
        class="rounded-full border border-media-ink/15 bg-media-ink/5 px-5 py-2 text-xs font-medium text-media-ink/85 transition hover:bg-media-ink/12"
        @click="router.push(`/comic/${pathWord}`)"
      >
        返回详情
      </button>
      <button
        type="button"
        class="rounded-full bg-accent px-5 py-2 text-xs font-semibold text-on-accent shadow-glow-sm transition hover:bg-accent-hi"
        @click="retry"
      >
        重新加载
      </button>
    </div>
  </div>

  <!-- Reader Stage -->
  <main
    v-else
    :data-tone="reader.canvasTone"
    :class="
      cn(
        'reader-scope w-full select-none bg-reader-bg text-media-ink',
        immersiveFullscreen && reader.mode !== 'vertical'
          ? 'fixed inset-0 z-50 overflow-hidden'
          : 'relative min-h-dvh overflow-x-hidden'
      )
    "
    aria-label="漫画阅读器"
    @touchstart="onPinchStart"
    @touchmove="onPinchMove"
    @touchend="onPinchEnd"
  >
    <!-- TOP HUD -->
    <div
      :class="
        cn(
          'fixed inset-x-3 top-3 z-40 mx-auto max-w-5xl transition-all duration-300 ease-out',
          showHUD
            ? 'translate-y-0 opacity-100'
            : 'pointer-events-none -translate-y-[calc(100%_+_2rem)] opacity-0'
        )
      "
    >
      <div
        class="flex h-14 items-center justify-between gap-2 rounded-2xl border border-media-ink/12 bg-reader-surface/88 px-2.5 shadow-panel backdrop-blur-xl sm:gap-3 sm:px-3.5"
      >
        <div class="flex min-w-0 items-center gap-2.5">
          <RouterLink
            :to="`/comic/${pathWord}`"
            aria-label="返回详情"
            title="返回详情 (Esc)"
            class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-media-ink/[0.06] text-media-ink/85 transition hover:bg-media-ink/12 hover:text-media-ink"
          >
            <ArrowLeft class="h-4 w-4" />
          </RouterLink>
          <div class="min-w-0">
            <p class="truncate text-[11px] leading-tight text-media-ink/50">
              {{ comicDetail?.name || pathWord }}
            </p>
            <p class="mt-0.5 truncate text-xs font-semibold leading-tight text-media-ink sm:text-[13px]">
              {{ currentChapter?.name || '当前章节' }}
            </p>
          </div>
          <span
            v-if="reader.showPageNumbers"
            class="hidden shrink-0 rounded-full bg-media-ink/[0.08] px-2.5 py-1 font-mono text-[10px] font-semibold tabular-nums text-media-ink/80 lg:inline-block"
          >
            {{ pageLabel }}
          </span>
        </div>

        <div class="hidden shrink-0 items-center gap-2 md:flex">
          <div class="flex rounded-full border border-media-ink/10 bg-media-ink/[0.06] p-1">
            <button
              v-for="item in MODES"
              :key="item.id"
              type="button"
              :class="
                cn(
                  'flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-all',
                  reader.mode === item.id
                    ? 'bg-accent text-on-accent shadow-glow-sm'
                    : 'text-media-ink/70 hover:text-media-ink'
                )
              "
              @click="reader.setMode(item.id)"
            >
              <component :is="item.icon" class="h-3.5 w-3.5" />
              <span>{{ item.label }}</span>
            </button>
          </div>

          <button
            type="button"
            title="切换图片分辨率"
            class="flex items-center gap-1.5 rounded-full border border-media-ink/10 bg-media-ink/[0.06] px-3 py-1.5 text-xs font-medium text-media-ink/85 transition hover:border-accent/40 hover:text-accent"
            @click="reader.setQuality(reader.quality === 'c1500x' ? 'c800x' : 'c1500x')"
          >
            <Contrast class="h-3.5 w-3.5" />
            {{ reader.quality === 'c1500x' ? '原画' : '省流' }}
          </button>
        </div>

        <div class="flex shrink-0 items-center gap-1">
          <button
            type="button"
            aria-label="切换阅读模式"
            title="切换阅读模式 (M)"
            class="flex h-9 w-9 items-center justify-center rounded-full bg-media-ink/[0.06] text-accent transition hover:bg-accent-soft md:hidden"
            @click="cycleMode"
          >
            <component :is="currentModeIcon" class="h-4 w-4" />
          </button>
          <button
            type="button"
            title="查看本话吐槽 (T)"
            aria-label="本话吐槽面板"
            class="hidden h-9 items-center gap-1.5 rounded-full bg-media-ink/[0.06] px-3 text-xs font-medium text-media-ink/85 transition hover:bg-accent-soft hover:text-accent sm:flex"
            @click="isRoastsOpen = !isRoastsOpen"
          >
            <MessageSquareQuote class="h-3.5 w-3.5 text-accent" />
            <span>吐槽</span>
            <span v-if="roastsTotal > 0" class="tabular-nums opacity-65">{{ roastsTotal }}</span>
          </button>
          <button
            type="button"
            title="全屏 (F)"
            aria-label="切换全屏"
            class="hidden h-9 w-9 items-center justify-center rounded-full text-media-ink/80 transition hover:bg-media-ink/10 hover:text-media-ink sm:flex"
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
                'flex h-9 w-9 items-center justify-center rounded-full transition',
                isSettingsOpen
                  ? 'bg-accent text-on-accent'
                  : 'bg-media-ink/[0.06] text-media-ink/85 hover:bg-media-ink/12 hover:text-media-ink'
              )
            "
            @click="isSettingsOpen = !isSettingsOpen"
          >
            <Settings2 class="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>

    <!-- Immersive fullscreen exit affordance (for touch devices / hidden HUD) -->
    <button
      v-if="immersiveFullscreen && !showHUD"
      type="button"
      aria-label="退出全屏"
      title="退出全屏 (Esc)"
      class="fixed right-3 top-3 z-50 flex h-9 w-9 items-center justify-center rounded-full border border-media-ink/15 bg-reader-surface/90 text-media-ink/85 shadow-panel backdrop-blur-xl transition hover:text-accent"
      @click.stop="toggleFullscreen"
    >
      <Minimize class="h-4 w-4" />
    </button>

    <!-- Zoom reset pill -->
    <button
      v-if="zoom > 1 && reader.mode !== 'double'"
      type="button"
      :class="
        cn(
          'fixed left-1/2 z-30 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-accent/30 bg-reader-surface/90 px-3 py-1.5 text-[11px] font-semibold text-accent shadow-panel backdrop-blur-xl transition-all duration-200',
          showHUD ? 'bottom-36' : 'bottom-4'
        )
      "
      @click="zoom = 1"
    >
      <ZoomOut class="h-3 w-3" />
      缩放 {{ Math.round(zoom * 100) }}% · 点击复位
    </button>

    <!-- VERTICAL MODE -->
    <div
      v-if="reader.mode === 'vertical'"
      ref="verticalContainerRef"
      :style="{
        zoom,
        gap: `${reader.verticalGap}px`,
        paddingTop: showHUD ? '72px' : '0px',
        paddingBottom: '6rem'
      }"
      class="mx-auto flex w-full max-w-6xl flex-col items-center px-0"
      @click="showHUD = !showHUD"
    >
      <div
        v-for="(img, index) in images"
        :key="`${uuid}-${index}`"
        :ref="(el) => (pageEls[index] = el as HTMLDivElement | null)"
        :data-page-index="index"
        :style="
          reader.imageFit === 'contain'
            ? {
                aspectRatio: `${pageRatios[`${chapterKey}#${index}`] ?? DEFAULT_PAGE_RATIO} / 1`,
                height: showHUD ? 'calc(100dvh - 11.5rem)' : '100dvh',
                width: 'auto',
                maxWidth: '100%',
                marginLeft: 'auto',
                marginRight: 'auto'
              }
            : {
                aspectRatio: `${pageRatios[`${chapterKey}#${index}`] ?? DEFAULT_PAGE_RATIO} / 1`
              }
        "
        :class="
          cn(
            'relative flex items-center justify-center overflow-hidden bg-reader-bg',
            reader.imageFit === 'contain' ? '' : 'w-full',
            reader.verticalGap > 0 && 'sm:rounded-2xl'
          )
        "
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
          class="pointer-events-none absolute bottom-2.5 right-2.5 z-20 rounded-full bg-black/65 px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-white/90 backdrop-blur-xl"
        >
          {{ index + 1 }} / {{ totalMangaPages }}
        </span>
      </div>

      <!-- Unified End Board (Vertical) -->
      <div v-if="images.length > 0" class="mx-auto mt-10 w-full max-w-2xl px-3">
        <ReaderEndBoard
          :path-word="pathWord"
          :comic-name="comicDetail?.name || pathWord"
          :cover="comicDetail?.cover || images[0]?.url || ''"
          :chapter-name="currentChapter?.name || '当前话'"
          :next-chapter="nextChapter"
          :prev-chapter="prevChapter"
          :roasts="chapterRoasts"
          :roasts-total="roastsTotal"
          show-roasts
          @select-chapter="goToChapter"
          @reread="rereadChapter"
          @open-roasts="isRoastsOpen = true"
        />
      </div>
    </div>

    <!-- SINGLE PAGE MODE -->
    <div
      v-else-if="reader.mode === 'single'"
      :style="stagePaddingStyle"
      class="fixed inset-0 flex cursor-pointer items-center justify-center overflow-hidden bg-reader-bg select-none"
      @click="handlePageClick"
      @touchstart="onStageTouchStart"
      @touchend="onStageTouchEnd"
    >
      <span
        v-if="reader.showPageNumbers && showHUD"
        class="pointer-events-none absolute right-4 top-[80px] z-20 hidden rounded-full bg-black/60 px-2.5 py-1 font-mono text-[11px] font-semibold tabular-nums text-white/90 backdrop-blur-xl sm:block"
      >
        第 {{ displayPageNumber }} / {{ totalPages }} 页
      </span>

      <div
        v-if="isLastRoastPage"
        class="custom-scroll max-h-full w-full max-w-2xl cursor-default select-text overflow-y-auto px-1 py-2"
        @click.stop
        @wheel.stop
      >
        <ReaderEndBoard
          :path-word="pathWord"
          :comic-name="comicDetail?.name || pathWord"
          :cover="comicDetail?.cover || images[0]?.url || ''"
          :chapter-name="currentChapter?.name || '当前话'"
          :next-chapter="nextChapter"
          :prev-chapter="prevChapter"
          compact
          @select-chapter="goToChapter"
          @reread="rereadChapter"
          @open-roasts="isRoastsOpen = true"
        />
      </div>

      <div
        v-else
        ref="stageRef"
        :style="{ zoom }"
        class="flex h-full w-full items-center justify-center overflow-hidden"
      >
        <ReaderImage
          :key="currentPage"
          :src="getProcessedUrl(images[currentPage]?.url || '', reader.quality)"
          :alt="`第 ${currentPage + 1} 页`"
          :page-index="currentPage"
          eager
          container-class-name="h-full w-full bg-transparent"
          class-name="h-full w-full object-contain"
        />
      </div>
    </div>

    <!-- DOUBLE PAGE MODE -->
    <div
      v-else
      ref="stageRef"
      :style="stagePaddingStyle"
      class="fixed inset-0 flex cursor-pointer items-center justify-center gap-0.5 overflow-hidden bg-reader-bg select-none sm:gap-2"
      @click="handlePageClick"
      @touchstart="onStageTouchStart"
      @touchend="onStageTouchEnd"
    >
      <span
        v-if="reader.showPageNumbers && showHUD"
        class="pointer-events-none absolute right-4 top-[80px] z-20 hidden rounded-full bg-black/60 px-2.5 py-1 font-mono text-[11px] font-semibold tabular-nums text-white/90 backdrop-blur-xl sm:block"
      >
        第 {{ displayPageNumber }} / {{ totalPages }} 页
      </span>

      <div
        v-if="isLastRoastPage"
        class="custom-scroll max-h-full w-full max-w-2xl cursor-default select-text overflow-y-auto px-1 py-2"
        @click.stop
        @wheel.stop
      >
        <ReaderEndBoard
          :path-word="pathWord"
          :comic-name="comicDetail?.name || pathWord"
          :cover="comicDetail?.cover || images[0]?.url || ''"
          :chapter-name="currentChapter?.name || '当前话'"
          :next-chapter="nextChapter"
          :prev-chapter="prevChapter"
          compact
          @select-chapter="goToChapter"
          @reread="rereadChapter"
          @open-roasts="isRoastsOpen = true"
        />
      </div>

      <template v-else-if="doubleIndices.singleIdx !== null || doubleIndices.isWideSpread">
        <div class="flex h-full w-full items-center justify-center overflow-hidden">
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
            container-class-name="h-full w-full bg-transparent"
            class-name="mx-auto h-full w-full object-contain"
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
        <div class="relative shrink-0 overflow-hidden" :style="doubleSlotStyles.left">
          <ReaderImage
            v-if="doubleIndices.leftIdx !== null"
            :key="`left-${doubleIndices.leftIdx}`"
            :src="getProcessedUrl(images[doubleIndices.leftIdx].url, reader.quality)"
            :alt="`第 ${doubleIndices.leftIdx + 1} 页`"
            :page-index="doubleIndices.leftIdx"
            eager
            container-class-name="h-full w-full bg-transparent"
            class-name="h-full w-full object-contain"
            @dimensions="(w, h, wide) => handleImageDimensions(doubleIndices.leftIdx!, w, h, wide)"
          />
        </div>
        <div
          v-if="doubleIndices.rightIdx !== null"
          class="relative shrink-0 overflow-hidden"
          :style="doubleSlotStyles.right"
        >
          <ReaderImage
            :key="`right-${doubleIndices.rightIdx}`"
            :src="getProcessedUrl(images[doubleIndices.rightIdx].url, reader.quality)"
            :alt="`第 ${doubleIndices.rightIdx + 1} 页`"
            :page-index="doubleIndices.rightIdx"
            eager
            container-class-name="h-full w-full bg-transparent"
            class-name="h-full w-full object-contain"
            @dimensions="(w, h, wide) => handleImageDimensions(doubleIndices.rightIdx!, w, h, wide)"
          />
        </div>
      </template>
    </div>

    <!-- BOTTOM HUD -->
    <div
      :class="
        cn(
          'fixed inset-x-3 bottom-3 z-40 mx-auto max-w-3xl transition-all duration-300 ease-out',
          showHUD
            ? 'translate-y-0 opacity-100'
            : 'pointer-events-none translate-y-[calc(100%_+_2rem)] opacity-0'
        )
      "
    >
      <div
        class="rounded-[22px] border border-media-ink/12 bg-reader-surface/92 p-3 shadow-panel backdrop-blur-xl sm:px-4"
      >
        <div class="flex items-center gap-2 sm:gap-3">
          <span
            class="shrink-0 whitespace-nowrap font-mono text-[11px] font-bold tabular-nums text-accent sm:text-xs"
          >
            第 {{ displayPageNumber }} / {{ totalPages }} 页
          </span>

          <div class="relative min-w-0 flex-1">
            <div
              v-if="sliderPreview !== null"
              class="pointer-events-none absolute -top-8 z-10 -translate-x-1/2 rounded-lg border border-accent/25 bg-reader-surface px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-accent shadow-lg"
              :style="{
                left: `${Math.min(90, Math.max(10, totalPages > 1 ? (sliderPreview / (totalPages - 1)) * 100 : 0))}%`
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
              class="reader-slider block w-full"
              :style="{ '--fill': sliderFill }"
              @input="handleSliderInput"
              @pointerdown="
                sliderPreview = Number(($event.currentTarget as HTMLInputElement).value)
              "
              @pointerup="sliderPreview = null"
              @pointercancel="sliderPreview = null"
              @blur="sliderPreview = null"
            />
          </div>

          <span class="hidden shrink-0 text-[11px] tabular-nums text-media-ink/45 sm:inline">
            {{ isLastRoastPage ? '讨论页' : `共 ${totalMangaPages} 页` }}
          </span>
        </div>

        <div
          class="mt-2.5 flex items-center justify-between gap-2 border-t border-media-ink/10 pt-2.5"
        >
          <button
            type="button"
            :disabled="!prevChapter"
            title="上一话 ["
            aria-label="上一话"
            class="flex shrink-0 items-center gap-1 rounded-full bg-media-ink/[0.07] px-2.5 py-1.5 text-xs font-medium text-media-ink/90 transition hover:bg-media-ink/12 disabled:pointer-events-none disabled:opacity-30 sm:px-3"
            @click="prevChapter && goToChapter(prevChapter.id)"
          >
            <ChevronLeft class="h-3.5 w-3.5" />
            <span class="hidden sm:inline">上一话</span>
          </button>

          <div class="flex min-w-0 items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              :aria-label="`章节目录，共 ${allChapters.length} 话`"
              :class="
                cn(
                  'flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-medium transition sm:px-3',
                  isDrawerOpen
                    ? 'bg-accent-soft text-accent'
                    : 'bg-media-ink/[0.07] text-media-ink/90 hover:bg-media-ink/12'
                )
              "
              @click="isDrawerOpen = !isDrawerOpen"
            >
              <List class="h-3.5 w-3.5 text-accent" />
              <span class="hidden sm:inline">目录</span>
              <span class="font-mono text-[10px] tabular-nums text-media-ink/50 sm:hidden">{{ allChapters.length }}</span>
            </button>

            <button
              type="button"
              :aria-label="`本话吐槽${roastsTotal > 0 ? ` ${roastsTotal}` : ''}`"
              :class="
                cn(
                  'flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-medium transition sm:px-3',
                  isRoastsOpen
                    ? 'bg-accent-soft text-accent'
                    : 'bg-media-ink/[0.07] text-media-ink/90 hover:bg-media-ink/12'
                )
              "
              @click="isRoastsOpen = !isRoastsOpen"
            >
              <MessageSquareQuote class="h-3.5 w-3.5 text-accent" />
              <span class="hidden sm:inline">吐槽</span>
              <span v-if="roastsTotal > 0" class="font-mono text-[10px] tabular-nums text-media-ink/50">{{ roastsTotal }}</span>
            </button>

            <button
              type="button"
              aria-label="阅读设置"
              :class="
                cn(
                  'flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-medium transition sm:px-3',
                  isSettingsOpen
                    ? 'bg-accent text-on-accent'
                    : 'bg-media-ink/[0.07] text-media-ink/90 hover:bg-media-ink/12'
                )
              "
              @click="isSettingsOpen = !isSettingsOpen"
            >
              <Settings2 class="h-3.5 w-3.5" />
              <span class="hidden sm:inline">设置</span>
            </button>

            <button
              type="button"
              aria-label="快捷键说明"
              title="快捷键说明 (?)"
              class="hidden h-8 w-8 items-center justify-center rounded-full text-media-ink/60 transition hover:bg-media-ink/10 hover:text-media-ink sm:flex"
              @click="showHelp = true"
            >
              <Keyboard class="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            :disabled="!nextChapter"
            title="下一话 ]"
            aria-label="下一话"
            class="flex shrink-0 items-center gap-1 rounded-full bg-accent-soft px-2.5 py-1.5 text-xs font-semibold text-accent transition hover:bg-accent hover:text-on-accent disabled:pointer-events-none disabled:opacity-30 sm:px-3"
            @click="nextChapter && goToChapter(nextChapter.id)"
          >
            <span class="hidden sm:inline">下一话</span>
            <ChevronRight class="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>

    <!-- EDGE HOVER STRIPS -->
    <div
      aria-hidden="true"
      :class="
        cn(
          'group fixed bottom-0 left-0 top-0 z-30 hidden w-3 cursor-pointer transition-opacity sm:block',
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
        class="absolute left-0 top-1/2 -translate-y-1/2 rounded-r-full bg-accent-soft/90 px-1.5 py-5 text-accent opacity-0 shadow-lg backdrop-blur-xl transition-opacity group-hover:opacity-100"
      >
        <BookOpen class="h-3.5 w-3.5" />
      </div>
    </div>

    <div
      aria-hidden="true"
      :class="
        cn(
          'group fixed bottom-0 right-0 top-0 z-30 hidden w-3 cursor-pointer transition-opacity sm:block',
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
        class="absolute right-0 top-1/2 -translate-y-1/2 rounded-l-full bg-accent-soft/90 px-1.5 py-5 text-accent opacity-0 shadow-lg backdrop-blur-xl transition-opacity group-hover:opacity-100"
      >
        <MessageSquareQuote class="h-3.5 w-3.5" />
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
      class="fixed inset-0 z-[110] flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="快捷键说明"
      @click.self="showHelp = false"
    >
      <div
        class="w-full max-w-md rounded-[28px] border border-media-ink/15 bg-reader-surface/96 p-5 text-media-ink shadow-panel sm:p-6"
      >
        <div class="mb-4 flex items-center justify-between border-b border-media-ink/10 pb-4">
          <div>
            <h3 class="text-base font-bold text-media-ink">阅读器快捷键</h3>
            <p class="mt-0.5 text-[11px] text-media-ink/50">键盘操控，沉浸不中断</p>
          </div>
          <button
            type="button"
            aria-label="关闭快捷键说明"
            class="flex h-8 w-8 items-center justify-center rounded-full text-media-ink/65 transition hover:bg-media-ink/10 hover:text-media-ink"
            @click="showHelp = false"
          >
            <X class="h-4 w-4" />
          </button>
        </div>
        <div class="space-y-1.5">
          <div
            v-for="item in SHORTCUTS"
            :key="item.key"
            class="flex items-center justify-between gap-4 rounded-xl px-3 py-2 text-xs transition hover:bg-media-ink/[0.04]"
          >
            <span class="text-media-ink/80">{{ item.desc }}</span>
            <kbd
              class="shrink-0 rounded-lg border border-media-ink/15 bg-media-ink/[0.06] px-2.5 py-1 font-mono text-[11px] font-semibold text-accent"
            >
              {{ item.key }}
            </kbd>
          </div>
        </div>
      </div>
    </div>
  </main>
</template>