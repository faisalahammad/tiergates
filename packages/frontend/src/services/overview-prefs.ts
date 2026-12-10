import { createSignal } from 'solid-js';

/** Sections of the global Overview that a user can show or hide. */
export const OVERVIEW_SECTIONS = [
  { key: 'chart', label: 'Activity chart', default: true },
  { key: 'chartFilters', label: 'Advanced chart filters', default: false },
  { key: 'topHarnesses', label: 'Top harnesses', default: true },
  { key: 'attention', label: 'Needs attention', default: true },
  { key: 'recentRequests', label: 'Recent requests', default: true },
  { key: 'recovery', label: 'Recovery breakdown', default: false },
  { key: 'modelUsage', label: 'Model usage', default: false },
  { key: 'providers', label: 'Provider connections', default: false },
  { key: 'harnessTable', label: 'Harness table', default: false },
  { key: 'starCard', label: 'GitHub star card', default: true },
] as const;

export type OverviewSection = (typeof OVERVIEW_SECTIONS)[number]['key'];
export type OverviewPrefs = Record<OverviewSection, boolean>;

export const OVERVIEW_PREFS_KEY = 'tiergates_overview_sections';

/** The original Overview: every table, no summary cards. Used by the Classic UI style. */
export const CLASSIC_OVERVIEW: OverviewPrefs = {
  chart: true,
  chartFilters: true,
  topHarnesses: false,
  attention: false,
  recentRequests: true,
  recovery: true,
  modelUsage: true,
  providers: true,
  harnessTable: true,
  starCard: false,
};

export function defaultOverviewPrefs(): OverviewPrefs {
  return Object.fromEntries(OVERVIEW_SECTIONS.map((s) => [s.key, s.default])) as OverviewPrefs;
}

/** Saved choices win; unknown or missing keys fall back to the defaults. */
export function loadOverviewPrefs(): OverviewPrefs {
  const prefs = defaultOverviewPrefs();
  try {
    const raw = JSON.parse(localStorage.getItem(OVERVIEW_PREFS_KEY) ?? '{}') as Record<
      string,
      unknown
    >;
    for (const s of OVERVIEW_SECTIONS) {
      if (typeof raw[s.key] === 'boolean') prefs[s.key] = raw[s.key] as boolean;
    }
  } catch {
    /* ignore */
  }
  return prefs;
}

export function createOverviewPrefs() {
  const [prefs, setPrefs] = createSignal<OverviewPrefs>(loadOverviewPrefs());
  const setSection = (key: OverviewSection, on: boolean) => {
    const next = { ...prefs(), [key]: on };
    setPrefs(next);
    try {
      localStorage.setItem(OVERVIEW_PREFS_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  };
  const reset = () => {
    setPrefs(defaultOverviewPrefs());
    try {
      localStorage.removeItem(OVERVIEW_PREFS_KEY);
    } catch {
      /* ignore */
    }
  };
  return { prefs, setSection, reset };
}
