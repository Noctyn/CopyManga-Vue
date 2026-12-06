import { toValue, watchEffect, type MaybeRefOrGetter } from 'vue';

const BASE_TITLE = 'CopyManga · 拷贝漫画';

export function usePageTitle(title: MaybeRefOrGetter<string>): void {
  watchEffect(() => {
    if (typeof document === 'undefined') return;
    const resolved = toValue(title).trim();
    document.title = resolved ? `${resolved} - ${BASE_TITLE}` : BASE_TITLE;
  });
}
