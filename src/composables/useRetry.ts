import { ref } from 'vue';

export function useRetry() {
  const retryKey = ref(0);
  function retry(): void {
    retryKey.value += 1;
  }
  return { retryKey, retry };
}
