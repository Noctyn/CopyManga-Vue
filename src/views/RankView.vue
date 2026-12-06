<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Trophy, Flame, User } from 'lucide-vue-next';
import { describeApiError, fetchRankList } from '@/services/api';
import type { RankItem } from '@/services/types';
import { useUiStore } from '@/stores/ui';
import { usePageTitle } from '@/composables/usePageTitle';
import { useRetry } from '@/composables/useRetry';
import SmartImage from '@/components/ui/SmartImage.vue';
import UiSkeleton from '@/components/ui/UiSkeleton.vue';
import UiEmptyState from '@/components/ui/UiEmptyState.vue';
import RankTrendBadge from '@/components/ui/RankTrendBadge.vue';
import { cn, parsePopularity } from '@/lib/utils';

const TABLES = [
  { label: '日榜', hint: '上升最快', value: 'day' },
  { label: '周榜', hint: '最近 7 天', value: 'week' },
  { label: '月榜', hint: '最近 30 天', value: 'month' },
  { label: '总榜', hint: '历史累计', value: 'total' }
];

const TYPES = [
  { label: '男频', value: 'male' },
  { label: '女频', value: 'female' }
];

const route = useRoute();
const router = useRouter();
const ui = useUiStore();
const { retryKey, retry } = useRetry();

const currentTable = computed(() => String(route.query.table || 'day'));
const currentType = computed(() => String(route.query.type || 'male'));
const tableMeta = computed(() => TABLES.find((t) => t.value === currentTable.value) || TABLES[0]);
const typeMeta = computed(() => TYPES.find((t) => t.value === currentType.value) || TYPES[0]);

usePageTitle(computed(() => `排行榜 · ${tableMeta.value.label} ${typeMeta.value.label}`));

const items = ref<RankItem[]>([]);
const loading = ref(true);
const error = ref<string | null>(null);

const targetAttr = computed(() => (ui.openInNewTab ? '_blank' : undefined));
const relAttr = computed(() => (ui.openInNewTab ? 'noopener noreferrer' : undefined));

const maxPopular = computed(() =>
  items.value.reduce((max, item) => Math.max(max, parsePopularity(item.popular)), 0)
);

const topThree = computed(() => items.value.slice(0, 3));
const restItems = computed(() => items.value.slice(3));

let reqSeq = 0;

watch(
  [currentTable, currentType, retryKey],
  async ([table, type]) => {
    const seq = ++reqSeq;
    loading.value = true;
    error.value = null;
    try {
      const res = await fetchRankList(table, type);
      if (seq !== reqSeq) return;
      items.value = res.list;
    } catch (err: unknown) {
      if (seq !== reqSeq) return;
      error.value = describeApiError(err, '加载排行榜失败');
    } finally {
      if (seq === reqSeq) loading.value = false;
    }
  },
  { immediate: true }
);

function updateParam(table: string, type: string) {
  router.push({ path: '/rank', query: { table, type } });
}
</script>

