<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue';
import { ArrowUp } from 'lucide-vue-next';

const visible = ref(false);

function onScroll() {
  visible.value = window.scrollY > 420;
}

function scrollTop() {
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

onMounted(() => {
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });
});

onUnmounted(() => {
  window.removeEventListener('scroll', onScroll);
});
</script>

<template>
  <Transition
    enter-active-class="transition duration-200 ease-out"
    enter-from-class="translate-y-2 opacity-0"
    enter-to-class="translate-y-0 opacity-100"
    leave-active-class="transition duration-150 ease-in"
    leave-from-class="opacity-100"
    leave-to-class="translate-y-2 opacity-0"
  >
    <button
      v-if="visible"
      type="button"
      aria-label="回到顶部"
      class="fixed bottom-20 right-4 z-40 flex h-10 w-10 items-center justify-center rounded-xl border border-line-strong bg-surface/95 text-ink-2 shadow-panel backdrop-blur-md transition hover:border-accent/60 hover:text-accent md:bottom-6 md:right-6"
      @click="scrollTop"
    >
      <ArrowUp class="h-4 w-4" />
    </button>
  </Transition>
</template>
