import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory, createRouter } from 'vue-router';
import { useReaderStore } from '@/stores/reader';
import ReaderView from '@/views/ReaderView.vue';

vi.mock('@/services/api', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/services/api')>();
  return {
    ...mod,
    fetchChapterImages: vi.fn().mockResolvedValue([
      { url: 'https://img.example/1.webp' },
      { url: 'https://img.example/2.webp' },
      { url: 'https://img.example/3.webp' }
    ]),
    fetchComicChapters: vi.fn().mockResolvedValue({
      build: { path_word: 'demo', type: [{ id: 1, name: '话' }] },
      groups: {
        default: {
          count: 2,
          path_word: 'default',
          chapters: [
            { id: 'ch-1', name: '第1话', type: 1 },
            { id: 'ch-2', name: '第2话', type: 1 }
          ]
        }
      }
    }),
    fetchComicDetail: vi.fn().mockResolvedValue({
      path_word: 'demo',
      name: '测试漫画',
      cover: 'https://img.example/cover.webp',
      alias: '',
      author: [],
      popular: '10W',
      datetime_updated: '2026-12-01',
      status: '连载中',
      theme: [],
      comic_id: 'cid-1',
      description: '',
      dnt: 9,
      ccz: ''
    }),
    fetchChapterRoasts: vi.fn().mockResolvedValue({ total: 0, list: [] })
  };
});

describe('ReaderView keyboard shortcuts & RTL/LTR paging', () => {
  let wrapper: ReturnType<typeof mount> | null = null;

  beforeEach(() => {
    localStorage.clear();
    setActivePinia(createPinia());
    window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
  });

  afterEach(() => {
    wrapper?.unmount();
    wrapper = null;
  });

  async function mountReader() {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/comic/:path_word/chapter/:uuid', component: ReaderView },
        { path: '/comic/:path_word', component: { template: '<div />' } },
        { path: '/comic/:path_word/chapter/:uuid/roasts', component: { template: '<div />' } }
      ]
    });
    await router.push('/comic/demo/chapter/ch-1');
    await router.isReady();

    wrapper = mount(ReaderView, {
      global: {
        plugins: [router]
      }
    });
    await flushPromises();
    return { wrapper, router };
  }

  it('cycles modes (m), toggles HUD (h), opens drawers (c/t), and pages with ArrowRight/ArrowLeft in LTR & RTL', async () => {
    const { wrapper: w } = await mountReader();
    const reader = useReaderStore();

    expect(reader.mode).toBe('vertical');

    // Cycle mode: vertical -> single -> double -> vertical
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'm' }));
    await flushPromises();
    expect(reader.mode).toBe('single');

    // LTR paging: ArrowRight moves forward from page 1 to page 2
    expect(w.text()).toContain('第 1 / 4 页');
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    await flushPromises();
    expect(w.text()).toContain('第 2 / 4 页');

    // Switch to RTL: ArrowLeft now moves forward to page 3
    reader.setReadingDirection('rtl');
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
    await flushPromises();
    expect(w.text()).toContain('第 3 / 4 页');

    // Toggle HUD with h
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'h' }));
    await flushPromises();
    expect(w.find('[aria-label="阅读进度"]').exists()).toBe(true); // stays in DOM, slides off-screen

    // Open chapters drawer (c) and close with Escape
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'c' }));
    await flushPromises();
    expect(w.find('.chapter-drawer').attributes('aria-hidden')).toBe('false');

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await flushPromises();
    expect(w.find('.chapter-drawer').attributes('aria-hidden')).toBe('true');

    // Open roasts drawer (t)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 't' }));
    await flushPromises();
    expect(w.find('.roasts-drawer').attributes('aria-hidden')).toBe('false');

    // Cycle to double mode and toggle spread offset (p)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'm' }));
    await flushPromises();
    expect(reader.mode).toBe('double');
    expect(reader.spreadOffset).toBe(false);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'p' }));
    await flushPromises();
    expect(reader.spreadOffset).toBe(true);
  });
});
