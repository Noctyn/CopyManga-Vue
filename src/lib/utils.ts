export function cn(...inputs: Array<string | false | null | undefined>): string {
  return inputs.filter(Boolean).join(' ');
}

export function formatPopularity(value?: number | string): string {
  if (value === undefined || value === null || value === '') return '';
  if (typeof value === 'string') return value;
  if (value >= 10000) return `${(value / 10000).toFixed(1)}W`;
  return String(value);
}

export function parsePopularity(value?: number | string): number {
  if (value === undefined || value === null || value === '') return 0;
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  const s = value.trim().toUpperCase();
  if (s.endsWith('W')) return (Number.parseFloat(s.slice(0, -1)) || 0) * 10000;
  if (s.endsWith('K')) return (Number.parseFloat(s.slice(0, -1)) || 0) * 1000;
  return Number.parseFloat(s) || 0;
}

export function isCompletedStatus(status?: number | string): boolean {
  if (status === 1 || status === '1') return true;
  if (typeof status === 'string') {
    return status.includes('完结') || status.includes('完結');
  }
  return false;
}

export function hashHue(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h) % 360;
}

export function formatRelativeTime(ts: number, now = Date.now()): string {
  const diff = Math.floor((now - ts) / 1000);
  if (diff < 60) return '刚刚';
  if (diff < 3600) return `${Math.floor(diff / 60)} 分钟前`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} 小时前`;
  const d = new Date(ts);
  return `${d.getMonth() + 1} 月 ${d.getDate()} 日`;
}
