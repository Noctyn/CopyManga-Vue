<script setup lang="ts">
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-vue-next';
import { useToast } from '@/composables/useToast';
import { cn } from '@/lib/utils';

const { toasts, dismiss } = useToast();
</script>

<template>
  <Teleport to="body">
    <div
      class="pointer-events-none fixed bottom-20 right-4 z-[120] flex w-full max-w-xs flex-col gap-2 md:bottom-5"
      aria-live="polite"
    >
      <TransitionGroup
        enter-active-class="transition duration-200 ease-out"
        enter-from-class="translate-y-2 opacity-0"
        enter-to-class="translate-y-0 opacity-100"
        leave-active-class="transition duration-150 ease-in"
        leave-from-class="opacity-100"
        leave-to-class="opacity-0"
      >
        <div
          v-for="item in toasts"
          :key="item.id"
          :class="
            cn(
              'pointer-events-auto flex items-center gap-2.5 rounded-xl border bg-surface px-3.5 py-2.5 text-caption shadow-panel',
              item.tone === 'success' && 'border-complete/35 text-complete',
              item.tone === 'error' && 'border-danger/35 text-danger',
              item.tone === 'info' && 'border-line-strong text-ink'
            )
          "
        >
          <CheckCircle2 v-if="item.tone === 'success'" class="h-4 w-4 shrink-0" />
          <AlertCircle v-else-if="item.tone === 'error'" class="h-4 w-4 shrink-0" />
          <Info v-else class="h-4 w-4 shrink-0 text-accent" />
          <span class="flex-1 text-ink">{{ item.message }}</span>
          <button
            type="button"
            aria-label="关闭通知"
            class="rounded p-0.5 text-ink-3 transition hover:text-ink"
            @click="dismiss(item.id)"
          >
            <X class="h-3.5 w-3.5" />
          </button>
        </div>
      </TransitionGroup>
    </div>
  </Teleport>
</template>
