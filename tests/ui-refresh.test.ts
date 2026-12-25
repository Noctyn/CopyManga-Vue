import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, nextTick } from 'vue';
import { mount, type VueWrapper } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory, createRouter, type Router } from 'vue-router';
import { prefetchComicDetail } from '@/services/api';
import type { ChapterItem, ComicItem } from '@/services/types';
import { useThemeStore } from '@/stores/theme';
import { useUiStore } from '@/stores/ui';
import { useReaderStore } from '@/stores/reader';
import AppTopBar from '@/components/layout/AppTopBar.vue';
import MangaCard from '@/components/manga/MangaCard.vue';
import MangaCardGrid from '@/components/manga/MangaCardGrid.vue';
import UiModal from '@/components/ui/UiModal.vue';
import SegmentedControl from '@/components/ui/SegmentedControl.vue';
import ReaderEndBoard from '@/components/reader/ReaderEndBoard.vue';
import ReaderChaptersDrawer from '@/components/reader/ReaderChaptersDrawer.vue';
import ReaderSettingsDrawer from '@/components/reader/ReaderSettingsDrawer.vue';

vi.mock('@/services/api', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return {
    ...actual,
    prefetchComicDetail: vi.fn()
  };
});

const mockedPrefetch = vi.mocked(prefetchComicDetail);

function makeRouter(): Router {
  const stub = { template: '<div />' };
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: stub },
      { path: '/comics', component: stub },
      { path: '/rank', component: stub },
      { path: '/filter', component: stub },
      { path: '/topic', component: stub },
      { path: '/bookshelf', component: stub },
      { path: '/person', component: stub },
      { path: '/:pathMatch(.*)*', component: stub }
    ]
  });
}

function makeComic(overrides: Partial<ComicItem> = {}): ComicItem {
  return {
    name: '测试漫画',
    path_word: 'test-comic',
    cover: 'https://example.com/cover.jpg',
    ...overrides
  };
}

let activeWrappers: Array<VueWrapper<unknown>> = [];

function track<T extends VueWrapper<unknown>>(w: T): T {
  activeWrappers.push(w);
  return w;
}

beforeEach(() => {
  localStorage.clear();
  document.documentElement.className = '';
  setActivePinia(createPinia());
  mockedPrefetch.mockReset();
});

afterEach(() => {
  for (const w of activeWrappers) w.unmount();
  activeWrappers = [];
  document.body.innerHTML = '';
  document.body.style.overflow = '';
  vi.useRealTimers();
});

describe('AppTopBar 顶部悬浮导航', () => {
  it('渲染 6 个主导航项并高亮当前路由', async () => {
    const router = makeRouter();
    await router.push('/rank');
    await router.isReady();

    const w = track(
      mount(AppTopBar, {
        global: { plugins: [router] }
      })
    );

    const links = w.find('nav[aria-label="主导航"]').findAll('a');
    expect(links).toHaveLength(6);
    expect(links.map((l) => l.text())).toEqual(['首页', '发现', '排行', '题材', '专题', '书架']);
    const activeLink = links.find((l) => l.attributes('aria-current') === 'page');
    expect(activeLink?.text()).toBe('排行');
  });

  it('点击搜索入口与快捷键打开快速搜索弹窗', async () => {
    const router = makeRouter();
    await router.push('/');
    await router.isReady();

    const ui = useUiStore();
    const w = track(
      mount(AppTopBar, {
        global: { plugins: [router] }
      })
    );

    expect(ui.searchModalOpen).toBe(false);
    await w.findAll('button[aria-label="打开快速搜索"]')[0].trigger('click');
    expect(ui.searchModalOpen).toBe(true);

    ui.searchModalOpen = false;
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }));
    expect(ui.searchModalOpen).toBe(true);
  });

  it('主题菜单切换 light / amoled 同步 store 与 html class', async () => {
    const router = makeRouter();
    await router.push('/');
    await router.isReady();

    const themeStore = useThemeStore();
    themeStore.hydrate();
    expect(document.documentElement.classList.contains('dark')).toBe(true);

    const w = track(
      mount(AppTopBar, {
        global: { plugins: [router] }
      })
    );

    await w.find('button[aria-label="选择主题"]').trigger('click');
    let items = w.findAll('button[role="menuitemradio"]');
    expect(items).toHaveLength(3);

    await items.find((b) => b.text().includes('明亮'))!.trigger('click');
    expect(themeStore.theme).toBe('light');
    expect(document.documentElement.classList.contains('light')).toBe(true);
    expect(document.documentElement.classList.contains('dark')).toBe(false);

    await w.find('button[aria-label="选择主题"]').trigger('click');
    items = w.findAll('button[role="menuitemradio"]');
    await items.find((b) => b.text().includes('纯黑'))!.trigger('click');
    expect(themeStore.theme).toBe('amoled');
    expect(document.documentElement.classList.contains('amoled')).toBe(true);
    expect(document.documentElement.classList.contains('light')).toBe(false);
  });
});

