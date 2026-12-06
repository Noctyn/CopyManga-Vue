import { defineStore } from 'pinia';
import { ref } from 'vue';
import { loadJson, saveJson } from './persist';

const STORAGE_KEY = 'copymanga_vue_reader';

export type ReaderMode = 'vertical' | 'single' | 'double';
export type ImageQuality = 'c1500x' | 'c800x';
export type ImageFit = 'width' | 'contain';
export type ReadingDirection = 'ltr' | 'rtl';
export type CanvasTone = 'obsidian' | 'graphite' | 'warm';
export type VerticalGap = 0 | 8 | 16;

interface StoredReaderSettings {
  mode: ReaderMode;
  quality: ImageQuality;
  imageFit: ImageFit;
  readingDirection: ReadingDirection;
  canvasTone: CanvasTone;
  verticalGap: VerticalGap;
  wheelTurnPage: boolean;
  spreadOffset: boolean;
  showPageNumbers: boolean;
  pageTurnAnimation: boolean;
}

const DEFAULTS: StoredReaderSettings = {
  mode: 'vertical',
  quality: 'c1500x',
  imageFit: 'width',
  readingDirection: 'ltr',
  canvasTone: 'obsidian',
  verticalGap: 0,
  wheelTurnPage: true,
  spreadOffset: false,
  showPageNumbers: true,
  pageTurnAnimation: true
};

export const useReaderStore = defineStore('reader', () => {
  const initial = { ...DEFAULTS, ...loadJson<Partial<StoredReaderSettings>>(STORAGE_KEY, {}) };

  const mode = ref<ReaderMode>(initial.mode);
  const quality = ref<ImageQuality>(initial.quality);
  const imageFit = ref<ImageFit>(initial.imageFit);
  const readingDirection = ref<ReadingDirection>(initial.readingDirection);
  const canvasTone = ref<CanvasTone>(initial.canvasTone);
  const verticalGap = ref<VerticalGap>(initial.verticalGap);
  const wheelTurnPage = ref<boolean>(initial.wheelTurnPage);
  const spreadOffset = ref<boolean>(initial.spreadOffset);
  const showPageNumbers = ref<boolean>(initial.showPageNumbers);
  const pageTurnAnimation = ref<boolean>(initial.pageTurnAnimation);

  function persist() {
    saveJson<StoredReaderSettings>(STORAGE_KEY, {
      mode: mode.value,
      quality: quality.value,
      imageFit: imageFit.value,
      readingDirection: readingDirection.value,
      canvasTone: canvasTone.value,
      verticalGap: verticalGap.value,
      wheelTurnPage: wheelTurnPage.value,
      spreadOffset: spreadOffset.value,
      showPageNumbers: showPageNumbers.value,
      pageTurnAnimation: pageTurnAnimation.value
    });
  }

  function setMode(v: ReaderMode) {
    mode.value = v;
    persist();
  }
  function setQuality(v: ImageQuality) {
    quality.value = v;
    persist();
  }
  function setImageFit(v: ImageFit) {
    imageFit.value = v;
    persist();
  }
  function setReadingDirection(v: ReadingDirection) {
    readingDirection.value = v;
    persist();
  }
  function setCanvasTone(v: CanvasTone) {
    canvasTone.value = v;
    persist();
  }
  function setVerticalGap(v: VerticalGap) {
    verticalGap.value = v;
    persist();
  }
  function setWheelTurnPage(v: boolean) {
    wheelTurnPage.value = v;
    persist();
  }
  function setSpreadOffset(v: boolean) {
    spreadOffset.value = v;
    persist();
  }
  function setShowPageNumbers(v: boolean) {
    showPageNumbers.value = v;
    persist();
  }
  function setPageTurnAnimation(v: boolean) {
    pageTurnAnimation.value = v;
    persist();
  }

  return {
    mode,
    quality,
    imageFit,
    readingDirection,
    canvasTone,
    verticalGap,
    wheelTurnPage,
    spreadOffset,
    showPageNumbers,
    pageTurnAnimation,
    setMode,
    setQuality,
    setImageFit,
    setReadingDirection,
    setCanvasTone,
    setVerticalGap,
    setWheelTurnPage,
    setSpreadOffset,
    setShowPageNumbers,
    setPageTurnAnimation
  };
});
