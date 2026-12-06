import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import { fetchMemberInfo } from '@/services/api';
import type { UserProfile } from '@/services/types';
import { loadJson, saveJson } from './persist';

const STORAGE_KEY = 'copymanga_vue_auth';

interface StoredAuth {
  token: string;
  user: UserProfile | null;
}

export const useAuthStore = defineStore('auth', () => {
  const initial = loadJson<StoredAuth>(STORAGE_KEY, { token: '', user: null });
  const token = ref<string>(initial.token);
  const user = ref<UserProfile | null>(initial.user);
  const isLoading = ref(false);

  const isAuthenticated = computed(() => Boolean(token.value));

  function persist() {
    saveJson<StoredAuth>(STORAGE_KEY, { token: token.value, user: user.value });
  }

  async function fetchUser(): Promise<void> {
    if (!token.value) return;
    isLoading.value = true;
    try {
      const profile = await fetchMemberInfo(token.value);
      user.value = profile;
      persist();
    } catch {
      // Keep stored token; caller handles display if needed
    } finally {
      isLoading.value = false;
    }
  }

  function setToken(nextToken: string): void {
    token.value = nextToken;
    if (!nextToken) {
      user.value = null;
      persist();
      return;
    }
    persist();
    void fetchUser();
  }

  function setUser(nextUser: UserProfile | null): void {
    user.value = nextUser;
    persist();
  }

  function logout(): void {
    token.value = '';
    user.value = null;
    persist();
  }

  function hydrate(): void {
    if (token.value) {
      void fetchUser();
    }
  }

  return {
    token,
    user,
    isAuthenticated,
    isLoading,
    fetchUser,
    setToken,
    setUser,
    logout,
    hydrate
  };
});