describe('MangaCard 漫画卡片', () => {
  it('status 为空时不渲染状态徽章，连载/完结时渲染对应文案', () => {
    const withoutStatus = track(
      mount(MangaCard, {
        props: { comic: makeComic({ status: undefined }), mode: 'card' },
        global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } }
      })
    );
    expect(withoutStatus.text()).not.toContain('连载');
    expect(withoutStatus.text()).not.toContain('完结');

    const ongoing = track(
      mount(MangaCard, {
        props: { comic: makeComic({ status: 'ongoing' }), mode: 'card' },
        global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } }
      })
    );
    expect(ongoing.text()).toContain('连载');

    const finished = track(
      mount(MangaCard, {
        props: { comic: makeComic({ status: 1 }), mode: 'card' },
        global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } }
      })
    );
    expect(finished.text()).toContain('完结');
  });

  it('card / list / grid 三种模式都渲染标题与作品链接', () => {
    const router = makeRouter();
    for (const mode of ['card', 'list', 'grid'] as const) {
      const w = track(
        mount(MangaCard, {
          props: { comic: makeComic(), mode },
          global: { plugins: [router] }
        })
      );
      const link = w.find('a');
      expect(link.attributes('href')).toBe('/comic/test-comic');
      expect(w.find('h3').text()).toBe('测试漫画');
    }
  });

  it('鼠标悬停 380ms 触发预取，提前移出取消预取', async () => {
    vi.useFakeTimers();
    const router = makeRouter();
    const w = track(
      mount(MangaCard, {
        props: { comic: makeComic(), mode: 'card' },
        global: { plugins: [router] }
      })
    );

    await w.find('a').trigger('mouseenter');
    vi.advanceTimersByTime(300);
    expect(mockedPrefetch).not.toHaveBeenCalled();

    await w.find('a').trigger('mouseleave');
    vi.advanceTimersByTime(500);
    expect(mockedPrefetch).not.toHaveBeenCalled();

    await w.find('a').trigger('mouseenter');
    vi.advanceTimersByTime(380);
    expect(mockedPrefetch).toHaveBeenCalledTimes(1);
    expect(mockedPrefetch).toHaveBeenCalledWith('test-comic');
  });
});

describe('UiModal 可访问性与焦点管理', () => {
  it('Escape 触发 close、Tab 焦点循环、关闭后归还焦点并解锁滚动', async () => {
    const Host = defineComponent({
      components: { UiModal },
      data: () => ({ open: false }),
      template: `
        <div>
          <button id="host-trigger" @click="open = true">打开弹窗</button>
          <UiModal :open="open" aria-label="测试对话框" @close="open = false">
            <p>弹窗正文</p>
            <button id="inner-action">内部操作</button>
          </UiModal>
        </div>
      `
    });

    const w = track(mount(Host, { attachTo: document.body }));
    const trigger = w.find<HTMLButtonElement>('#host-trigger').element;
    trigger.focus();
    await w.find('#host-trigger').trigger('click');
    await nextTick();
    await nextTick();

    expect(document.querySelector('[role="dialog"]')).not.toBeNull();
    expect(document.body.style.overflow).toBe('hidden');
    expect(document.activeElement).toBe(document.querySelector('button[aria-label="关闭"]'));

    const innerBtn = document.querySelector<HTMLButtonElement>('#inner-action')!;
    const closeBtn = document.querySelector<HTMLButtonElement>('button[aria-label="关闭"]')!;

    innerBtn.focus();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));
    expect(document.activeElement).toBe(closeBtn);

    window.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true })
    );
    expect(document.activeElement).toBe(innerBtn);

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    await nextTick();
    expect(w.vm.open).toBe(false);
    expect(document.activeElement).toBe(trigger);
    expect(document.body.style.overflow).toBe('');
  });

  it('点击遮罩或关闭按钮向父组件发出 close', async () => {
    const w = track(
      mount(UiModal, {
        props: { open: true },
        attachTo: document.body,
        slots: { default: '<p>内容</p>' }
      })
    );
    await nextTick();

    const closeBtn = document.querySelector<HTMLButtonElement>('button[aria-label="关闭"]')!;
    closeBtn.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await nextTick();
    expect(w.emitted('close')).toHaveLength(1);

    const overlay = document.querySelector<HTMLElement>('[role="dialog"]')!;
    overlay.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await nextTick();
    expect(w.emitted('close')).toHaveLength(2);
  });
});

