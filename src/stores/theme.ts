import { defineStore } from 'pinia';
import { ref } from 'vue';
import { loadJson, saveJson } from './persist';

const STORAGE_KEY = 'copymanga_vue_theme';

export type Theme = 'dark' | 'light' | 'amoled';

const THEME_COLOR_MAP: Record<Theme, string> = {
  dark: '#191A1C',
  light: '#F4F5F7',
  amoled: '#0B0C0E'
};

export function applyThemeToDOM(theme: Theme): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.remove('dark', 'light', 'amoled');
  root.classList.add(theme);
  root.setAttribute('data-theme', theme);
  root.style.colorScheme = theme === 'light' ? 'light' : 'dark';

  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', THEME_COLOR_MAP[theme]);
}

export const useThemeStore = defineStore('theme', () => {
  const initial = loadJson<{ theme?: Theme }>(STORAGE_KEY, {});
  const validInitial: Theme =
    initial.theme === 'light' || initial.theme === 'amoled' || initial.theme === 'dark'
      ? initial.theme
      : 'dark';

  const theme = ref<Theme>(validInitial);

  function setTheme(next: Theme): void {
    theme.value = next;
    applyThemeToDOM(next);
    saveJson(STORAGE_KEY, { theme: next });
  }

  function cycleTheme(): void {
    const order: Theme[] = ['dark', 'light', 'amoled'];
    const next = order[(order.indexOf(theme.value) + 1) % order.length];
    setTheme(next);
  }

  function hydrate(): void {
    applyThemeToDOM(theme.value);
  }

  return {
    theme,
    setTheme,
    cycleTheme,
    hydrate
  };
});
