<script setup lang="ts">
import { CircleAlert, Info } from 'lucide-vue-next';
import { useConfirm } from '@/composables/useConfirm';
import UiModal from './UiModal.vue';
import UiButton from './UiButton.vue';

const { pending, answer } = useConfirm();
</script>

<template>
  <UiModal
    :open="Boolean(pending)"
    hide-close
    panel-class="max-w-sm p-6"
    :aria-label="pending?.title || '确认操作'"
    @close="answer(false)"
  >
    <template v-if="pending">
      <div class="flex items-start gap-3.5">
        <div
          :class="[
            'flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl',
            pending.danger ? 'bg-danger/12 text-danger' : 'bg-accent-soft text-accent'
          ]"
        >
          <CircleAlert v-if="pending.danger" class="h-5 w-5" />
          <Info v-else class="h-5 w-5" />
        </div>
        <div class="min-w-0 flex-1 pt-0.5">
          <h2 class="text-base font-bold tracking-tight text-ink">{{ pending.title }}</h2>
          <p class="mt-1.5 text-small leading-relaxed text-ink-2">{{ pending.message }}</p>
        </div>
      </div>
      <div class="mt-6 flex justify-end gap-2.5">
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
