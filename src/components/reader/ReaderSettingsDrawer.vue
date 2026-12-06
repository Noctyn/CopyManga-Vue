<script setup lang="ts">
import {
  X,
  Rows3,
  Square,
  Columns2,
  ZoomIn,
  ZoomOut,
  Sparkles,
  Hash,
  Mouse,
  BookOpen,
  Palette,
  Contrast
} from 'lucide-vue-next';
import {
  useReaderStore,
  type ReaderMode,
  type CanvasTone,
  type VerticalGap
} from '@/stores/reader';
import { cn } from '@/lib/utils';

defineProps<{
  open: boolean;
  zoom: number;
}>();

const emit = defineEmits<{
  close: [];
  setZoom: [value: number];
  openHelp: [];
}>();

const reader = useReaderStore();

const modes: Array<{ id: ReaderMode; label: string; icon: typeof Rows3 }> = [
  { id: 'vertical', label: '条漫', icon: Rows3 },
  { id: 'single', label: '单页', icon: Square },
  { id: 'double', label: '双页', icon: Columns2 }
];

const tones: Array<{ id: CanvasTone; label: string; swatch: string }> = [
  { id: 'obsidian', label: '纯黑', swatch: '#07080A' },
  { id: 'graphite', label: '深灰', swatch: '#16181C' },
  { id: 'warm', label: '暖灰', swatch: '#171513' }
];

const gaps: Array<{ id: VerticalGap; label: string }> = [
  { id: 0, label: '无缝' },
  { id: 8, label: '紧凑' },
  { id: 16, label: '宽松' }
];
</script>

