<template>
  <footer class="mt-14 border-t border-line bg-surface/50">
    <div
      class="mx-auto flex max-w-[1440px] flex-col items-center justify-between gap-3 px-4 py-6 text-caption text-ink-3 sm:flex-row sm:px-6 lg:px-8"
    >
      <div class="flex items-center gap-2">
        <img src="/favicon.svg?v=1" alt="" width="20" height="20" class="h-5 w-5 rounded" />
        <span class="font-semibold text-ink-2">CopyManga Vue</span>
        <span>· 现代阅读客户端</span>
      </div>
      <div class="flex flex-wrap items-center justify-center gap-4">
        <RouterLink to="/comics" class="transition hover:text-accent">发现漫画</RouterLink>
        <RouterLink to="/rank" class="transition hover:text-accent">排行榜</RouterLink>
        <RouterLink to="/filter" class="transition hover:text-accent">题材索引</RouterLink>
        <RouterLink to="/topic" class="transition hover:text-accent">漫画专题</RouterLink>
        <RouterLink to="/bookshelf" class="transition hover:text-accent">我的书架</RouterLink>
      </div>
    </div>
  </footer>
</template>
