<script setup lang="ts">
import { useConfirm } from '@/composables/useConfirm';
import UiModal from './UiModal.vue';
import UiButton from './UiButton.vue';

const { pending, answer } = useConfirm();
</script>

<template>
  <UiModal
    :open="Boolean(pending)"
    hide-close
    panel-class="max-w-sm p-5"
    :aria-label="pending?.title || '确认操作'"
    @close="answer(false)"
  >
    <template v-if="pending">
      <h2 class="text-lead font-semibold text-ink">{{ pending.title }}</h2>
      <p class="mt-2 text-small leading-relaxed text-ink-2">{{ pending.message }}</p>
      <div class="mt-5 flex justify-end gap-2">
        <UiButton variant="secondary" size="sm" @click="answer(false)">
          {{ pending.cancelText || '取消' }}
        </UiButton>
        <UiButton
          :variant="pending.danger ? 'danger' : 'primary'"
          size="sm"
          @click="answer(true)"
        >
          {{ pending.confirmText || '确认' }}
        </UiButton>
      </div>
    </template>
  </UiModal>
</template>
