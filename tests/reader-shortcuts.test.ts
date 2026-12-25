import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory, createRouter } from 'vue-router';
import { useReaderStore } from '@/stores/reader';
import ReaderImage from '@/components/reader/ReaderImage.vue';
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

  it('falls back to full-viewport immersive stage when native fullscreen is blocked and restores HUD cleanly', async () => {
    const { wrapper: w } = await mountReader();
    const originalReq = document.documentElement.requestFullscreen;

    Object.defineProperty(document, 'fullscreenEnabled', { value: true, configurable: true });
    document.documentElement.requestFullscreen = vi
      .fn()
      .mockRejectedValue(new Error('Permissions check failed'));

    try {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'f' }));
      await flushPromises();
      await flushPromises();

      // Switch to single mode and check HUD-hidden stage fills viewport
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'm' }));
      await flushPromises();

      const stage = w.find('main[aria-label="漫画阅读器"]');
      expect(stage.exists()).toBe(true);
      expect(stage.classes()).toContain('fixed');
      expect(document.body.style.overflow).toBe('hidden');

      const firstImg = w.find('main[aria-label="漫画阅读器"] img');
      expect(firstImg.exists()).toBe(true);
      expect(firstImg.classes()).toContain('h-full');
      expect(firstImg.classes()).toContain('object-contain');

      // Tap exit affordance works without keyboard
      const exitBtn = w.find('button[aria-label="退出全屏"]');
      expect(exitBtn.exists()).toBe(true);
      await exitBtn.trigger('click');
      await flushPromises();

      expect(stage.classes()).not.toContain('fixed');
      expect(document.body.style.overflow).toBe('');
      const singleStage = w.find('main div.fixed.inset-0');
      expect(singleStage.exists()).toBe(true);
      expect((singleStage.element as HTMLElement).style.paddingTop).toBe('72px');
    } finally {
      document.documentElement.requestFullscreen = originalReq;
      Reflect.deleteProperty(document, 'fullscreenEnabled');
      document.body.style.overflow = '';
    }
  });

  it('sizes double-page slots by real image aspect ratios instead of half-width flex-1 letterbox boxes', async () => {
    const { wrapper: w } = await mountReader();
    const reader = useReaderStore();

    reader.setMode('double');
    await flushPromises();

    const imgs = w.findAllComponents(ReaderImage);
    expect(imgs.length).toBe(2);
    imgs[0].vm.$emit('dimensions', 1200, 2000, false); // ratio 0.6
    imgs[1].vm.$emit('dimensions', 1500, 2000, false); // ratio 0.75
    await flushPromises();

    const stage = w.find('main div.fixed.inset-0');
    const slots = stage.findAll(':scope > div.shrink-0');
    expect(slots.length).toBe(2);
    for (const slot of slots) {
      expect(slot.classes()).not.toContain('flex-1');
    }

    const leftStyle = (slots[0].element as HTMLElement).style;
    const rightStyle = (slots[1].element as HTMLElement).style;
    const wL = Number.parseFloat(leftStyle.width);
    const hL = Number.parseFloat(leftStyle.height);
    const wR = Number.parseFloat(rightStyle.width);
    const hR = Number.parseFloat(rightStyle.height);
    expect(hL).toBeGreaterThan(100);
    expect(hR).toBe(hL);
    expect(Math.abs(wL / hL - 0.6)).toBeLessThan(0.01);
    expect(Math.abs(wR / hR - 0.75)).toBeLessThan(0.01);
  });
});
