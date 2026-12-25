<script setup lang="ts">
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-vue-next';
import { useToast } from '@/composables/useToast';

const { toasts, dismiss } = useToast();
</script>

<template>
  <Teleport to="body">
    <div
      class="pointer-events-none fixed bottom-[calc(5.75rem+env(safe-area-inset-bottom))] left-1/2 z-[120] flex w-full max-w-md -translate-x-1/2 flex-col items-center gap-2 px-4 lg:bottom-6"
      aria-live="polite"
    >
      <TransitionGroup
        enter-active-class="transition duration-200 ease-out"
        enter-from-class="translate-y-3 scale-95 opacity-0"
        enter-to-class="translate-y-0 scale-100 opacity-100"
        leave-active-class="absolute transition duration-150 ease-in"
        leave-from-class="opacity-100"
        leave-to-class="translate-y-1 opacity-0"
      >
        <div
          v-for="item in toasts"
          :key="item.id"
          class="glass-bar pointer-events-auto flex max-w-full items-center gap-2.5 rounded-full py-2 pl-3.5 pr-2.5 text-small"
        >
          <CheckCircle2 v-if="item.tone === 'success'" class="h-4 w-4 shrink-0 text-complete" />
          <AlertCircle v-else-if="item.tone === 'error'" class="h-4 w-4 shrink-0 text-danger" />
          <Info v-else class="h-4 w-4 shrink-0 text-accent" />
          <span class="break-words text-ink">{{ item.message }}</span>
          <button
            type="button"
            aria-label="关闭通知"
            class="ml-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-ink-3 transition hover:bg-elevated hover:text-ink"
            @click="dismiss(item.id)"
          >
            <X class="h-3.5 w-3.5" />
          </button>
        </div>
      </TransitionGroup>
    </div>
  </Teleport>
</template>
