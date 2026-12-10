import { createSignal } from 'solid-js';
import type { TimeFormat } from 'manifest-shared';

const [timeFormat, setTimeFormat] = createSignal<TimeFormat>('24h');
export { timeFormat, setTimeFormat };

const pad = (n: number): string => String(n).padStart(2, '0');

/** Local time of day: `21:07`, or `9:07 PM` on an install set to the 12-hour clock. */
export function formatClock(d: Date, seconds = false): string {
  const hours = d.getHours();
  const rest = `:${pad(d.getMinutes())}${seconds ? `:${pad(d.getSeconds())}` : ''}`;
  if (timeFormat() === '12h') {
    return `${hours % 12 || 12}${rest} ${hours < 12 ? 'AM' : 'PM'}`;
  }
  return `${pad(hours)}${rest}`;
}

/** Parse a stored timestamp, which is UTC even when it carries no zone. */
export function parseTimestamp(ts: string): Date | null {
  const normalized = ts.replace(' ', 'T');
  const d = new Date(normalized.endsWith('Z') ? normalized : normalized + 'Z');
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatDay(d: Date): string {
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
