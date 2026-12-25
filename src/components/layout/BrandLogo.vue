<script setup lang="ts">
import { cn } from '@/lib/utils';

withDefaults(
  defineProps<{
    size?: 'sm' | 'md';
    showText?: boolean;
    lightText?: boolean;
  }>(),
  {
    size: 'md',
    showText: true,
    lightText: false
  }
);
</script>

<template>
  <span class="inline-flex items-center gap-2 select-none">
    <svg
      viewBox="0 0 64 64"
      aria-hidden="true"
      :class="cn('shrink-0 drop-shadow-sm', size === 'sm' ? 'h-7 w-7' : 'h-8 w-8')"
    >
      <defs>
        <linearGradient id="cm-brand-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#6D28D9" />
          <stop offset="1" stop-color="#A78BFA" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="18" fill="url(#cm-brand-g)" />
      <path
        d="M16 22.5c0-2.5 2-4.5 4.5-4.5H28c2.2 0 4 1.4 4 3.2V48c0-1.8-1.8-3.2-4-3.2h-7.5c-2.5 0-4.5-2-4.5-4.5V22.5Z"
        fill="#fff"
      />
      <path
        d="M36 21.2c0-1.8 1.8-3.2 4-3.2h7.5c2.5 0 4.5 2 4.5 4.5v17.8c0 2.5-2 4.5-4.5 4.5H40c-2.2 0-4 1.4-4 3.2V21.2Z"
        fill="#fff"
        opacity=".72"
      />
      <rect x="43" y="11" width="11" height="11" rx="3.5" fill="#C9F73A" />
    </svg>
    <template v-if="showText">
      <span
        :class="
          cn(
            'font-extrabold tracking-tight',
            size === 'sm' ? 'text-sm' : 'text-base sm:text-[17px]',
            lightText ? 'text-white' : 'text-ink'
          )
        "
      >
        CopyManga
      </span>
      <span
        class="hidden rounded-md bg-accent-soft px-1.5 py-0.5 text-[10px] font-bold leading-none tracking-wider text-accent sm:inline-block"
      >
        VUE
      </span>
    </template>
  </span>
</template>
