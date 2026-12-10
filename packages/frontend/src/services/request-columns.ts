import type { MessageColumnKey } from '../components/message-table-types.js';

/** Columns the Focus Requests log can show, in table order. */
export const REQUEST_COLUMN_CHOICES: ReadonlyArray<{ key: MessageColumnKey; label: string }> = [
  { key: 'status', label: 'Status' },
  { key: 'date', label: 'Date' },
  { key: 'model', label: 'Model' },
  { key: 'attempts', label: 'Attempts' },
  { key: 'selfheal', label: 'Recovery' },
  { key: 'message', label: 'Request' },
  { key: 'cost', label: 'Cost' },
  { key: 'totalTokens', label: 'Total tokens' },
  { key: 'input', label: 'Input tokens' },
  { key: 'output', label: 'Output tokens' },
  { key: 'cache', label: 'Cache' },
  { key: 'duration', label: 'Latency' },
];

export const FOCUS_REQUEST_COLUMNS: MessageColumnKey[] = [
  'status',
  'date',
  'model',
  'cost',
  'totalTokens',
  'duration',
];

export const REQUEST_COLUMNS_KEY = 'tiergates_request_columns';

const KNOWN = new Set<string>(REQUEST_COLUMN_CHOICES.map((c) => c.key));

export function loadRequestColumns(): MessageColumnKey[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(REQUEST_COLUMNS_KEY) ?? 'null');
    if (Array.isArray(raw)) {
      const cols = raw.filter((c): c is MessageColumnKey => typeof c === 'string' && KNOWN.has(c));
      if (cols.length > 0) return cols;
    }
  } catch {
    /* fall through to the default */
  }
  return [...FOCUS_REQUEST_COLUMNS];
}

/** Saves the choice; `null` goes back to the default. */
export function saveRequestColumns(cols: MessageColumnKey[] | null): void {
  try {
    if (cols) localStorage.setItem(REQUEST_COLUMNS_KEY, JSON.stringify(cols));
    else localStorage.removeItem(REQUEST_COLUMNS_KEY);
  } catch {
    /* ignore */
  }
}
