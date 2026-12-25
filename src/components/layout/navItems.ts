import type { Component } from 'vue';
import {
  Home,
  Compass,
  Trophy,
  Tags,
  Layers,
  BookMarked,
  Sparkles,
  Zap,
  History,
  User
} from 'lucide-vue-next';

export interface NavItem {
  label: string;
  path: string;
  icon: Component;
}

export interface NavGroup {
  title: string;
  items: NavItem[];
}

export function isNavActive(path: string, currentPath: string): boolean {
  if (path === '/') return currentPath === '/';
  if (path === '/person') {
    return currentPath === '/person' || currentPath === '/web/person/home';
  }
  if (path === '/history') {
    return currentPath.startsWith('/history') || currentPath === '/web/person/liulan';
  }
  return currentPath === path || currentPath.startsWith(`${path}/`);
}

export const primaryNavItems: NavItem[] = [
  { label: '首页', path: '/', icon: Home },
  { label: '发现', path: '/comics', icon: Compass },
  { label: '排行', path: '/rank', icon: Trophy },
  { label: '题材', path: '/filter', icon: Tags },
  { label: '专题', path: '/topic', icon: Layers },
  { label: '书架', path: '/bookshelf', icon: BookMarked }
];

export const mobileBottomTabs: NavItem[] = [
  { label: '首页', path: '/', icon: Home },
  { label: '发现', path: '/comics', icon: Compass },
  { label: '排行', path: '/rank', icon: Trophy },
  { label: '书架', path: '/bookshelf', icon: BookMarked },
  { label: '我的', path: '/person', icon: User }
];

export const drawerNavGroups: NavGroup[] = [
  {
    title: '探索发现',
    items: [
      { label: '首页精选', path: '/', icon: Home },
      { label: '漫画发现', path: '/comics', icon: Compass },
      { label: '排行榜单', path: '/rank', icon: Trophy },
      { label: '题材分类', path: '/filter', icon: Tags },
      { label: '编辑专题', path: '/topic', icon: Layers }
    ]
  },
  {
    title: '书单精选',
    items: [
      { label: '编辑推荐', path: '/recommend', icon: Sparkles },
      { label: '全新上架', path: '/newest', icon: Zap }
    ]
  },
  {
    title: '个人书库',
    items: [
      { label: '我的书架', path: '/bookshelf', icon: BookMarked },
      { label: '阅读历史', path: '/history', icon: History },
      { label: '个人中心', path: '/person', icon: User }
    ]
  }
];
