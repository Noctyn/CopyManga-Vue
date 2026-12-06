<script setup lang="ts">
import { WifiOff } from 'lucide-vue-next';
import { useOnlineStatus } from '@/composables/useOnlineStatus';

const { isOnline } = useOnlineStatus();
</script>

<template>
  <div
    v-if="!isOnline"
    role="status"
    class="sticky top-0 z-[90] flex items-center justify-center gap-2 border-b border-hot/30 bg-hot/15 px-4 py-1.5 text-caption font-medium text-hot backdrop-blur-md"
  >
    <WifiOff class="h-3.5 w-3.5" />
    <span>当前网络已断开，部分在线内容暂不可刷新</span>
  </div>
</template>