<template>
  <div
    v-if="open"
    class="fixed inset-0 z-45 bg-black/45 backdrop-blur-xs"
    aria-hidden="true"
    @click="emit('close')"
  />

  <aside
    :aria-hidden="!open"
    :inert="!open"
    :class="
      cn(
        'fixed inset-y-0 right-0 z-50 flex w-72 flex-col border-l border-media-ink/10 bg-reader-surface text-media-ink shadow-panel transition-transform duration-250 ease-out sm:w-80',
        open ? 'translate-x-0' : 'pointer-events-none translate-x-full'
      )
    "
    @click.stop
    @wheel.stop
  >
    <div class="flex items-center justify-between border-b border-media-ink/10 px-4 py-3.5">
      <h2 class="text-body font-semibold text-media-ink">阅读设置</h2>
      <button
        type="button"
        aria-label="关闭设置"
        class="rounded-lg p-1.5 text-media-ink/70 transition hover:bg-media-ink/10 hover:text-media-ink"
        @click="emit('close')"
      >
        <X class="h-4 w-4" />
      </button>
    </div>

    <div class="flex-1 space-y-5 overflow-y-auto p-4 custom-scroll">
      <!-- Mode -->
      <section class="space-y-2">
        <p class="text-caption font-medium text-media-ink/60">阅读模式</p>
        <div class="grid grid-cols-3 gap-1.5 rounded-xl bg-media-ink/5 p-1">
          <button
            v-for="item in modes"
            :key="item.id"
            type="button"
            :class="
              cn(
                'flex flex-col items-center gap-1 rounded-lg py-2 text-micro font-medium transition',
                reader.mode === item.id
                  ? 'bg-accent text-on-accent'
                  : 'text-media-ink/75 hover:bg-media-ink/10 hover:text-media-ink'
              )
            "
            @click="reader.setMode(item.id)"
          >
            <component :is="item.icon" class="h-4 w-4" />
            <span>{{ item.label }}</span>
          </button>
        </div>
      </section>

      <!-- Quality -->
      <section class="space-y-2">
        <p class="text-caption font-medium text-media-ink/60">图片画质</p>
        <button
          type="button"
          class="flex w-full items-center justify-between rounded-xl border border-media-ink/10 bg-media-ink/5 px-3 py-2.5 text-caption transition hover:border-media-ink/25"
          @click="reader.setQuality(reader.quality === 'c1500x' ? 'c800x' : 'c1500x')"
        >
          <span class="flex items-center gap-2 text-media-ink/85">
            <Contrast class="h-3.5 w-3.5 text-accent" />
            分辨率
          </span>
          <span class="font-medium text-accent">
            {{ reader.quality === 'c1500x' ? '原画 (1500px)' : '省流 (800px)' }}
          </span>
        </button>
      </section>

      <!-- Canvas tone -->
      <section class="space-y-2">
        <p class="flex items-center gap-1.5 text-caption font-medium text-media-ink/60">
          <Palette class="h-3.5 w-3.5" />
          画布底色
        </p>
        <div class="grid grid-cols-3 gap-1.5">
          <button
            v-for="t in tones"
            :key="t.id"
            type="button"
            :class="
              cn(
                'flex items-center justify-center gap-1.5 rounded-xl border py-2 text-micro font-medium transition',
                reader.canvasTone === t.id
                  ? 'border-accent bg-accent-soft text-accent'
                  : 'border-media-ink/10 bg-media-ink/5 text-media-ink/75 hover:border-media-ink/25'
              )
            "
            @click="reader.setCanvasTone(t.id)"
          >
            <span
              class="h-3 w-3 rounded-full border border-white/25"
              :style="{ backgroundColor: t.swatch }"
            />
            <span>{{ t.label }}</span>
          </button>
        </div>
      </section>

      <!-- Vertical spacing -->
      <section v-if="reader.mode === 'vertical'" class="space-y-2">
        <p class="text-caption font-medium text-media-ink/60">条漫页间距</p>
        <div class="grid grid-cols-3 gap-1.5 rounded-xl bg-media-ink/5 p-1">
          <button
            v-for="g in gaps"
            :key="g.id"
            type="button"
            :class="
              cn(
                'rounded-lg py-1.5 text-micro font-medium transition',
                reader.verticalGap === g.id
                  ? 'bg-media-ink/15 text-media-ink'
                  : 'text-media-ink/65 hover:text-media-ink'
              )
            "
            @click="reader.setVerticalGap(g.id)"
          >
            {{ g.label }}
          </button>
        </div>
      </section>

      <!-- Zoom -->
      <section v-if="reader.mode !== 'double'" class="space-y-2">
        <div
          class="flex items-center justify-between rounded-xl border border-media-ink/10 bg-media-ink/5 px-3 py-2"
        >
          <span class="flex items-center gap-1.5 text-caption text-media-ink/80">
            <ZoomIn class="h-3.5 w-3.5" />
            画面缩放
          </span>
          <div class="flex items-center gap-1.5">
            <button
              type="button"
              :disabled="zoom <= 1"
              aria-label="缩小"
              class="flex h-6.5 w-6.5 items-center justify-center rounded-md bg-media-ink/10 text-media-ink/85 transition hover:bg-media-ink/20 disabled:opacity-30"
              @click="emit('setZoom', Math.max(1, Math.round((zoom - 0.1) * 10) / 10))"
            >
              <ZoomOut class="h-3 w-3" />
            </button>
            <span class="w-11 text-center font-mono text-micro tabular-nums text-media-ink/90">
              {{ Math.round(zoom * 100) }}%
            </span>
            <button
              type="button"
              :disabled="zoom >= 2.5"
              aria-label="放大"
              class="flex h-6.5 w-6.5 items-center justify-center rounded-md bg-media-ink/10 text-media-ink/85 transition hover:bg-media-ink/20 disabled:opacity-30"
              @click="emit('setZoom', Math.min(2.5, Math.round((zoom + 0.1) * 10) / 10))"
            >
              <ZoomIn class="h-3 w-3" />
            </button>
          </div>
        </div>
      </section>

      <!-- Display & Interaction -->
      <section class="space-y-2">
        <p class="text-caption font-medium text-media-ink/60">显示与交互</p>

        <button
          type="button"
          class="flex w-full items-center justify-between rounded-xl border border-media-ink/10 bg-media-ink/5 px-3 py-2.5 text-caption transition hover:border-media-ink/25"
          @click="reader.setPageTurnAnimation(!reader.pageTurnAnimation)"
        >
          <span class="flex items-center gap-2 text-media-ink/85">
            <Sparkles class="h-3.5 w-3.5" />
            翻页动画
          </span>
          <span :class="reader.pageTurnAnimation ? 'font-semibold text-accent' : 'text-media-ink/50'">
            {{ reader.pageTurnAnimation ? '开' : '关' }}
          </span>
        </button>

        <button
          type="button"
          class="flex w-full items-center justify-between rounded-xl border border-media-ink/10 bg-media-ink/5 px-3 py-2.5 text-caption transition hover:border-media-ink/25"
          @click="reader.setShowPageNumbers(!reader.showPageNumbers)"
        >
          <span class="flex items-center gap-2 text-media-ink/85">
            <Hash class="h-3.5 w-3.5" />
            显示页码
          </span>
          <span :class="reader.showPageNumbers ? 'font-semibold text-accent' : 'text-media-ink/50'">
            {{ reader.showPageNumbers ? '开' : '关' }}
          </span>
        </button>

        <button
          type="button"
          class="flex w-full items-center justify-between rounded-xl border border-media-ink/10 bg-media-ink/5 px-3 py-2.5 text-caption transition hover:border-media-ink/25"
          @click="reader.setWheelTurnPage(!reader.wheelTurnPage)"
        >
          <span class="flex items-center gap-2 text-media-ink/85">
            <Mouse class="h-3.5 w-3.5" />
            滚轮翻页
          </span>
          <span :class="reader.wheelTurnPage ? 'font-semibold text-accent' : 'text-media-ink/50'">
            {{ reader.wheelTurnPage ? '开' : '关' }}
          </span>
        </button>

        <button
          v-if="reader.mode === 'vertical'"
          type="button"
          class="flex w-full items-center justify-between rounded-xl border border-media-ink/10 bg-media-ink/5 px-3 py-2.5 text-caption transition hover:border-media-ink/25"
          @click="reader.setImageFit(reader.imageFit === 'width' ? 'contain' : 'width')"
        >
          <span class="text-media-ink/85">图片适配</span>
          <span class="text-accent">{{ reader.imageFit === 'width' ? '适宽' : '视口' }}</span>
        </button>

        <button
          v-if="reader.mode === 'single' || reader.mode === 'double'"
          type="button"
          class="flex w-full items-center justify-between rounded-xl border border-media-ink/10 bg-media-ink/5 px-3 py-2.5 text-caption transition hover:border-media-ink/25"
          @click="reader.setReadingDirection(reader.readingDirection === 'rtl' ? 'ltr' : 'rtl')"
        >
          <span class="text-media-ink/85">翻页方向</span>
          <span class="text-accent">
            {{ reader.readingDirection === 'rtl' ? '日漫 (右 → 左)' : '常规 (左 → 右)' }}
          </span>
        </button>

        <button
          v-if="reader.mode === 'double'"
          type="button"
          class="flex w-full items-center justify-between rounded-xl border border-media-ink/10 bg-media-ink/5 px-3 py-2.5 text-caption transition hover:border-media-ink/25"
          @click="reader.setSpreadOffset(!reader.spreadOffset)"
        >
          <span class="text-media-ink/85">跨页偏移</span>
          <span :class="reader.spreadOffset ? 'font-semibold text-accent' : 'text-media-ink/50'">
            {{ reader.spreadOffset ? '开' : '关' }}
          </span>
        </button>
      </section>
    </div>

    <div class="border-t border-media-ink/10 p-3">
      <button
        type="button"
        class="flex w-full items-center justify-center gap-2 rounded-xl border border-media-ink/15 bg-media-ink/5 py-2 text-caption text-media-ink/85 transition hover:bg-media-ink/10"
        @click="
          emit('close');
          emit('openHelp');
        "
      >
        <BookOpen class="h-3.5 w-3.5 text-accent" />
        快捷键说明 (?)
      </button>
    </div>
  </aside>
</template>
