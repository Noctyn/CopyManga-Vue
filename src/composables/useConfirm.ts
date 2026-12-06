import { ref } from 'vue';

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  danger?: boolean;
}

interface PendingConfirm extends ConfirmOptions {
  resolve: (value: boolean) => void;
}

const pending = ref<PendingConfirm | null>(null);

export function confirmDialog(options: ConfirmOptions): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    if (pending.value) {
      pending.value.resolve(false);
    }
    pending.value = { ...options, resolve };
  });
}

export function useConfirm() {
  function answer(result: boolean): void {
    if (!pending.value) return;
    const current = pending.value;
    pending.value = null;
    current.resolve(result);
  }

  return {
    pending,
    answer,
    confirmDialog
  };
}
