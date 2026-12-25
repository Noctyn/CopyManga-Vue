<script setup lang="ts">
import UiToastHost from '@/components/ui/UiToastHost.vue';
import UiConfirmHost from '@/components/ui/UiConfirmHost.vue';
</script>

<template>
  <RouterView />
  <UiToastHost />
  <UiConfirmHost />
</template>
