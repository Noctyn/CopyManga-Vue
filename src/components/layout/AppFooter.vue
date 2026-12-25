<template>
  <footer class="mt-16 border-t border-line/70">
    <div
      class="mx-auto flex max-w-[1200px] flex-col items-center justify-between gap-4 px-4 pt-7 pb-[calc(6.5rem+env(safe-area-inset-bottom))] text-xs text-ink-3 sm:flex-row sm:px-6 lg:px-8 lg:pb-8"
    >
      <div class="flex items-center gap-2.5">
        <img src="/favicon.svg" alt="" width="22" height="22" class="h-5.5 w-5.5 rounded-md" />
        <span class="font-bold tracking-tight text-ink-2">CopyManga Vue</span>
        <span class="text-ink-3/70">· 为沉浸阅读而生</span>
      </div>
      <div class="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
        <RouterLink to="/comics" class="transition hover:text-accent">发现漫画</RouterLink>
        <RouterLink to="/rank" class="transition hover:text-accent">排行榜</RouterLink>
        <RouterLink to="/filter" class="transition hover:text-accent">题材索引</RouterLink>
        <RouterLink to="/topic" class="transition hover:text-accent">漫画专题</RouterLink>
        <RouterLink to="/bookshelf" class="transition hover:text-accent">我的书架</RouterLink>
      </div>
    </div>
  </footer>
</template>
