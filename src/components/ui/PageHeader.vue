<script setup lang="ts">
import { ArrowLeft } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import { cn } from '@/lib/utils';

const props = withDefaults(
  defineProps<{
    title: string;
    eyebrow?: string;
    description?: string;
    count?: number | string;
    back?: boolean;
    fallbackTo?: string;
    className?: string;
  }>(),
  {
    eyebrow: '',
    description: '',
    count: undefined,
    back: false,
    fallbackTo: '/comics',
    className: ''
  }
);

const router = useRouter();

function goBack() {
  if (typeof window !== 'undefined' && window.history.length > 1) {
    router.back();
  } else {
    void router.push(props.fallbackTo);
  }
}
</script>

<template>
  <div :class="cn('flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between', className)">
    <div class="min-w-0">
      <div class="flex items-center gap-3">
        <button
          v-if="back"
          type="button"
          aria-label="返回"
          class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface/70 text-ink-2 transition hover:border-accent/40 hover:text-accent"
          @click="goBack"
        >
          <ArrowLeft class="h-4 w-4" />
        </button>
        <div
          v-if="$slots.icon"
          class="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-accent/20 to-signal/20 text-accent ring-1 ring-accent/25"
        >
          <slot name="icon" />
        </div>
        <div class="min-w-0">
          <p
            v-if="eyebrow"
            class="mb-1 text-[11px] font-semibold tracking-[0.16em] text-accent uppercase"
          >
            {{ eyebrow }}
          </p>
          <div class="flex flex-wrap items-center gap-2.5">
            <h1 class="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">{{ title }}</h1>
            <span
              v-if="count !== undefined"
              class="rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-semibold tabular-nums text-accent"
            >
              {{ count }}
            </span>
          </div>
          <p v-if="description" class="mt-1.5 text-sm text-ink-3">{{ description }}</p>
        </div>
      </div>
    </div>
    <div v-if="$slots.actions" class="flex shrink-0 flex-wrap items-center gap-2.5">
      <slot name="actions" />
    </div>
  </div>
</template>
