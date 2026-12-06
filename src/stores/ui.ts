import { defineStore } from 'pinia';
import { ref } from 'vue';
import { loadJson, saveJson } from './persist';

const STORAGE_KEY = 'copymanga_vue_ui';

export type ViewMode = 'grid' | 'card' | 'list';
export type ChapterViewMode = 'list' | 'grid';

interface StoredUiPreferences {
  sidebarCollapsed: boolean;
  viewMode: ViewMode;
  chapterViewMode: ChapterViewMode;
  openInNewTab: boolean;
  recentSearches: string[];
}

const DEFAULTS: StoredUiPreferences = {
  sidebarCollapsed: false,
  viewMode: 'card',
  chapterViewMode: 'list',
  openInNewTab: false,
  recentSearches: []
};

export const useUiStore = defineStore('ui', () => {
  const initial = { ...DEFAULTS, ...loadJson<Partial<StoredUiPreferences>>(STORAGE_KEY, {}) };

  const sidebarCollapsed = ref<boolean>(initial.sidebarCollapsed);
  const viewMode = ref<ViewMode>(initial.viewMode);
  const chapterViewMode = ref<ChapterViewMode>(initial.chapterViewMode);
  const openInNewTab = ref<boolean>(initial.openInNewTab);
  const recentSearches = ref<string[]>(
    Array.isArray(initial.recentSearches) ? initial.recentSearches.slice(0, 10) : []
  );

  // Ephemeral modal / drawer state
  const searchModalOpen = ref(false);
  const loginModalOpen = ref(false);
  const mobileDrawerOpen = ref(false);

  function persist() {
    saveJson<StoredUiPreferences>(STORAGE_KEY, {
      sidebarCollapsed: sidebarCollapsed.value,
      viewMode: viewMode.value,
      chapterViewMode: chapterViewMode.value,
      openInNewTab: openInNewTab.value,
      recentSearches: recentSearches.value
    });
  }

  function toggleSidebar() {
    sidebarCollapsed.value = !sidebarCollapsed.value;
    persist();
  }

  function setViewMode(mode: ViewMode) {
    viewMode.value = mode;
    persist();
  }

  function setChapterViewMode(mode: ChapterViewMode) {
    chapterViewMode.value = mode;
    persist();
  }

  function setOpenInNewTab(enabled: boolean) {
    openInNewTab.value = enabled;
    persist();
  }

  function pushRecentSearch(term: string) {
    const clean = term.trim();
    if (!clean) return;
    recentSearches.value = [
      clean,
      ...recentSearches.value.filter((item) => item !== clean)
    ].slice(0, 10);
    persist();
  }

  function clearRecentSearches() {
    recentSearches.value = [];
    persist();
  }

  return {
    sidebarCollapsed,
    viewMode,
    chapterViewMode,
    openInNewTab,
    recentSearches,
    searchModalOpen,
    loginModalOpen,
    mobileDrawerOpen,
    toggleSidebar,
    setViewMode,
    setChapterViewMode,
    setOpenInNewTab,
    pushRecentSearch,
    clearRecentSearches
  };
});
