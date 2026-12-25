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
    enter-from-class="translate-y-3 opacity-0"
    enter-to-class="translate-y-0 opacity-100"
    leave-active-class="transition duration-150 ease-in"
    leave-from-class="opacity-100"
    leave-to-class="translate-y-2 opacity-0"
  >
    <button
      v-if="visible"
      type="button"
      aria-label="回到顶部"
      class="glass-bar fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-4 z-30 flex h-11 w-11 items-center justify-center rounded-full text-ink-2 transition hover:scale-105 hover:text-accent lg:bottom-6 lg:right-6"
      @click="scrollTop"
    >
      <ArrowUp class="h-4 w-4" />
    </button>
  </Transition>
</template>
