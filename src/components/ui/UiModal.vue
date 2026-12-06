<script setup lang="ts">
import { onUnmounted, watch } from 'vue';
import { X } from 'lucide-vue-next';
import { cn } from '@/lib/utils';

const props = withDefaults(
  defineProps<{
    open: boolean;
    hideClose?: boolean;
    panelClass?: string;
    ariaLabel?: string;
  }>(),
  {
    hideClose: false,
    panelClass: 'max-w-md',
    ariaLabel: '对话框'
  }
);

const emit = defineEmits<{
  close: [];
}>();

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape' && props.open) {
    emit('close');
  }
}

watch(
  () => props.open,
  (isOpen) => {
    if (typeof document === 'undefined') return;
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', onKey);
    } else {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    }
  },
  { immediate: true }
);

onUnmounted(() => {
  if (typeof document !== 'undefined') {
    document.body.style.overflow = '';
    window.removeEventListener('keydown', onKey);
  }
});
</script>

<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="opacity-0"
      enter-to-class="opacity-100"
      leave-active-class="transition duration-150 ease-in"
      leave-from-class="opacity-100"
      leave-to-class="opacity-0"
    >
      <div
        v-if="open"
        class="fixed inset-0 z-[100] flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
        role="dialog"
        aria-modal="true"
        :aria-label="ariaLabel"
        @click.self="emit('close')"
      >
        <div
          :class="
            cn(
              'relative w-full overflow-hidden rounded-2xl border border-line-strong bg-surface shadow-panel',
              panelClass
            )
          "
        >
          <button
            v-if="!hideClose"
            type="button"
            aria-label="关闭"
            class="absolute right-3 top-3 z-10 rounded-lg p-1.5 text-ink-3 transition hover:bg-elevated hover:text-ink"
            @click="emit('close')"
          >
            <X class="h-4 w-4" />
          </button>
          <slot />
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
