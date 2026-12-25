<script setup lang="ts">
import { computed, type Component } from 'vue';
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
  Contrast,
  Maximize2,
  MoveHorizontal
} from 'lucide-vue-next';
import {
  useReaderStore,
  type ReaderMode,
  type CanvasTone,
  type VerticalGap
} from '@/stores/reader';
import { cn } from '@/lib/utils';

const props = defineProps<{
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
  { id: 'graphite', label: '深灰', swatch: '#1D2028' },
  { id: 'warm', label: '暖灰', swatch: '#211D19' }
];

const gaps: Array<{ id: VerticalGap; label: string }> = [
  { id: 0, label: '无缝' },
  { id: 8, label: '紧凑' },
  { id: 16, label: '宽松' }
];

interface SwitchItem {
  key: string;
  label: string;
  hint: string;
  icon: Component;
  visible: boolean;
  value: () => boolean;
  toggle: () => void;
}

const booleanSettings = computed<SwitchItem[]>(() =>
  [
    {
      key: 'animation',
      label: '翻页动画',
      hint: '单页与双页切换时的过渡效果',
      icon: Sparkles,
      visible: true,
      value: () => reader.pageTurnAnimation,
      toggle: () => reader.setPageTurnAnimation(!reader.pageTurnAnimation)
    },
    {
      key: 'pageNumber',
      label: '显示页码',
      hint: '在画面角落展示当前页码',
      icon: Hash,
      visible: true,
      value: () => reader.showPageNumbers,
      toggle: () => reader.setShowPageNumbers(!reader.showPageNumbers)
    },
    {
      key: 'wheel',
      label: '滚轮翻页',
      hint: '单页 / 双页模式下滚轮翻页',
      icon: Mouse,
      visible: true,
      value: () => reader.wheelTurnPage,
      toggle: () => reader.setWheelTurnPage(!reader.wheelTurnPage)
    },
    {
      key: 'imageFit',
      label: '适宽显示',
      hint: '关闭后按视口完整容纳长图',
      icon: Maximize2,
      visible: reader.mode === 'vertical',
      value: () => reader.imageFit === 'width',
      toggle: () => reader.setImageFit(reader.imageFit === 'width' ? 'contain' : 'width')
    },
    {
      key: 'spreadOffset',
      label: '跨页偏移',
      hint: '奇偶页错位配对（快捷键 P）',
      icon: Columns2,
      visible: reader.mode === 'double',
      value: () => reader.spreadOffset,
      toggle: () => reader.setSpreadOffset(!reader.spreadOffset)
    }
  ].filter((item) => item.visible)
);

function clampZoom(value: number): number {
  return Math.min(2.5, Math.max(1, Math.round(value * 20) / 20));
}

function onZoomInput(e: Event) {
  const val = Number.parseFloat((e.target as HTMLInputElement).value);
  if (!Number.isNaN(val)) emit('setZoom', clampZoom(val));
}
</script>

