<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Trophy, Flame, User, Crown } from 'lucide-vue-next';
import { describeApiError, fetchRankList } from '@/services/api';
import type { RankItem } from '@/services/types';
import { useUiStore } from '@/stores/ui';
import { usePageTitle } from '@/composables/usePageTitle';
import { useRetry } from '@/composables/useRetry';
import SmartImage from '@/components/ui/SmartImage.vue';
import UiSkeleton from '@/components/ui/UiSkeleton.vue';
import UiEmptyState from '@/components/ui/UiEmptyState.vue';
import UiButton from '@/components/ui/UiButton.vue';
import PageHeader from '@/components/ui/PageHeader.vue';
import SegmentedControl from '@/components/ui/SegmentedControl.vue';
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

const topOne = computed(() => items.value[0] ?? null);
const topTwoThree = computed(() => items.value.slice(1, 3));
const restItems = computed(() => items.value.slice(3));

const periodOptions = TABLES.map((t) => ({ label: t.label, value: t.value }));
const typeOptions = TYPES.map((t) => ({ label: t.label, value: t.value }));

function popularityWidth(popular: string, min = 5): string {
  const ratio = maxPopular.value > 0 ? (parsePopularity(popular) / maxPopular.value) * 100 : 0;
  return `${Math.max(min, Math.min(100, ratio))}%`;
}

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
  <div class="space-y-8">
    <div class="space-y-5">
      <PageHeader
        title="漫画排行榜"
        eyebrow="Top charts"
        :description="`${tableMeta.hint} · ${typeMeta.label}`"
      >
        <template #icon><Trophy class="h-5 w-5" /></template>
        <template #actions>
          <SegmentedControl
            :model-value="currentType"
            :options="typeOptions"
            size="sm"
            aria-label="榜单频道"
            @update:model-value="updateParam(currentTable, $event)"
          />
        </template>
      </PageHeader>

      <SegmentedControl
        :model-value="currentTable"
        :options="periodOptions"
        aria-label="榜单周期"
        @update:model-value="updateParam($event, currentType)"
      />
    </div>

    <!-- Loading -->
    <div v-if="loading" class="space-y-5">
      <div class="space-y-4">
        <UiSkeleton class-name="h-40 w-full rounded-[24px] sm:h-44" />
        <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
          <UiSkeleton v-for="i in 2" :key="i" class-name="h-32 w-full rounded-[24px]" />
        </div>
      </div>
      <div class="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <UiSkeleton v-for="i in 8" :key="i" class-name="h-28 w-full rounded-2xl" />
      </div>
    </div>

    <UiEmptyState v-else-if="error" title="排行榜加载失败" :description="error">
      <template #icon><Trophy class="h-6 w-6" /></template>
      <template #action>
        <UiButton variant="primary" @click="retry">重试</UiButton>
      </template>
    </UiEmptyState>

    <UiEmptyState v-else-if="items.length === 0" title="暂无排行数据">
      <template #icon><Trophy class="h-6 w-6" /></template>
    </UiEmptyState>

    <template v-else>
      <!-- Balanced Top 3 podium -->
      <div class="space-y-4">
        <RouterLink
          v-if="topOne"
          :to="`/comic/${topOne.path_word}`"
          :target="targetAttr"
          :rel="relAttr"
          class="group relative flex items-center gap-4 overflow-hidden rounded-[24px] border border-accent/30 bg-surface p-4 shadow-glow-sm transition-all duration-300 hover:border-accent/50 sm:gap-6 sm:p-5"
        >
          <div class="relative w-24 shrink-0 overflow-hidden rounded-2xl ring-1 ring-accent/25 sm:w-28">
            <SmartImage
              :src="topOne.cover"
              :alt="topOne.name"
              eager
              wrapper-class="aspect-[3/4] w-full"
              img-class="group-hover:scale-[1.04] duration-500"
            />
          </div>
          <div class="min-w-0 flex-1 space-y-2">
            <span
              class="inline-flex items-center gap-1.5 rounded-full bg-signal px-3 py-1 text-xs font-extrabold text-on-signal shadow-glow-sm"
            >
              <Crown class="h-3.5 w-3.5 fill-current" />
              TOP 1
            </span>
            <h2 class="line-clamp-2 text-lg font-extrabold text-ink transition group-hover:text-accent sm:text-2xl">
              {{ topOne.name }}
            </h2>
            <p v-if="topOne.author" class="line-clamp-1 text-xs text-ink-3 sm:text-sm">{{ topOne.author }}</p>
            <div class="flex flex-wrap items-center gap-2.5 pt-1">
              <span class="flex items-center gap-1 text-xs font-semibold tabular-nums text-hot sm:text-sm">
                <Flame class="h-3.5 w-3.5 fill-current" />
                {{ topOne.popular }}
              </span>
              <RankTrendBadge :trend="topOne.trend" />
            </div>
          </div>
          <span class="shrink-0 text-5xl font-black leading-none tabular-nums text-accent/15 sm:text-7xl">01</span>
        </RouterLink>

        <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
          <RouterLink
            v-for="item in topTwoThree"
            :key="item.path_word"
            :to="`/comic/${item.path_word}`"
            :target="targetAttr"
            :rel="relAttr"
            class="group flex items-center gap-4 rounded-[24px] border border-line bg-surface/80 p-4 transition-all duration-300 hover:-translate-y-0.5 hover:border-accent/40 hover:bg-surface sm:gap-5"
          >
            <div class="relative w-20 shrink-0 overflow-hidden rounded-2xl sm:w-24">
              <SmartImage
                :src="item.cover"
                :alt="item.name"
                eager
                wrapper-class="aspect-[3/4]"
                img-class="group-hover:scale-105"
              />
            </div>

            <div class="min-w-0 flex-1 space-y-2">
              <div class="flex items-center gap-2">
                <span
                  :class="
                    cn(
                      'text-2xl font-black tabular-nums tracking-tight',
                      item.rank === 2 ? 'text-hot' : 'text-accent'
                    )
                  "
                >
                  {{ String(item.rank).padStart(2, '0') }}
                </span>
                <RankTrendBadge :trend="item.trend" />
              </div>

              <h3 class="line-clamp-1 text-base font-bold leading-snug text-ink transition group-hover:text-accent sm:text-lg">
                {{ item.name }}
              </h3>
              <p v-if="item.author" class="flex items-center gap-1.5 truncate text-xs text-ink-3">
                <User class="h-3.5 w-3.5 shrink-0" />
                <span class="truncate">{{ item.author }}</span>
              </p>

              <div v-if="item.popular" class="space-y-1">
                <span class="flex items-center gap-1 text-xs font-semibold tabular-nums text-hot">
                  <Flame class="h-3 w-3 fill-current" />
                  {{ item.popular }}
                </span>
                <div class="h-1 overflow-hidden rounded-full bg-elevated">
                  <div
                    class="h-full rounded-full bg-gradient-to-r from-accent to-hot"
                    :style="{ width: popularityWidth(item.popular, 8) }"
                  />
                </div>
              </div>
            </div>
          </RouterLink>
        </div>
      </div>

      <!-- Rank 4+ -->
      <div class="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <RouterLink
          v-for="item in restItems"
          :key="item.path_word"
          :to="`/comic/${item.path_word}`"
          :target="targetAttr"
          :rel="relAttr"
          class="group flex items-center gap-4 rounded-2xl border border-line bg-surface/60 p-3 transition-all duration-200 hover:border-accent/35 hover:bg-surface hover:shadow-glow-sm"
        >
          <span class="w-8 shrink-0 text-center text-lg font-extrabold tabular-nums text-ink-3 transition group-hover:text-accent">
            {{ String(item.rank).padStart(2, '0') }}
          </span>

          <SmartImage
            :src="item.cover"
            :alt="item.name"
            wrapper-class="aspect-[3/4] w-14 shrink-0 rounded-xl"
            img-class="group-hover:scale-105"
          />

          <div class="min-w-0 flex-1 space-y-1.5">
            <h3 class="line-clamp-1 text-sm font-semibold text-ink transition group-hover:text-accent sm:text-[15px]">
              {{ item.name }}
            </h3>
            <p v-if="item.author" class="truncate text-xs text-ink-3">{{ item.author }}</p>
            <div v-if="item.popular" class="flex items-center gap-2.5">
              <span class="flex shrink-0 items-center gap-1 text-[11px] font-medium tabular-nums text-hot">
                <Flame class="h-3 w-3 fill-current" />
                {{ item.popular }}
              </span>
              <div class="h-1 flex-1 overflow-hidden rounded-full bg-elevated">
                <div
                  class="h-full rounded-full bg-gradient-to-r from-accent/20 to-hot"
                  :style="{ width: popularityWidth(item.popular) }"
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
