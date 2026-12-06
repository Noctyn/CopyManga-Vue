import { ref } from 'vue';

export type ToastTone = 'info' | 'success' | 'error';

export interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

const toasts = ref<ToastItem[]>([]);
let nextId = 1;

function push(message: string, tone: ToastTone = 'info', duration = 2600): void {
  const id = nextId++;
  toasts.value = [...toasts.value, { id, message, tone }];
  if (typeof window !== 'undefined') {
    window.setTimeout(() => {
      dismiss(id);
    }, duration);
  }
}

function dismiss(id: number): void {
  toasts.value = toasts.value.filter((t) => t.id !== id);
}

export const toast = {
  info: (msg: string) => push(msg, 'info'),
  success: (msg: string) => push(msg, 'success'),
  error: (msg: string) => push(msg, 'error', 3600)
};

export function useToast() {
  return {
    toasts,
    dismiss,
    toast
  };
}