<template>
  <Transition
    enter-active-class="transition duration-200 ease-out"
    enter-from-class="opacity-0"
    enter-to-class="opacity-100"
    leave-active-class="transition duration-150 ease-in"
    leave-from-class="opacity-100"
    leave-to-class="opacity-0"
  >
    <div
      v-if="open"
      class="fixed inset-0 z-40 bg-black/50 backdrop-blur-xl"
      aria-hidden="true"
      @click="emit('close')"
    />
  </Transition>

  <aside
    aria-label="阅读设置"
    :aria-hidden="!open"
    :inert="!open"
    :class="
      cn(
        'fixed bottom-3 right-3 top-3 z-50 flex w-[min(21rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-[28px] border border-media-ink/12 bg-reader-surface/96 text-media-ink shadow-panel backdrop-blur-xl transition-all duration-300 ease-out sm:w-80',
        open ? 'translate-x-0 opacity-100' : 'pointer-events-none translate-x-[calc(100%+1rem)] opacity-0'
      )
    "
    @click.stop
    @wheel.stop
  >
    <div class="flex items-center justify-between border-b border-media-ink/10 px-5 py-4">
      <div>
        <h2 class="text-base font-bold text-media-ink">阅读设置</h2>
        <p class="mt-0.5 text-[11px] text-media-ink/50">个性化你的沉浸阅读体验</p>
      </div>
      <button
        type="button"
        aria-label="关闭设置"
        class="flex h-9 w-9 items-center justify-center rounded-full text-media-ink/70 transition hover:bg-media-ink/10 hover:text-media-ink"
        @click="emit('close')"
      >
        <X class="h-4 w-4" />
      </button>
    </div>

    <div class="custom-scroll flex-1 space-y-6 overflow-y-auto p-4 sm:p-5">
      <!-- Mode -->
      <section class="space-y-2.5">
        <p class="text-xs font-semibold text-media-ink/60">阅读模式</p>
        <div class="grid grid-cols-3 gap-2 rounded-2xl bg-media-ink/[0.05] p-1.5">
          <button
            v-for="item in modes"
            :key="item.id"
            type="button"
            :class="
              cn(
                'flex flex-col items-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold transition-all',
                reader.mode === item.id
                  ? 'bg-accent text-on-accent shadow-glow-sm'
                  : 'text-media-ink/70 hover:bg-media-ink/8 hover:text-media-ink'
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
      <section class="space-y-2.5">
        <p class="text-xs font-semibold text-media-ink/60">图片画质</p>
        <div class="grid grid-cols-2 gap-2">
          <button
            v-for="opt in [
              { id: 'c1500x' as const, label: '原画', sub: '1500px' },
              { id: 'c800x' as const, label: '省流', sub: '800px' }
            ]"
            :key="opt.id"
            type="button"
            :class="
              cn(
                'flex flex-col items-center gap-0.5 rounded-2xl border px-3 py-2.5 transition-all',
                reader.quality === opt.id
                  ? 'border-accent/40 bg-accent-soft text-accent'
                  : 'border-media-ink/10 bg-media-ink/[0.04] text-media-ink/75 hover:border-media-ink/25'
              )
            "
            @click="reader.setQuality(opt.id)"
          >
            <span class="flex items-center gap-1.5 text-xs font-semibold">
              <Contrast class="h-3.5 w-3.5" />
              {{ opt.label }}
            </span>
            <span class="font-mono text-[10px] opacity-70">{{ opt.sub }}</span>
          </button>
        </div>
      </section>

      <!-- Canvas tone -->
      <section class="space-y-2.5">
        <p class="flex items-center gap-1.5 text-xs font-semibold text-media-ink/60">
          <Palette class="h-3.5 w-3.5" />
          画布底色
        </p>
        <div class="grid grid-cols-3 gap-2">
          <button
            v-for="t in tones"
            :key="t.id"
            type="button"
            :class="
              cn(
                'flex items-center justify-center gap-2 rounded-2xl border py-2.5 text-xs font-medium transition-all',
                reader.canvasTone === t.id
                  ? 'border-accent/45 bg-accent-soft text-accent'
                  : 'border-media-ink/10 bg-media-ink/[0.04] text-media-ink/75 hover:border-media-ink/25'
              )
            "
            @click="reader.setCanvasTone(t.id)"
          >
            <span class="h-3.5 w-3.5 rounded-full ring-1 ring-white/25" :style="{ backgroundColor: t.swatch }" />
            <span>{{ t.label }}</span>
          </button>
        </div>
      </section>

      <!-- Vertical spacing -->
      <section v-if="reader.mode === 'vertical'" class="space-y-2.5">
        <p class="text-xs font-semibold text-media-ink/60">条漫页间距</p>
        <div class="grid grid-cols-3 gap-1.5 rounded-full bg-media-ink/[0.05] p-1">
          <button
            v-for="g in gaps"
            :key="g.id"
            type="button"
            :class="
              cn(
                'rounded-full py-1.5 text-xs font-medium transition',
                reader.verticalGap === g.id
                  ? 'bg-media-ink/15 text-media-ink'
                  : 'text-media-ink/60 hover:text-media-ink'
              )
            "
            @click="reader.setVerticalGap(g.id)"
          >
            {{ g.label }}
          </button>
        </div>
      </section>

      <!-- Direction -->
      <section v-if="reader.mode !== 'vertical'" class="space-y-2.5">
        <p class="flex items-center gap-1.5 text-xs font-semibold text-media-ink/60">
          <MoveHorizontal class="h-3.5 w-3.5" />
          翻页方向
        </p>
        <div class="grid grid-cols-2 gap-2 rounded-full bg-media-ink/[0.05] p-1">
          <button
            type="button"
            :class="
              cn(
                'rounded-full py-1.5 text-xs font-medium transition',
                reader.readingDirection === 'rtl'
                  ? 'bg-accent text-on-accent'
                  : 'text-media-ink/70 hover:text-media-ink'
              )
            "
            @click="reader.setReadingDirection('rtl')"
          >
            日漫 右 → 左
          </button>
          <button
            type="button"
            :class="
              cn(
                'rounded-full py-1.5 text-xs font-medium transition',
                reader.readingDirection === 'ltr'
                  ? 'bg-accent text-on-accent'
                  : 'text-media-ink/70 hover:text-media-ink'
              )
            "
            @click="reader.setReadingDirection('ltr')"
          >
            常规 左 → 右
          </button>
        </div>
      </section>

      <!-- Zoom -->
      <section v-if="reader.mode !== 'double'" class="space-y-2.5">
        <div class="flex items-center justify-between">
          <p class="text-xs font-semibold text-media-ink/60">画面缩放</p>
          <span class="font-mono text-xs font-semibold tabular-nums text-accent">
            {{ Math.round(zoom * 100) }}%
          </span>
        </div>
        <div class="flex items-center gap-3 rounded-2xl border border-media-ink/10 bg-media-ink/[0.04] px-3.5 py-3">
          <button
            type="button"
            :disabled="props.zoom <= 1"
            aria-label="缩小"
            class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-media-ink/10 text-media-ink/85 transition hover:bg-media-ink/20 disabled:opacity-30"
            @click="emit('setZoom', clampZoom(zoom - 0.1))"
          >
            <ZoomOut class="h-3.5 w-3.5" />
          </button>
          <input
            type="range"
            min="1"
            max="2.5"
            step="0.05"
            :value="props.zoom"
            aria-label="缩放比例"
            class="reader-slider min-w-0 flex-1"
            :style="{ '--fill': `${((props.zoom - 1) / 1.5) * 100}%` }"
            @input="onZoomInput"
          />
          <button
            type="button"
            :disabled="props.zoom >= 2.5"
            aria-label="放大"
            class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-media-ink/10 text-media-ink/85 transition hover:bg-media-ink/20 disabled:opacity-30"
            @click="emit('setZoom', clampZoom(zoom + 0.1))"
          >
            <ZoomIn class="h-3.5 w-3.5" />
          </button>
        </div>
      </section>

      <!-- Switches -->
      <section class="space-y-2">
        <p class="text-xs font-semibold text-media-ink/60">显示与交互</p>
        <button
          v-for="item in booleanSettings"
          :key="item.key"
          type="button"
          role="switch"
          :aria-checked="item.value()"
          class="flex w-full items-center justify-between gap-3 rounded-2xl border border-media-ink/8 bg-media-ink/[0.03] px-3.5 py-3 text-left transition hover:border-media-ink/20"
          @click="item.toggle()"
        >
          <span class="flex min-w-0 items-center gap-3">
            <component :is="item.icon" class="h-4 w-4 shrink-0 text-accent" />
            <span class="min-w-0">
              <span class="block text-xs font-medium text-media-ink">{{ item.label }}</span>
              <span class="mt-0.5 block text-[11px] leading-snug text-media-ink/45">{{ item.hint }}</span>
            </span>
          </span>
          <span
            :class="
              cn(
                'relative h-6 w-11 shrink-0 rounded-full transition-colors duration-200',
                item.value() ? 'bg-accent' : 'bg-media-ink/20'
              )
            "
          >
            <span
              :class="
                cn(
                  'absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow-xs transition-transform duration-200',
                  item.value() ? 'translate-x-5' : 'translate-x-0'
                )
              "
            />
          </span>
        </button>
      </section>
    </div>

    <div class="border-t border-media-ink/10 p-4">
      <button
        type="button"
        class="flex w-full items-center justify-center gap-2 rounded-full bg-media-ink/[0.07] py-2.5 text-xs font-semibold text-media-ink/90 transition hover:bg-accent-soft hover:text-accent"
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
