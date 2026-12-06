import { createRouter, createWebHistory } from 'vue-router';
import AppShell from '@/components/layout/AppShell.vue';
import { lazyWithRetry } from '@/lib/lazyWithRetry';

const HomeView = lazyWithRetry(() => import('@/views/HomeView.vue'));
const ComicsView = lazyWithRetry(() => import('@/views/ComicsView.vue'));
const RankView = lazyWithRetry(() => import('@/views/RankView.vue'));
const FilterView = lazyWithRetry(() => import('@/views/FilterView.vue'));
const RecommendView = lazyWithRetry(() => import('@/views/RecommendView.vue'));
const NewestView = lazyWithRetry(() => import('@/views/NewestView.vue'));
const TopicView = lazyWithRetry(() => import('@/views/TopicView.vue'));
const TopicDetailView = lazyWithRetry(() => import('@/views/TopicDetailView.vue'));
const SearchView = lazyWithRetry(() => import('@/views/SearchView.vue'));
const ComicDetailView = lazyWithRetry(() => import('@/views/ComicDetailView.vue'));
const ChapterRoastsView = lazyWithRetry(() => import('@/views/ChapterRoastsView.vue'));
const BookshelfView = lazyWithRetry(() => import('@/views/BookshelfView.vue'));
const AuthorView = lazyWithRetry(() => import('@/views/AuthorView.vue'));
const HistoryView = lazyWithRetry(() => import('@/views/HistoryView.vue'));
const PersonView = lazyWithRetry(() => import('@/views/PersonView.vue'));
const ReaderView = lazyWithRetry(() => import('@/views/ReaderView.vue'));

export const router = createRouter({
  history: createWebHistory(),
  scrollBehavior(_to, _from, savedPosition) {
    if (savedPosition) return savedPosition;
    return { top: 0, left: 0 };
  },
  routes: [
    {
      path: '/comic/:path_word/chapter/:uuid',
      name: 'reader',
      component: ReaderView
    },
    {
      path: '/',
      component: AppShell,
      children: [
        { path: '', name: 'home', component: HomeView },
        { path: 'comics', name: 'comics', component: ComicsView },
        { path: 'rank', name: 'rank', component: RankView },
        { path: 'filter', name: 'filter', component: FilterView },
        { path: 'recommend', name: 'recommend', component: RecommendView },
        { path: 'newest', name: 'newest', component: NewestView },
        { path: 'topic', name: 'topic', component: TopicView },
        { path: 'topic/:path_word', name: 'topic-detail', component: TopicDetailView },
        { path: 'search', name: 'search', component: SearchView },
        { path: 'comic/:path_word', name: 'comic-detail', component: ComicDetailView },
        {
          path: 'comic/:path_word/chapter/:uuid/roasts',
          name: 'chapter-roasts',
          component: ChapterRoastsView
        },
        { path: 'bookshelf', name: 'bookshelf', component: BookshelfView },
        { path: 'author/:path_word/comics', name: 'author-comics', component: AuthorView },
        { path: 'author/:path_word', name: 'author', component: AuthorView },
        { path: 'history', name: 'history', component: HistoryView },
        { path: 'web/person/liulan', name: 'history-legacy', component: HistoryView },
        { path: 'person', name: 'person', component: PersonView },
        { path: 'web/person/home', name: 'person-legacy', component: PersonView }
      ]
    },
    {
      path: '/:pathMatch(.*)*',
      redirect: '/'
    }
  ]
});
