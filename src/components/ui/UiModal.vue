<script setup lang="ts">
import { nextTick, onUnmounted, ref, watch } from 'vue';
import { X } from 'lucide-vue-next';
import { cn } from '@/lib/utils';

const props = withDefaults(
  defineProps<{
    open: boolean;
    hideClose?: boolean;
    panelClass?: string;
    ariaLabel?: string;
    placement?: 'center' | 'top';
  }>(),
  {
    hideClose: false,
    panelClass: 'max-w-md',
    ariaLabel: '对话框',
    placement: 'center'
  }
);

const emit = defineEmits<{
  close: [];
}>();

const panelRef = ref<HTMLElement | null>(null);
const modalId = Symbol('modal');

const openStack: symbol[] = [];
let lockCount = 0;
let savedOverflow = '';
let previousFocus: HTMLElement | null = null;

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

function isTopModal() {
  return openStack[openStack.length - 1] === modalId;
}

function focusInitial() {
  const el = panelRef.value;
  if (!el) return;
  const items = Array.from(el.querySelectorAll<HTMLElement>(FOCUSABLE));
  (items[0] || el).focus();
}

function onKey(e: KeyboardEvent) {
  if (!props.open || !isTopModal()) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    e.stopPropagation();
    emit('close');
    return;
  }
  if (e.key !== 'Tab') return;

  const el = panelRef.value;
  if (!el) return;
  const items = Array.from(el.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (node) => node.tabIndex !== -1 && !node.hasAttribute('disabled')
  );
  if (items.length === 0) {
    e.preventDefault();
    el.focus();
    return;
  }

  const first = items[0];
  const last = items[items.length - 1];
  const active = document.activeElement as HTMLElement | null;

  if (e.shiftKey && (active === first || !el.contains(active))) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && (active === last || !el.contains(active))) {
    e.preventDefault();
    first.focus();
  }
}

function activateModal() {
  if (openStack.includes(modalId)) return;
  openStack.push(modalId);
  lockCount += 1;
  if (lockCount === 1) {
    savedOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  }
  previousFocus = document.activeElement as HTMLElement | null;
  window.addEventListener('keydown', onKey, true);
  void nextTick(focusInitial);
}

function deactivateModal() {
  const idx = openStack.indexOf(modalId);
  if (idx === -1) return;
  openStack.splice(idx, 1);
  window.removeEventListener('keydown', onKey, true);
  lockCount = Math.max(0, lockCount - 1);
  if (lockCount === 0) {
    document.body.style.overflow = savedOverflow;
  }
  if (previousFocus && previousFocus.isConnected) {
    previousFocus.focus();
  }
  previousFocus = null;
}

watch(
  () => props.open,
  (isOpen) => {
    if (typeof document === 'undefined') return;
    if (isOpen) activateModal();
    else deactivateModal();
  },
  { immediate: true }
);

onUnmounted(() => {
  if (typeof document !== 'undefined') deactivateModal();
});
</script>

<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition-opacity duration-200 ease-out"
      enter-from-class="opacity-0"
      enter-to-class="opacity-100"
      leave-active-class="transition-opacity duration-150 ease-in"
      leave-from-class="opacity-100"
      leave-to-class="opacity-0"
    >
      <div
        v-if="open"
        :class="
          cn(
            'fixed inset-0 z-[100] flex justify-center bg-black/65 p-4 backdrop-blur-sm',
            placement === 'top' ? 'items-start pt-[8vh]' : 'items-center'
          )
        "
        role="dialog"
        aria-modal="true"
        :aria-label="ariaLabel"
        @click.self="emit('close')"
      >
        <Transition
          enter-active-class="transition duration-200 ease-[cubic-bezier(0.16,1,0.3,1)]"
          enter-from-class="translate-y-3 scale-[0.96] opacity-0"
          enter-to-class="translate-y-0 scale-100 opacity-100"
          leave-active-class="transition duration-150 ease-in"
          leave-from-class="translate-y-0 scale-100 opacity-100"
          leave-to-class="translate-y-2 scale-[0.98] opacity-0"
        >
          <div
            v-if="open"
            ref="panelRef"
            tabindex="-1"
            :class="
              cn(
                'relative max-h-[86vh] w-full overflow-y-auto rounded-[24px] border border-line-strong bg-surface/95 text-ink shadow-panel backdrop-blur-xl focus:outline-none',
                panelClass
              )
            "
          >
            <button
              v-if="!hideClose"
              type="button"
              aria-label="关闭"
              class="absolute right-3.5 top-3.5 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-elevated/80 text-ink-2 transition hover:bg-hover hover:text-ink"
              @click="emit('close')"
            >
              <X class="h-4 w-4" />
            </button>
            <slot />
          </div>
        </Transition>
      </div>
    </Transition>
  </Teleport>
</template>
