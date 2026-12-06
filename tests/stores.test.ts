import { beforeEach, describe, expect, it } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { useThemeStore } from '@/stores/theme';
import { useHistoryStore } from '@/stores/history';
import { useReaderStore } from '@/stores/reader';
import { useUiStore } from '@/stores/ui';

describe('Pinia stores & persistence', () => {
  beforeEach(() => {
    localStorage.clear();
    document.head.innerHTML = '<meta name="theme-color" content="#191A1C" />';
    document.documentElement.className = '';
    setActivePinia(createPinia());
  });

  it('cycles and persists 3 themes with DOM class and theme-color sync', () => {
    const store = useThemeStore();
    expect(store.theme).toBe('dark');

    store.setTheme('light');
    expect(document.documentElement.classList.contains('light')).toBe(true);
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe(
      '#F4F5F7'
    );

    store.cycleTheme();
    expect(store.theme).toBe('amoled');
    expect(document.documentElement.classList.contains('amoled')).toBe(true);
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe(
      '#0B0C0E'
    );
  });

  it('saves, sorts, removes, and clears reading history', () => {
    const history = useHistoryStore();
    history.saveProgress({
      path_word: 'a',
      comicName: 'Comic A',
      cover: '',
      chapterId: 'c1',
      chapterName: 'Ch1',
      pageIndex: 3,
      totalPages: 20
    });
    expect(history.getProgress('a')?.pageIndex).toBe(3);
    expect(history.recentList).toHaveLength(1);

    history.removeEntry('a');
    expect(history.recentList).toHaveLength(0);

    history.saveProgress({
      path_word: 'b',
      comicName: 'Comic B',
      cover: '',
      chapterId: 'c2',
      chapterName: 'Ch2',
      pageIndex: 1,
      totalPages: 10
    });
    history.clearHistory();
    expect(history.recentList).toHaveLength(0);
  });

  it('persists reader preferences and UI preferences with recent search cap at 10', () => {
    const reader = useReaderStore();
    reader.setCanvasTone('warm');
    reader.setVerticalGap(16);
    reader.setReadingDirection('rtl');

    const ui = useUiStore();
    ui.setViewMode('list');
    ui.setOpenInNewTab(true);
    for (let i = 1; i <= 12; i += 1) {
      ui.pushRecentSearch(`term-${i}`);
    }
    expect(ui.recentSearches).toHaveLength(10);
    expect(ui.recentSearches[0]).toBe('term-12');

    // Re-hydrate fresh Pinia instance from localStorage
    setActivePinia(createPinia());
    const reader2 = useReaderStore();
    const ui2 = useUiStore();
    expect(reader2.canvasTone).toBe('warm');
    expect(reader2.verticalGap).toBe(16);
    expect(reader2.readingDirection).toBe('rtl');
    expect(ui2.viewMode).toBe('list');
    expect(ui2.openInNewTab).toBe(true);
  });
});
