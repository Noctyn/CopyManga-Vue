#!/usr/bin/env node
/**
 * Zero-dependency size budget check for Vue + Cloudflare Vite plugin builds.
 * Checks dist/client (when built by @cloudflare/vite-plugin) or dist/ fallback.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import process from 'node:process';

const ROOT = process.cwd();
const clientDir = fs.existsSync(path.join(ROOT, 'dist/client/index.html'))
  ? path.join(ROOT, 'dist/client')
  : path.join(ROOT, 'dist');
const ASSETS = path.join(clientDir, 'assets');
const htmlPath = path.join(clientDir, 'index.html');

const args = new Set(process.argv.slice(2));
const strictTargets = args.has('--strict-targets');
const asJson = args.has('--json');

if (!fs.existsSync(htmlPath) || !fs.existsSync(ASSETS)) {
  console.error('[size] dist/ is missing or incomplete — run `pnpm build` first.');
  process.exit(1);
}

const budget = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/size-budget.json'), 'utf8'));
const html = fs.readFileSync(htmlPath, 'utf8');

const gzip = (file) => {
  const full = path.join(ASSETS, file);
  if (!fs.existsSync(full)) throw new Error(`[size] missing emitted asset: ${file}`);
  return zlib.gzipSync(fs.readFileSync(full), { level: 9 }).length;
};

const entryMatch = html.match(/<script[^>]+src="\/assets\/([^"]+\.js)"/);
if (!entryMatch) throw new Error('[size] could not find module entry in index.html');

const preloads = [...html.matchAll(/rel="modulepreload"[^>]+href="\/assets\/([^"]+)"/g)].map(
  (m) => m[1]
);
const styles = [...html.matchAll(/rel="stylesheet"[^>]+href="\/assets\/([^"]+\.css)"/g)].map(
  (m) => m[1]
);
const allJs = fs.readdirSync(ASSETS).filter((f) => f.endsWith('.js'));
if (allJs.length === 0) throw new Error('[size] no JS chunks emitted');

const criticalFiles = [entryMatch[1], ...preloads];
const criticalJs = criticalFiles.reduce((sum, f) => sum + gzip(f), 0);
const css = styles.reduce((sum, f) => sum + gzip(f), 0);
const totalJs = allJs.reduce((sum, f) => sum + gzip(f), 0);
const totalAssets = totalJs + css;

const rows = [
  { key: 'criticalJsGzipBytes', label: '首屏 JS (entry + preload)', actual: criticalJs },
  { key: 'cssGzipBytes', label: 'CSS', actual: css },
  { key: 'totalJsGzipBytes', label: 'JS 总体积', actual: totalJs },
  { key: 'totalAssetsGzipBytes', label: 'JS + CSS 总体积', actual: totalAssets }
];

let failed = false;
for (const row of rows) {
  const limit = budget.enforced[row.key];
  const target = budget.targets[row.key];
  row.limit = limit;
  row.target = target;
  row.limitOk = row.actual <= limit;
  row.targetOk = row.actual <= target;
  if (!row.limitOk || (strictTargets && !row.targetOk)) failed = true;
}

if (asJson) {
  console.log(JSON.stringify({ clientDir, strictTargets, failed, rows }, null, 2));
} else {
  const kib = (n) => `${(n / 1024).toFixed(2)} KiB`;
  console.log(`[size] gzip level 9 (${path.relative(ROOT, clientDir)})\n`);
  console.log(['指标'.padEnd(28), '实际'.padEnd(12), '硬上限'.padEnd(12), '目标'.padEnd(12), '判定'].join(' '));
  console.log('-'.repeat(80));
  for (const row of rows) {
    const status = `${row.limitOk ? 'OK' : 'OVER'}${row.targetOk ? '' : ' (超目标)'}`;
    console.log(
      [
        row.label.padEnd(28),
        kib(row.actual).padEnd(12),
        kib(row.limit).padEnd(12),
        kib(row.target).padEnd(12),
        status
      ].join(' ')
    );
  }
  console.log('');
  if (failed) console.error('[size] BUDGET EXCEEDED');
  else console.log('[size] all enforced budgets passed');
}

process.exit(failed ? 1 : 0);