<template>
  <div class="space-y-6">
    <!-- Header Controls -->
    <div class="panel overflow-hidden">
      <div
        class="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"
      >
        <div>
          <h1 class="flex items-center gap-2 text-title font-bold tracking-tight text-ink">
            <Trophy class="h-5 w-5 text-hot" />
            <span>漫画排行榜</span>
          </h1>
          <p class="mt-1 text-caption text-ink-3">
            {{ tableMeta.hint }} · {{ typeMeta.label }}
          </p>
        </div>

        <div class="flex rounded-lg border border-line bg-elevated p-0.5">
          <button
            v-for="t in TYPES"
            :key="t.value"
            type="button"
            :class="
              cn(
                'rounded-md px-3.5 py-1.5 text-caption font-medium transition',
                currentType === t.value
                  ? 'bg-surface text-accent shadow-xs'
                  : 'text-ink-3 hover:text-ink'
              )
            "
            @click="updateParam(currentTable, t.value)"
          >
            {{ t.label }}
          </button>
        </div>
      </div>

      <div class="flex gap-1 overflow-x-auto border-t border-line px-3 py-2 no-scrollbar">
        <button
          v-for="table in TABLES"
          :key="table.value"
          type="button"
          :class="
            cn(
              'shrink-0 rounded-lg px-3.5 py-1.5 text-caption font-medium transition',
              currentTable === table.value
                ? 'bg-accent font-semibold text-on-accent'
                : 'text-ink-2 hover:bg-elevated hover:text-ink'
            )
          "
          @click="updateParam(table.value, currentType)"
        >
          {{ table.label }}
        </button>
      </div>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <div
        v-for="i in 12"
        :key="i"
        class="flex items-center gap-3 rounded-xl border border-line bg-surface p-3"
      >
        <UiSkeleton class-name="h-8 w-8 shrink-0 rounded-lg" />
        <UiSkeleton class-name="aspect-[3/4] w-20 shrink-0 rounded-lg" />
        <div class="flex-1 space-y-2">
          <UiSkeleton class-name="h-4 w-4/5 rounded" />
          <UiSkeleton class-name="h-3 w-1/2 rounded" />
        </div>
      </div>
    </div>

    <UiEmptyState v-else-if="error" title="排行榜加载失败" :description="error">
      <template #icon><Trophy class="h-6 w-6" /></template>
      <template #action>
        <button
          type="button"
          class="rounded-xl bg-accent px-4 py-2 text-caption font-semibold text-on-accent"
          @click="retry"
        >
          重试
        </button>
      </template>
    </UiEmptyState>

    <UiEmptyState v-else-if="items.length === 0" title="暂无排行数据">
      <template #icon><Trophy class="h-6 w-6" /></template>
    </UiEmptyState>

    <template v-else>
      <!-- Top 3 Visual Podium -->
      <div class="grid grid-cols-1 gap-4 md:grid-cols-3">
        <RouterLink
          v-for="item in topThree"
          :key="item.path_word"
          :to="`/comic/${item.path_word}`"
          :target="targetAttr"
          :rel="relAttr"
          :class="
            cn(
              'group relative flex items-center gap-4 overflow-hidden rounded-2xl border bg-surface p-4 transition hover:border-accent/60',
              item.rank === 1 ? 'border-accent/50 bg-accent-soft/25' : 'border-line-strong'
            )
          "
        >
          <div class="relative w-22 shrink-0 overflow-hidden rounded-xl bg-elevated">
            <SmartImage
              :src="item.cover"
              :alt="item.name"
              eager
              wrapper-class="aspect-[3/4]"
              img-class="transition-transform duration-500 group-hover:scale-105"
            />
            <span
              :class="
                cn(
                  'absolute left-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-md text-micro font-bold tabular-nums',
                  item.rank === 1
                    ? 'bg-accent text-on-accent'
                    : item.rank === 2
                      ? 'bg-hot text-black'
                      : 'bg-white/85 text-black'
                )
              "
            >
              {{ String(item.rank).padStart(2, '0') }}
            </span>
          </div>

          <div class="min-w-0 flex-1 space-y-2">
            <div class="flex items-start justify-between gap-2">
              <h3 class="line-clamp-2 text-body font-bold text-ink transition-colors group-hover:text-accent">
                {{ item.name }}
              </h3>
              <RankTrendBadge :trend="item.trend" />
            </div>

            <p v-if="item.author" class="flex items-center gap-1 truncate text-caption text-ink-3">
              <User class="h-3 w-3 shrink-0" />
              <span class="truncate">{{ item.author }}</span>
            </p>

            <div v-if="item.popular" class="space-y-1">
              <span class="flex items-center gap-1 text-caption font-semibold tabular-nums text-hot">
                <Flame class="h-3 w-3 fill-current" />
                {{ item.popular }}
              </span>
              <div class="h-1.5 overflow-hidden rounded-full bg-elevated">
                <div
                  class="h-full rounded-full bg-accent"
                  :style="{
                    width: `${maxPopular > 0 ? Math.max(8, (parsePopularity(item.popular) / maxPopular) * 100) : 100}%`
                  }"
                />
              </div>
            </div>
          </div>
        </RouterLink>
      </div>

      <!-- Rank 4+ -->
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <RouterLink
          v-for="item in restItems"
          :key="item.path_word"
          :to="`/comic/${item.path_word}`"
          :target="targetAttr"
          :rel="relAttr"
          class="group flex items-center gap-3 rounded-xl border border-line bg-surface p-3 transition-colors hover:border-accent/55 hover:bg-elevated/50"
        >
          <span
            class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-elevated text-caption font-bold tabular-nums text-ink-3"
          >
            {{ String(item.rank).padStart(2, '0') }}
          </span>

          <SmartImage
            :src="item.cover"
            :alt="item.name"
            wrapper-class="aspect-[3/4] w-16 shrink-0 rounded-lg"
            img-class="transition-transform duration-500 group-hover:scale-105"
          />

          <div class="min-w-0 flex-1 space-y-1.5">
            <h3 class="line-clamp-2 text-small font-semibold leading-snug text-ink group-hover:text-accent">
              {{ item.name }}
            </h3>
            <p v-if="item.author" class="truncate text-caption text-ink-3">{{ item.author }}</p>
            <div v-if="item.popular" class="flex items-center gap-2">
              <span class="flex items-center gap-1 text-micro font-medium tabular-nums text-hot">
                <Flame class="h-3 w-3 fill-current" />
                {{ item.popular }}
              </span>
              <div class="h-1 flex-1 overflow-hidden rounded-full bg-elevated">
                <div
                  class="h-full rounded-full bg-hot/80"
                  :style="{
                    width: `${maxPopular > 0 ? Math.max(5, (parsePopularity(item.popular) / maxPopular) * 100) : 0}%`
                  }"
                />
              </div>
            </div>
          </div>

          <RankTrendBadge :trend="item.trend" />
        </RouterLink>
      </div>
    </template>
  </div>
</template>
