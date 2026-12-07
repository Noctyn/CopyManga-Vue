# CopyManga Vue · 拷贝漫画现代客户端

基于 **Vue 3.5**、**TypeScript**、**Pinia**、**Vue Router 4**、**Tailwind CSS v4**、**Vite 8** 与 **Cloudflare Workers** 构建的高性能、无广告、沉浸式 CopyManga 单页 Web 应用。

线上实例：**https://manga-vue.mih.ccwu.cc**
Workers 备用地址：https://copymanga-vue.wildly-comic-paver.workers.dev

---

## ✨ 设计与特性亮点

### 🎨 MangaDex × 再漫画 (Zaimanhua) 现代 UI/UX
- **可折叠侧栏 + 动态顶栏**：桌面端左侧支持 `236px` 展开与 `68px` 图标轨收起；首页与漫画详情页全宽横幅下顶栏自然透明融合，滚动后平滑过渡为毛玻璃状态栏；移动端配备 5 标签底部导航栏与侧滑抽屉。
- **三主题首帧零闪烁切换**：内置 **石墨暗夜（默认 `#191A1C`）**、**清透日间（`#F4F5F7`）**、**OLED 纯黑（`#0B0C0E`）** 三套语义化主题，搭配高辨识度珊瑚橘红（`#FF6740`）主色；`index.html` 内联脚本在首帧绘制前同步 `color-scheme` 与 `theme-color`。
- **全局 Command Search (`⌘K` / `/`)**：任意页面按下 `⌘K` / `Ctrl+K` 或 `/` 即可唤起实时搜索浮层，支持 280ms 防抖预览、键盘上下选择直达与最近搜索记录。
- **三态视图密度切换**：漫画发现、搜索、专题详情、作者作品、推荐与新作页均支持 **封面网格 / 标准卡片 / 双列详情** 三种视图自由切换并持久化。
- **全宽焦点与双栏详情**：首页全宽模糊背景轮播 Hero + 本地继续阅读 Dock + 横向滑动画廊 + 热门更新动态流 + 聚合排行榜；详情页采用全宽横幅 + 破界悬浮封面 + 左栏吸顶元数据与右栏章节/讨论工作区。

### 📖 硬核多模漫画阅读器
- **三种阅读模式**：条漫连续滚屏（`IntersectionObserver` 页码跟踪 + `0.69` 宽高比预留与滚动锚定 + `-6 / +8` 窗口位图 DOM 回收 + 可调页间距）、单页翻页、双页跨页（横屏大跨页自动独占 + 跨页偏移 `P` + RTL/LTR 方向）。
- **视觉与交互**：提供纯黑 / 深灰 / 暖灰画布底色、原画 (`c1500x`) / 省流 (`c800x`) 切换、100%–250% 缩放与双指捏合缩放、WAAPI 方向感知翻页动画（尊重 `prefers-reduced-motion`）、右侧滑出式设置抽屉与边缘悬停目录/吐槽侧栏。
- **性能与断点**：网络感知预加载（尊重 Data Saver）、400ms 防抖本地断点保存、6s CDN 加载超时自动重试按钮、全键盘快捷键（`←/→/Space`、`[/]`、`C`、`T`、`M`、`F`、`H`、`P`、`?`、`Esc`）。

### ☁️ Cloudflare Workers 边缘代理
- 基于 `@cloudflare/vite-plugin` 与 **Workers Static Assets**，本地 `pnpm dev` 直接运行真实 `workerd` 运行时，与线上生产环境保持一致。
- 请求级不可变 Edge Cache（`caches.default` + `ctx.waitUntil`），严格隔离用户账户接口（`/api/*` 与 `/proxy-api/comic2/*/query` 强制 `private, no-store`），空章节目录绝不写缓存。
- 缺失的 `/assets/*` 返回真实 `404`（不回退 `index.html`），前端 `lazyWithRetry` 遇到旧 chunk 加载失败时自动清理 SW 缓存并重载恢复。

---

## 🛠️ 技术栈

- **前端框架**：Vue 3.5（`<script setup lang="ts">` + `shallowRef`）+ TypeScript 5.8
- **路由与状态**：Vue Router 4 + Pinia
- **样式与图标**：Tailwind CSS v4（`@theme inline`）+ Lucide Vue Next
- **构建与测试**：Vite 8（Rolldown）+ Vitest + Happy DOM + oxlint
- **加解密**：Web Crypto API（AES-128-CBC）
- **边缘部署**：Cloudflare Workers + `@cloudflare/vite-plugin` + Wrangler

---

## 🚀 本地开发与命令

```powershell
# 安装依赖
pnpm install

# 如需未登录访客在本地直接加载加密章节，复制模板并填入 COPYMANGA_TOKEN
Copy-Item .dev.vars.example .dev.vars

# 启动本地开发（含 Cloudflare Workers 运行时）
pnpm dev

# 质量门禁与构建
pnpm lint                              # oxlint 静态检查
pnpm exec vue-tsc --noEmit             # 前端 TypeScript 检查
pnpm exec tsc -p tsconfig.worker.json --noEmit  # Worker TypeScript 检查
pnpm test                              # Vitest 单元测试与组件回归测试
pnpm build                             # 生产构建（Worker + Client）
pnpm size --strict-targets             # 严格体积预算检查（gzip level 9）
```

---

## 📦 GitHub Actions 与 Cloudflare 部署

仓库内置 [`.github/workflows/ci.yml`](.github/workflows/ci.yml)：
- **Pull Request / Push**：自动运行 `lint → test → build → size --strict-targets` 并归档 `dist` 构建产物。
- **`main` 分支自动发布**：验证通过后若已配置 `CLOUDFLARE_API_TOKEN` Secret，将自动发布构建产物到 Cloudflare Workers 并校验线上版本与构建 hash 一致。

### 首次手动部署 / 配置密钥

```powershell
# 1. 写入服务端 CopyManga Token（未登录访客读取章节使用）
pnpm worker:secret

# 2. 构建并部署到 Cloudflare Workers
pnpm worker:deploy
```

若需启用 GitHub Actions 自动部署，请在 GitHub 仓库 **Settings → Secrets and variables → Actions** 添加：
- `CLOUDFLARE_API_TOKEN`：具有 **Edit Cloudflare Workers** 权限的 Cloudflare API Token。
