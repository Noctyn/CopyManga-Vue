import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import { loadJson, saveJson } from './persist';

const STORAGE_KEY = 'copymanga_vue_history';

export interface HistoryEntry {
  path_word: string;
  comicName: string;
  cover: string;
  chapterId: string;
  chapterName: string;
  pageIndex: number;
  totalPages: number;
  updatedAt: number;
}

export const useHistoryStore = defineStore('history', () => {
  const history = ref<Record<string, HistoryEntry>>(
    loadJson<Record<string, HistoryEntry>>(STORAGE_KEY, {})
  );

  const recentList = computed(() =>
    Object.values(history.value).sort((a, b) => b.updatedAt - a.updatedAt)
  );

  function persist() {
    saveJson(STORAGE_KEY, history.value);
  }

  function saveProgress(entry: Omit<HistoryEntry, 'updatedAt'>): void {
    history.value = {
      ...history.value,
      [entry.path_word]: {
        ...entry,
        updatedAt: Date.now()
      }
    };
    persist();
  }

  function getProgress(pathWord: string): HistoryEntry | undefined {
    return history.value[pathWord];
  }

  function removeEntry(pathWord: string): void {
    const next = { ...history.value };
    delete next[pathWord];
    history.value = next;
    persist();
  }

  function clearHistory(): void {
    history.value = {};
    persist();
  }

  return {
    history,
    recentList,
    saveProgress,
    getProgress,
    removeEntry,
    clearHistory
  };
});
