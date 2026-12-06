import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory, createRouter } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import BookshelfView from '@/views/BookshelfView.vue';
import UiConfirmHost from '@/components/ui/UiConfirmHost.vue';
import * as api from '@/services/api';

vi.mock('@/services/api', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/services/api')>();
  return {
    ...mod,
    fetchMemberInfo: vi.fn().mockResolvedValue({
      user_id: 'u1',
      username: 'tester',
      nickname: 'Tester',
      avatar: ''
    }),
    fetchAllBookshelf: vi.fn().mockResolvedValue({
      total: 2,
      limit: 100,
      offset: 0,
      list: [
        {
          uuid: 1,
          comic: {
            uuid: 'comic-1',
            name: 'First Manga',
            path_word: 'first',
            cover: '',
            author: [{ name: 'Auth1', path_word: 'a1' }],
            theme: []
          },
          last_browse: null
        },
        {
          uuid: 2,
          comic: {
            uuid: 'comic-2',
            name: 'Second Manga',
            path_word: 'second',
            cover: '',
            author: [{ name: 'Auth2', path_word: 'a2' }],
            theme: []
          },
          last_browse: null
        }
      ]
    }),
    toggleBookshelfCollect: vi.fn()
  };
});

describe('BookshelfView optimistic removal & rollback', () => {
  beforeEach(() => {
    localStorage.clear();
    setActivePinia(createPinia());
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('restores the exact removed card at its original position when toggleBookshelfCollect fails', async () => {
    const auth = useAuthStore();
    auth.token = 'valid-token';

    let rejectCollect!: (err: Error) => void;
    vi.mocked(api.toggleBookshelfCollect).mockImplementation(
      () =>
        new Promise<void>((_res, rej) => {
          rejectCollect = rej;
        })
    );

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/bookshelf', component: BookshelfView },
        { path: '/comic/:path_word', component: { template: '<div />' } },
        { path: '/comics', component: { template: '<div />' } }
      ]
    });
    await router.push('/bookshelf');
    await router.isReady();

    const HostWrapper = mount(UiConfirmHost, { attachTo: document.body });
    const wrapper = mount(BookshelfView, {
      global: { plugins: [router] }
    });
    await flushPromises();

    expect(wrapper.text()).toContain('First Manga');
    expect(wrapper.text()).toContain('Second Manga');

    // Click remove on the first item
    const removeButtons = wrapper.findAll('button[aria-label="从书架移除"]');
    expect(removeButtons).toHaveLength(2);
    await removeButtons[0].trigger('click');
    await flushPromises();

    // Confirm deletion in UiConfirmHost modal
    const confirmBtn = document.body.querySelectorAll('button');
    const removeConfirm = Array.from(confirmBtn).find((b) => b.textContent?.trim() === '移除');
    expect(removeConfirm).toBeTruthy();
    removeConfirm?.click();
    await flushPromises();

    // Optimistic removal: First Manga disappeared immediately
    expect(wrapper.text()).not.toContain('First Manga');
    expect(wrapper.text()).toContain('Second Manga');

    // Reject API call -> First Manga must be restored at index 0
    rejectCollect(new Error('Network error'));
    await flushPromises();

    const titles = wrapper.findAll('a[title]').map((el) => el.text());
    expect(titles).toEqual(['First Manga', 'Second Manga']);

    wrapper.unmount();
    HostWrapper.unmount();
  });
});