describe('SegmentedControl 与 MangaCardGrid', () => {
  it('SegmentedControl 通过 aria-pressed 标记选中项并发出 update:modelValue', async () => {
    const w = track(
      mount(SegmentedControl, {
        props: {
          modelValue: 'day',
          options: [
            { label: '日榜', value: 'day' },
            { label: '周榜', value: 'week', count: 20 }
          ]
        }
      })
    );

    const buttons = w.findAll('button');
    expect(buttons[0].attributes('aria-pressed')).toBe('true');
    expect(buttons[1].attributes('aria-pressed')).toBe('false');
    expect(buttons[1].text()).toContain('20');

    await buttons[1].trigger('click');
    expect(w.emitted('update:modelValue')).toEqual([['week']]);
  });

  it('MangaCardGrid 在 loading 时按模式渲染对应数量骨架，非 loading 渲染卡片与排名', () => {
    const router = makeRouter();
    for (const mode of ['card', 'list', 'grid'] as const) {
      const w = track(
        mount(MangaCardGrid, {
          props: { loading: true, skeletonCount: 5, mode },
          global: { plugins: [router] }
        })
      );
      const grid = w.find('div');
      expect(grid.element.children).toHaveLength(5);
      expect(w.findAll('a')).toHaveLength(0);
    }

    const loaded = track(
      mount(MangaCardGrid, {
        props: {
          items: [makeComic({ path_word: 'a' }), makeComic({ path_word: 'b' }), makeComic({ path_word: 'c' })],
          mode: 'card',
          ranked: true,
          rankOffset: 2
        },
        global: { plugins: [router] }
      })
    );
    expect(loaded.findAll('a')).toHaveLength(3);
    expect(loaded.text()).toContain('03');
    expect(loaded.text()).toContain('05');
  });
});

describe('阅读器新组件契约', () => {
  it('ReaderEndBoard 下一话/重读事件与点击冒泡隔离', async () => {
    const router = makeRouter();
    const outerClick = vi.fn();
    const nextChapter: ChapterItem = { id: 'ch-2', name: '第 2 话', type: 1 };

    const Host = defineComponent({
      components: { ReaderEndBoard },
      data: () => ({ nextChapter }),
      template: `
        <div class="vertical-canvas" @click="onOuter">
          <ReaderEndBoard
            path-word="demo"
            comic-name="测试漫画"
            chapter-name="第 1 话"
            :next-chapter="nextChapter"
            :roasts-total="3"
            @select-chapter="$emit('selectChapter', $event)"
            @reread="$emit('reread')"
          />
        </div>
      `,
      emits: ['selectChapter', 'reread'],
      methods: {
        onOuter() {
          outerClick();
        }
      }
    });

    const w = track(mount(Host, { global: { plugins: [router] } }));

    await w.find('button.group').trigger('click');
    expect(w.emitted('selectChapter')).toEqual([['ch-2']]);

    const rereadBtn = w.findAll('button').find((b) => b.text().includes('重新阅读'))!;
    await rereadBtn.trigger('click');
    expect(w.emitted('reread')).toHaveLength(1);
    expect(outerClick).not.toHaveBeenCalled();

    await w.find('.vertical-canvas').trigger('click');
    expect(outerClick).toHaveBeenCalledTimes(1);

    const finishedW = track(
      mount(ReaderEndBoard, {
        props: { pathWord: 'demo', chapterName: '最终话', nextChapter: null },
        global: { plugins: [router] }
      })
    );
    expect(finishedW.text()).toContain('已经是最新一话了');
  });

  it('ReaderChaptersDrawer 本地关键词过滤叠加倒序并保留 aria-hidden', async () => {
    const chapters: ChapterItem[] = [
      { id: 'c1', name: '第 1 话 启程', type: 1 },
      { id: 'c2', name: '第 2 话 相遇', type: 1 },
      { id: 'c3', name: '特别篇 番外', type: 1 }
    ];
    const w = track(
      mount(ReaderChaptersDrawer, {
        props: { open: true, chapters, activeUuid: 'c2' }
      })
    );

    expect(w.find('aside.chapter-drawer').attributes('aria-hidden')).toBe('false');
    expect(w.findAll('button.cv-row')).toHaveLength(3);

    await w.find('input[aria-label="筛选章节"]').setValue('相遇');
    const filtered = w.findAll('button.cv-row');
    expect(filtered).toHaveLength(1);
    expect(filtered[0].text()).toContain('相遇');

    await w.find('input[aria-label="筛选章节"]').setValue('');
    await w.find('button[aria-label="切换为倒序"]').trigger('click');
    const reversedRows = w.findAll('button.cv-row');
    expect(reversedRows[0].text()).toContain('番外');

    await w.setProps({ open: false });
    expect(w.find('aside.chapter-drawer').attributes('aria-hidden')).toBe('true');
  });

  it('ReaderSettingsDrawer 使用标准 role=switch 开关直接驱动 reader store', async () => {
    const reader = useReaderStore();
    const before = reader.pageTurnAnimation;
    const w = track(
      mount(ReaderSettingsDrawer, {
        props: { open: true, zoom: 1 }
      })
    );

    const switches = w.findAll('button[role="switch"]');
    expect(switches.length).toBeGreaterThanOrEqual(4);

    const animSwitch = switches.find((s) => s.text().includes('翻页动画'))!;
    expect(animSwitch.attributes('aria-checked')).toBe(String(before));

    await animSwitch.trigger('click');
    expect(reader.pageTurnAnimation).toBe(!before);
    expect(animSwitch.attributes('aria-checked')).toBe(String(!before));
  });
});
