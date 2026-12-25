<script setup lang="ts">
import { WifiOff } from 'lucide-vue-next';
import { useOnlineStatus } from '@/composables/useOnlineStatus';

const { isOnline } = useOnlineStatus();
</script>

<template>
  <div
    v-if="!isOnline"
    role="status"
    class="pointer-events-none fixed inset-x-0 top-[5.5rem] z-30 flex justify-center px-4"
  >
    <div
      class="glass-pill pointer-events-auto flex items-center gap-2 border-hot/35 bg-hot/15 px-3.5 py-1.5 text-xs font-medium text-hot"
    >
      <WifiOff class="h-3.5 w-3.5" />
      <span>当前网络已断开，部分在线内容暂不可刷新</span>
    </div>
  </div>
</template>
